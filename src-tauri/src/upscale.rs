use regex::Regex;
use once_cell::sync::Lazy;
use std::path::{Path, PathBuf};

static PROGRESS_RE: Lazy<Regex> =
    Lazy::new(|| Regex::new(r"(\d+(?:\.\d+)?)\s*%").unwrap());

/// Returns the percent value (0.0..=100.0) parsed from a single stderr line,
/// or None if no percentage token is present.
pub fn parse_progress(line: &str) -> Option<f32> {
    let caps = PROGRESS_RE.captures(line)?;
    let raw: f32 = caps.get(1)?.as_str().parse().ok()?;
    Some(raw.min(100.0).max(0.0))
}

/// Build the output path given input path, scale, and a function that tests
/// whether a path already exists. The closure is injected to make this testable.
pub fn compute_output_path<F: Fn(&Path) -> bool>(
    input: &Path,
    scale: u8,
    exists: F,
) -> PathBuf {
    let parent = input.parent().unwrap_or_else(|| Path::new("."));
    let stem = input
        .file_stem()
        .and_then(|s| s.to_str())
        .unwrap_or("output");
    let base = format!("{stem}_x{scale}");

    let candidate = parent.join(format!("{base}.png"));
    if !exists(&candidate) {
        return candidate;
    }
    for n in 1..=10_000 {
        let c = parent.join(format!("{base}_{n}.png"));
        if !exists(&c) {
            return c;
        }
    }
    // Give up and overwrite the original candidate name
    candidate
}

use serde::Serialize;
use tauri::{AppHandle, Emitter, State};
use tauri_plugin_shell::ShellExt;

use crate::sidecar::models_dir;
use crate::state::ProcessRegistry;

#[derive(Clone, Serialize)]
struct ProgressPayload<'a> {
    file_id: &'a str,
    percent: f32,
}

#[tauri::command]
pub async fn upscale_image(
    app: AppHandle,
    registry: State<'_, ProcessRegistry>,
    file_id: String,
    input_path: String,
    scale: u8,
    model: String,
) -> Result<String, String> {
    if !(scale == 2 || scale == 3 || scale == 4) {
        return Err(format!("unsupported scale: {scale}"));
    }
    if model != "realesrgan-x4plus" && model != "realesrgan-x4plus-anime" {
        return Err(format!("unsupported model: {model}"));
    }

    let input = std::path::PathBuf::from(&input_path);
    if !input.exists() {
        return Err(format!("input file does not exist: {input_path}"));
    }

    let models = models_dir(&app)?;
    let output = compute_output_path(&input, scale, |p| p.exists());

    let sidecar = app
        .shell()
        .sidecar("realesrgan-ncnn-vulkan")
        .map_err(|e| format!("sidecar unavailable: {e}"))?
        .args([
            "-i",
            input.to_str().ok_or("non-UTF8 input path")?,
            "-o",
            output.to_str().ok_or("non-UTF8 output path")?,
            "-s",
            &scale.to_string(),
            "-n",
            &model,
            "-m",
            models.to_str().ok_or("non-UTF8 models path")?,
            "-f",
            "png",
        ]);

    let (mut rx, child) = sidecar.spawn().map_err(|e| format!("spawn failed: {e}"))?;
    registry.insert(file_id.clone(), child);

    let app_for_events = app.clone();
    let id_for_events = file_id.clone();
    while let Some(event) = rx.recv().await {
        use tauri_plugin_shell::process::CommandEvent;
        match event {
            CommandEvent::Stderr(bytes) | CommandEvent::Stdout(bytes) => {
                let line = String::from_utf8_lossy(&bytes);
                if let Some(pct) = parse_progress(&line) {
                    let _ = app_for_events.emit(
                        "upscale://progress",
                        ProgressPayload {
                            file_id: &id_for_events,
                            percent: pct,
                        },
                    );
                }
            }
            CommandEvent::Terminated(payload) => {
                registry.remove(&file_id);
                if payload.code != Some(0) {
                    // Clean up partial output
                    let _ = std::fs::remove_file(&output);
                    return Err(format!(
                        "sidecar exited with code {:?}",
                        payload.code
                    ));
                }
                return Ok(output.to_string_lossy().into_owned());
            }
            CommandEvent::Error(e) => {
                registry.remove(&file_id);
                let _ = std::fs::remove_file(&output);
                return Err(format!("sidecar error: {e}"));
            }
            _ => {}
        }
    }

    registry.remove(&file_id);
    Err("sidecar event stream closed unexpectedly".to_string())
}

#[tauri::command]
pub fn cancel_upscale(
    registry: State<'_, ProcessRegistry>,
    file_id: String,
) -> Result<(), String> {
    registry.kill(&file_id)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_simple_percent() {
        assert_eq!(parse_progress("12.34%"), Some(12.34));
    }

    #[test]
    fn parses_integer_percent() {
        assert_eq!(parse_progress("7%"), Some(7.0));
    }

    #[test]
    fn parses_with_surrounding_text() {
        assert_eq!(parse_progress("  progress: 50.0% done"), Some(50.0));
    }

    #[test]
    fn returns_none_for_unrelated_line() {
        assert_eq!(parse_progress("loading model"), None);
    }

    #[test]
    fn returns_none_for_empty() {
        assert_eq!(parse_progress(""), None);
    }

    #[test]
    fn clamps_above_100_to_100() {
        // Defensive: some builds emit 100.01 at end
        assert_eq!(parse_progress("100.5%"), Some(100.0));
    }
}

#[cfg(test)]
mod path_tests {
    use super::*;

    #[test]
    fn appends_scale_suffix_when_no_conflict() {
        let out = compute_output_path(Path::new("/tmp/photo.jpg"), 4, |_| false);
        assert_eq!(out, PathBuf::from("/tmp/photo_x4.png"));
    }

    #[test]
    fn appends_counter_when_primary_exists() {
        let out = compute_output_path(Path::new("/tmp/photo.jpg"), 2, |p| {
            p == Path::new("/tmp/photo_x2.png")
        });
        assert_eq!(out, PathBuf::from("/tmp/photo_x2_1.png"));
    }

    #[test]
    fn keeps_incrementing_when_multiple_collisions() {
        let taken = vec![
            PathBuf::from("/tmp/photo_x4.png"),
            PathBuf::from("/tmp/photo_x4_1.png"),
            PathBuf::from("/tmp/photo_x4_2.png"),
        ];
        let out = compute_output_path(Path::new("/tmp/photo.jpg"), 4, |p| {
            taken.iter().any(|t| t == p)
        });
        assert_eq!(out, PathBuf::from("/tmp/photo_x4_3.png"));
    }

    #[test]
    fn handles_input_without_extension() {
        let out = compute_output_path(Path::new("/tmp/photo"), 4, |_| false);
        assert_eq!(out, PathBuf::from("/tmp/photo_x4.png"));
    }
}
