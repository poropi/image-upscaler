# Upscaler MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add image upscaling (2x/4x, general/anime model) with batch processing, per-file progress, cancel, and Before/After preview to the existing Tauri scaffold.

**Architecture:** React+Tailwind UI manages a list of files in a Zustand store; the user dispatches a Tauri command per file sequentially; the Rust backend spawns `realesrgan-ncnn-vulkan` as a sidecar, parses stderr for progress, and emits events the frontend listens to. Cancel kills the child process via a Mutex-guarded process registry.

**Tech Stack:** Tauri 2.11 + tauri-plugin-shell/dialog/opener (Rust), React 19 + TypeScript + Tailwind v4 + Zustand (Frontend), realesrgan-ncnn-vulkan (sidecar binary), Vitest + React Testing Library + cargo test (tests).

**Spec:** [2026-05-27-upscaler-mvp-design.md](../specs/2026-05-27-upscaler-mvp-design.md)

---

## File Plan

**Backend (Rust)** in `src-tauri/src/`:
- `lib.rs` — modify: register modules, register commands, install plugins
- `upscale.rs` — create: `upscale_image` / `cancel_upscale` commands, `parse_progress` pure function
- `sidecar.rs` — create: resolve model files in resource dir, build sidecar command
- `state.rs` — create: `ProcessRegistry` (`Mutex<HashMap<String, CommandChild>>`)

**Backend (Config)** in `src-tauri/`:
- `Cargo.toml` — modify: add `regex`, `tauri-plugin-shell`, `tauri-plugin-dialog`, `tauri-plugin-fs`
- `tauri.conf.json` — modify: add `externalBin` and `resources`
- `capabilities/default.json` — modify: add shell sidecar, dialog, fs permissions
- `binaries/realesrgan-ncnn-vulkan-aarch64-apple-darwin` — create (download)
- `resources/models/*.bin` `*.param` — create (download)

**Frontend** in `src/`:
- `lib/tauri.ts` — create: typed wrappers for `invoke` / `listen`
- `state/store.ts` — create: Zustand store
- `components/DropZone.tsx` — create
- `components/FileList.tsx` — create
- `components/FileRow.tsx` — create
- `components/SettingsPanel.tsx` — create
- `components/ActionBar.tsx` — create
- `components/PreviewModal.tsx` — create
- `App.tsx` — modify: replace scaffold content with assembled UI
- `App.css` — delete (replaced by Tailwind)
- `index.css` — keep (`@import "tailwindcss";`)

**Test config** in repo root:
- `vitest.config.ts` — create
- `src/test/setup.ts` — create
- `package.json` — modify: add `test` script, devDeps (vitest, RTL, jsdom)

---

## Task 1: Add JS test tooling and Zustand dependency

**Files:**
- Modify: `package.json`
- Create: `vitest.config.ts`
- Create: `src/test/setup.ts`

- [ ] **Step 1: Install dependencies**

Run:
```bash
cd /Users/poropi/Documents/develop/imageUpscaling
npm install zustand
npm install -D vitest @testing-library/react @testing-library/jest-dom @testing-library/user-event jsdom @vitest/ui
```
Expected: packages added, `npm audit` 0 vulnerabilities.

- [ ] **Step 2: Create `vitest.config.ts`**

Path: `/Users/poropi/Documents/develop/imageUpscaling/vitest.config.ts`

```ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    css: false,
  },
});
```

- [ ] **Step 3: Create test setup file**

Path: `/Users/poropi/Documents/develop/imageUpscaling/src/test/setup.ts`

```ts
import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

afterEach(() => {
  cleanup();
});
```

- [ ] **Step 4: Add npm test script**

Modify `package.json` `"scripts"`: add `"test": "vitest run"` and `"test:watch": "vitest"`.

After modification, scripts should include:
```json
"scripts": {
  "dev": "vite",
  "build": "tsc && vite build",
  "preview": "vite preview",
  "tauri": "tauri",
  "test": "vitest run",
  "test:watch": "vitest"
}
```

- [ ] **Step 5: Sanity-check Vitest runs**

Create a throwaway file `src/test/smoke.test.ts`:
```ts
import { describe, it, expect } from "vitest";
describe("smoke", () => {
  it("runs", () => {
    expect(1 + 1).toBe(2);
  });
});
```

Run: `npm test`
Expected: 1 test passes. Then delete `src/test/smoke.test.ts`.

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json vitest.config.ts src/test/
git commit -m "chore: add vitest + RTL test tooling and zustand"
```

---

## Task 2: Add Rust backend dependencies

**Files:**
- Modify: `src-tauri/Cargo.toml`

- [ ] **Step 1: Add crates to `Cargo.toml`**

Edit `src-tauri/Cargo.toml` `[dependencies]` section to include:

```toml
[dependencies]
tauri = { version = "2", features = [] }
tauri-plugin-opener = "2"
tauri-plugin-shell = "2"
tauri-plugin-dialog = "2"
tauri-plugin-fs = "2"
serde = { version = "1", features = ["derive"] }
serde_json = "1"
regex = "1"
once_cell = "1"
tokio = { version = "1", features = ["process", "io-util", "sync"] }
```

- [ ] **Step 2: Verify cargo fetches deps**

Run:
```bash
source "$HOME/.cargo/env"
cd /Users/poropi/Documents/develop/imageUpscaling/src-tauri
cargo check 2>&1 | tail -5
```
Expected: `Finished` line with no errors (warnings ok).

- [ ] **Step 3: Commit**

```bash
git add src-tauri/Cargo.toml src-tauri/Cargo.lock
git commit -m "chore(rust): add shell/dialog/fs plugins, regex, tokio, once_cell"
```

---

## Task 3: Download and place realesrgan-ncnn-vulkan binary and models

**Files:**
- Create: `src-tauri/binaries/realesrgan-ncnn-vulkan-aarch64-apple-darwin`
- Create: `src-tauri/resources/models/realesrgan-x4plus.bin`
- Create: `src-tauri/resources/models/realesrgan-x4plus.param`
- Create: `src-tauri/resources/models/realesrgan-x4plus-anime.bin`
- Create: `src-tauri/resources/models/realesrgan-x4plus-anime.param`
- Modify: `.gitignore`

- [ ] **Step 1: Discover latest release URL**

Open https://github.com/xinntao/Real-ESRGAN-ncnn-vulkan/releases/latest and find the macOS zip (filename pattern: `realesrgan-ncnn-vulkan-YYYYMMDD-macos.zip`).

Capture the direct download URL. Example shape:
`https://github.com/xinntao/Real-ESRGAN-ncnn-vulkan/releases/download/v0.2.0/realesrgan-ncnn-vulkan-20220424-macos.zip`

- [ ] **Step 2: Download and unzip to a temp dir**

```bash
cd /tmp
rm -rf realesrgan-dl && mkdir realesrgan-dl && cd realesrgan-dl
curl -L -o macos.zip "<URL from step 1>"
unzip -q macos.zip
ls -la
```
Expected: contains `realesrgan-ncnn-vulkan` (binary) and `models/` directory with `.bin`/`.param` files.

- [ ] **Step 3: Place the binary**

```bash
mkdir -p /Users/poropi/Documents/develop/imageUpscaling/src-tauri/binaries
cp /tmp/realesrgan-dl/realesrgan-ncnn-vulkan \
   /Users/poropi/Documents/develop/imageUpscaling/src-tauri/binaries/realesrgan-ncnn-vulkan-aarch64-apple-darwin
chmod +x /Users/poropi/Documents/develop/imageUpscaling/src-tauri/binaries/realesrgan-ncnn-vulkan-aarch64-apple-darwin
```

The `aarch64-apple-darwin` suffix is what Tauri's `externalBin` resolver expects on Apple Silicon (it appends the target triple to the configured binary name).

- [ ] **Step 4: Place required model files only**

We keep just the two models the UI exposes:

```bash
mkdir -p /Users/poropi/Documents/develop/imageUpscaling/src-tauri/resources/models
cp /tmp/realesrgan-dl/models/realesrgan-x4plus.bin \
   /tmp/realesrgan-dl/models/realesrgan-x4plus.param \
   /tmp/realesrgan-dl/models/realesrgan-x4plus-anime.bin \
   /tmp/realesrgan-dl/models/realesrgan-x4plus-anime.param \
   /Users/poropi/Documents/develop/imageUpscaling/src-tauri/resources/models/
```

- [ ] **Step 5: Remove macOS quarantine attribute**

```bash
xattr -d com.apple.quarantine /Users/poropi/Documents/develop/imageUpscaling/src-tauri/binaries/realesrgan-ncnn-vulkan-aarch64-apple-darwin 2>/dev/null || true
```

- [ ] **Step 6: Smoke-test the binary**

```bash
/Users/poropi/Documents/develop/imageUpscaling/src-tauri/binaries/realesrgan-ncnn-vulkan-aarch64-apple-darwin -h 2>&1 | head -20
```
Expected: prints usage/help. If macOS blocks it, run `xattr -dr com.apple.quarantine ...` on the binary's parent dir or open System Settings → Privacy & Security → Allow.

- [ ] **Step 7: Update `.gitignore` to allow these files**

Open `/Users/poropi/Documents/develop/imageUpscaling/.gitignore`. Find the block:

```
# Tauri / Rust
src-tauri/target/
src-tauri/gen/
src-tauri/binaries/*
!src-tauri/binaries/.gitkeep
```

Replace with:

```
# Tauri / Rust
src-tauri/target/
src-tauri/gen/
```

(We are now committing `src-tauri/binaries/` and `src-tauri/resources/`.)

- [ ] **Step 8: Verify git sees the new files**

```bash
cd /Users/poropi/Documents/develop/imageUpscaling
git status --short
```
Expected: new files under `src-tauri/binaries/`, `src-tauri/resources/models/`, and modified `.gitignore`. `src-tauri/binaries/.gitkeep` is no longer needed; delete it.

```bash
rm /Users/poropi/Documents/develop/imageUpscaling/src-tauri/binaries/.gitkeep
```

- [ ] **Step 9: Commit (large binary commit)**

```bash
git add .gitignore src-tauri/binaries/ src-tauri/resources/
git commit -m "chore(sidecar): vendor realesrgan-ncnn-vulkan binary and models"
git log --stat -1 | tail -20
```
Expected: commit includes binary + 4 model files. Total commit size ~30-70MB.

---

## Task 4: Configure Tauri to ship the sidecar and resources

**Files:**
- Modify: `src-tauri/tauri.conf.json`

- [ ] **Step 1: Read current `tauri.conf.json`**

```bash
cat /Users/poropi/Documents/develop/imageUpscaling/src-tauri/tauri.conf.json
```
Note current structure; locate the `"bundle"` block.

- [ ] **Step 2: Add `externalBin` and `resources`**

Inside `"bundle"`, add (or merge) these keys:

```json
"externalBin": ["binaries/realesrgan-ncnn-vulkan"],
"resources": ["resources/models/*"]
```

Tauri appends the target triple to `externalBin` entries at bundle time and looks for `binaries/realesrgan-ncnn-vulkan-<triple>` which matches the file we placed.

- [ ] **Step 3: Validate config by running cargo check**

```bash
source "$HOME/.cargo/env"
cd /Users/poropi/Documents/develop/imageUpscaling/src-tauri
cargo check 2>&1 | tail -5
```
Expected: success.

- [ ] **Step 4: Commit**

```bash
git add src-tauri/tauri.conf.json
git commit -m "chore(tauri): register sidecar binary and model resources"
```

---

## Task 5: Configure capabilities (shell sidecar, dialog, fs)

**Files:**
- Modify: `src-tauri/capabilities/default.json`

- [ ] **Step 1: Read current capabilities**

```bash
cat /Users/poropi/Documents/develop/imageUpscaling/src-tauri/capabilities/default.json
```

- [ ] **Step 2: Replace with explicit permissions**

Overwrite `src-tauri/capabilities/default.json` with:

```json
{
  "$schema": "../gen/schemas/desktop-schema.json",
  "identifier": "default",
  "description": "default permissions",
  "windows": ["main"],
  "permissions": [
    "core:default",
    "opener:default",
    "dialog:default",
    "fs:default",
    {
      "identifier": "shell:allow-execute",
      "allow": [
        {
          "name": "binaries/realesrgan-ncnn-vulkan",
          "sidecar": true,
          "args": [
            "-i", { "validator": "^.+$" },
            "-o", { "validator": "^.+$" },
            "-s", { "validator": "^(2|3|4)$" },
            "-n", { "validator": "^realesrgan-x4plus(-anime)?$" },
            "-f", { "validator": "^(png|jpg|webp)$" }
          ]
        }
      ]
    },
    "shell:allow-kill"
  ]
}
```

This pins the sidecar invocation: only our binary, only with our arg shape.

- [ ] **Step 3: cargo check**

```bash
source "$HOME/.cargo/env"
cd /Users/poropi/Documents/develop/imageUpscaling/src-tauri
cargo check 2>&1 | tail -10
```
Expected: success. If capability schema validation errors appear, adjust the JSON (the exact validator syntax depends on installed plugin versions; if a key is rejected, simplify to `{ "name": "binaries/realesrgan-ncnn-vulkan", "sidecar": true }` allowing all args).

- [ ] **Step 4: Commit**

```bash
git add src-tauri/capabilities/default.json
git commit -m "chore(tauri): grant shell sidecar, dialog, and fs permissions"
```

---

## Task 6: Rust — progress parser (TDD)

**Files:**
- Create: `src-tauri/src/upscale.rs`
- Modify: `src-tauri/src/lib.rs`

The `realesrgan-ncnn-vulkan` binary writes lines like `"12.34%"` to stderr. We parse those.

- [ ] **Step 1: Create `upscale.rs` skeleton with failing test**

Path: `src-tauri/src/upscale.rs`

```rust
use regex::Regex;
use once_cell::sync::Lazy;

static PROGRESS_RE: Lazy<Regex> =
    Lazy::new(|| Regex::new(r"(\d+(?:\.\d+)?)\s*%").unwrap());

/// Returns the percent value (0.0..=100.0) parsed from a single stderr line,
/// or None if no percentage token is present.
pub fn parse_progress(_line: &str) -> Option<f32> {
    todo!()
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
```

- [ ] **Step 2: Register module in `lib.rs`**

Read `src-tauri/src/lib.rs` first. At the top, add:

```rust
mod upscale;
```

(Keep all existing code.)

- [ ] **Step 3: Run tests — expect failure**

```bash
source "$HOME/.cargo/env"
cd /Users/poropi/Documents/develop/imageUpscaling/src-tauri
cargo test --lib upscale 2>&1 | tail -20
```
Expected: tests fail because `parse_progress` is `todo!()`.

- [ ] **Step 4: Implement `parse_progress`**

Replace the body:

```rust
pub fn parse_progress(line: &str) -> Option<f32> {
    let caps = PROGRESS_RE.captures(line)?;
    let raw: f32 = caps.get(1)?.as_str().parse().ok()?;
    Some(raw.min(100.0).max(0.0))
}
```

- [ ] **Step 5: Re-run tests**

```bash
cargo test --lib upscale 2>&1 | tail -20
```
Expected: 6 passed.

- [ ] **Step 6: Commit**

```bash
git add src-tauri/src/upscale.rs src-tauri/src/lib.rs
git commit -m "feat(upscale): add stderr progress parser with tests"
```

---

## Task 7: Rust — sidecar path resolver

**Files:**
- Create: `src-tauri/src/sidecar.rs`
- Modify: `src-tauri/src/lib.rs`

- [ ] **Step 1: Create `sidecar.rs`**

Path: `src-tauri/src/sidecar.rs`

```rust
use std::path::PathBuf;
use tauri::{AppHandle, Manager};

/// Returns the absolute path to the `models/` directory bundled as a resource.
pub fn models_dir(app: &AppHandle) -> Result<PathBuf, String> {
    let resource = app
        .path()
        .resource_dir()
        .map_err(|e| format!("failed to resolve resource dir: {e}"))?;
    Ok(resource.join("resources").join("models"))
}
```

- [ ] **Step 2: Register module**

In `src-tauri/src/lib.rs`, add:

```rust
mod sidecar;
```

- [ ] **Step 3: Verify it builds**

```bash
source "$HOME/.cargo/env"
cd /Users/poropi/Documents/develop/imageUpscaling/src-tauri
cargo check 2>&1 | tail -5
```
Expected: success.

- [ ] **Step 4: Commit**

```bash
git add src-tauri/src/sidecar.rs src-tauri/src/lib.rs
git commit -m "feat(sidecar): add resource models dir resolver"
```

---

## Task 8: Rust — process registry

**Files:**
- Create: `src-tauri/src/state.rs`
- Modify: `src-tauri/src/lib.rs`

- [ ] **Step 1: Create `state.rs`**

Path: `src-tauri/src/state.rs`

```rust
use std::collections::HashMap;
use std::sync::Mutex;
use tauri_plugin_shell::process::CommandChild;

#[derive(Default)]
pub struct ProcessRegistry {
    inner: Mutex<HashMap<String, CommandChild>>,
}

impl ProcessRegistry {
    pub fn insert(&self, id: String, child: CommandChild) {
        self.inner.lock().unwrap().insert(id, child);
    }

    pub fn remove(&self, id: &str) -> Option<CommandChild> {
        self.inner.lock().unwrap().remove(id)
    }

    pub fn kill(&self, id: &str) -> Result<(), String> {
        if let Some(child) = self.remove(id) {
            child.kill().map_err(|e| format!("kill failed: {e}"))
        } else {
            Err(format!("no running process for {id}"))
        }
    }
}
```

- [ ] **Step 2: Register module**

In `src-tauri/src/lib.rs`, add:

```rust
mod state;
```

- [ ] **Step 3: Verify it builds**

```bash
source "$HOME/.cargo/env"
cd /Users/poropi/Documents/develop/imageUpscaling/src-tauri
cargo check 2>&1 | tail -10
```
Expected: success. If `tauri_plugin_shell::process::CommandChild` is not found, run `cargo doc --open -p tauri-plugin-shell` to locate the correct path and adjust.

- [ ] **Step 4: Commit**

```bash
git add src-tauri/src/state.rs src-tauri/src/lib.rs
git commit -m "feat(state): add mutex-guarded child process registry"
```

---

## Task 9: Rust — output path computation (TDD)

**Files:**
- Modify: `src-tauri/src/upscale.rs`

- [ ] **Step 1: Add failing tests for `compute_output_path`**

Append to `src-tauri/src/upscale.rs`:

```rust
use std::path::{Path, PathBuf};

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
```

- [ ] **Step 2: Run tests — confirm they pass**

```bash
source "$HOME/.cargo/env"
cd /Users/poropi/Documents/develop/imageUpscaling/src-tauri
cargo test --lib upscale 2>&1 | tail -20
```
Expected: all 10 tests pass (6 from before + 4 new).

- [ ] **Step 3: Commit**

```bash
git add src-tauri/src/upscale.rs
git commit -m "feat(upscale): add output path computation with collision handling"
```

---

## Task 10: Rust — `upscale_image` and `cancel_upscale` commands

**Files:**
- Modify: `src-tauri/src/upscale.rs`
- Modify: `src-tauri/src/lib.rs`

- [ ] **Step 1: Add command implementations**

Append to `src-tauri/src/upscale.rs`:

```rust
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
```

- [ ] **Step 2: Wire commands and plugins in `lib.rs`**

Read `src-tauri/src/lib.rs`. Replace its contents with:

```rust
mod sidecar;
mod state;
mod upscale;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .manage(state::ProcessRegistry::default())
        .invoke_handler(tauri::generate_handler![
            upscale::upscale_image,
            upscale::cancel_upscale,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
```

- [ ] **Step 3: cargo check**

```bash
source "$HOME/.cargo/env"
cd /Users/poropi/Documents/develop/imageUpscaling/src-tauri
cargo check 2>&1 | tail -15
```
Expected: success. If a type/path differs (e.g., `CommandEvent` lives elsewhere in the installed plugin version), follow the compiler hint and adjust the imports.

- [ ] **Step 4: cargo test (regression check)**

```bash
cargo test --lib 2>&1 | tail -10
```
Expected: all parser + path tests still pass.

- [ ] **Step 5: Commit**

```bash
git add src-tauri/src/upscale.rs src-tauri/src/lib.rs
git commit -m "feat(rust): add upscale_image and cancel_upscale commands"
```

---

## Task 11: Frontend — typed Tauri wrapper

**Files:**
- Create: `src/lib/tauri.ts`

- [ ] **Step 1: Write the wrapper**

Path: `src/lib/tauri.ts`

```ts
import { invoke } from "@tauri-apps/api/core";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { convertFileSrc } from "@tauri-apps/api/core";

export type Model = "realesrgan-x4plus" | "realesrgan-x4plus-anime";
export type Scale = 2 | 4;

export interface ProgressEvent {
  file_id: string;
  percent: number;
}

export function upscaleImage(args: {
  fileId: string;
  inputPath: string;
  scale: Scale;
  model: Model;
}): Promise<string> {
  return invoke<string>("upscale_image", {
    fileId: args.fileId,
    inputPath: args.inputPath,
    scale: args.scale,
    model: args.model,
  });
}

export function cancelUpscale(fileId: string): Promise<void> {
  return invoke<void>("cancel_upscale", { fileId });
}

export function onProgress(
  handler: (e: ProgressEvent) => void
): Promise<UnlistenFn> {
  return listen<ProgressEvent>("upscale://progress", (event) =>
    handler(event.payload)
  );
}

export async function pickImages(): Promise<string[]> {
  const result = await openDialog({
    multiple: true,
    filters: [{ name: "Images", extensions: ["png", "jpg", "jpeg", "webp"] }],
  });
  if (!result) return [];
  return Array.isArray(result) ? result : [result];
}

export function toAssetUrl(path: string): string {
  return convertFileSrc(path);
}
```

- [ ] **Step 2: Install the JS plugin packages**

```bash
cd /Users/poropi/Documents/develop/imageUpscaling
npm install @tauri-apps/plugin-shell @tauri-apps/plugin-dialog @tauri-apps/plugin-fs
```

- [ ] **Step 3: Type-check**

```bash
npx tsc --noEmit 2>&1 | tail -5
```
Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add src/lib/tauri.ts package.json package-lock.json
git commit -m "feat(frontend): add typed Tauri command/event wrappers"
```

---

## Task 12: Frontend — Zustand store with tests (TDD)

**Files:**
- Create: `src/state/store.ts`
- Create: `src/state/store.test.ts`

- [ ] **Step 1: Write failing tests**

Path: `src/state/store.test.ts`

```ts
import { describe, it, expect, beforeEach } from "vitest";
import { useAppStore } from "./store";

beforeEach(() => {
  useAppStore.setState(useAppStore.getInitialState(), true);
});

describe("store: file operations", () => {
  it("adds files in pending state", () => {
    useAppStore.getState().addFiles(["/a/photo.jpg", "/a/anim.png"]);
    const files = useAppStore.getState().files;
    expect(files).toHaveLength(2);
    expect(files[0].status).toBe("pending");
    expect(files[0].inputPath).toBe("/a/photo.jpg");
    expect(files[0].inputName).toBe("photo.jpg");
    expect(files[0].percent).toBe(0);
  });

  it("dedupes by inputPath", () => {
    useAppStore.getState().addFiles(["/a/photo.jpg"]);
    useAppStore.getState().addFiles(["/a/photo.jpg", "/a/other.png"]);
    expect(useAppStore.getState().files).toHaveLength(2);
  });

  it("removes a file by id", () => {
    useAppStore.getState().addFiles(["/a/photo.jpg"]);
    const id = useAppStore.getState().files[0].id;
    useAppStore.getState().removeFile(id);
    expect(useAppStore.getState().files).toHaveLength(0);
  });
});

describe("store: status transitions", () => {
  it("setStatus updates a single file", () => {
    useAppStore.getState().addFiles(["/a/x.png"]);
    const id = useAppStore.getState().files[0].id;
    useAppStore.getState().setStatus(id, "running");
    expect(useAppStore.getState().files[0].status).toBe("running");
  });

  it("setProgress clamps to 0-100", () => {
    useAppStore.getState().addFiles(["/a/x.png"]);
    const id = useAppStore.getState().files[0].id;
    useAppStore.getState().setProgress(id, 150);
    expect(useAppStore.getState().files[0].percent).toBe(100);
    useAppStore.getState().setProgress(id, -10);
    expect(useAppStore.getState().files[0].percent).toBe(0);
  });

  it("markDone sets status and outputPath", () => {
    useAppStore.getState().addFiles(["/a/x.png"]);
    const id = useAppStore.getState().files[0].id;
    useAppStore.getState().markDone(id, "/a/x_x4.png");
    const f = useAppStore.getState().files[0];
    expect(f.status).toBe("done");
    expect(f.outputPath).toBe("/a/x_x4.png");
    expect(f.percent).toBe(100);
  });

  it("markError sets status and message", () => {
    useAppStore.getState().addFiles(["/a/x.png"]);
    const id = useAppStore.getState().files[0].id;
    useAppStore.getState().markError(id, "boom");
    const f = useAppStore.getState().files[0];
    expect(f.status).toBe("error");
    expect(f.errorMessage).toBe("boom");
  });
});

describe("store: settings", () => {
  it("has default scale 4 and model realesrgan-x4plus", () => {
    const s = useAppStore.getState().settings;
    expect(s.scale).toBe(4);
    expect(s.model).toBe("realesrgan-x4plus");
  });

  it("setScale and setModel update settings", () => {
    useAppStore.getState().setScale(2);
    useAppStore.getState().setModel("realesrgan-x4plus-anime");
    const s = useAppStore.getState().settings;
    expect(s.scale).toBe(2);
    expect(s.model).toBe("realesrgan-x4plus-anime");
  });
});

describe("store: cancellation", () => {
  it("cancelAll marks pending → cancelled and running stays for caller to kill", () => {
    useAppStore.getState().addFiles(["/a/1.png", "/a/2.png", "/a/3.png"]);
    const [a, b, c] = useAppStore.getState().files.map((f) => f.id);
    useAppStore.getState().setStatus(a, "done");
    useAppStore.getState().setStatus(b, "running");
    useAppStore.getState().cancelAll();
    const files = useAppStore.getState().files;
    expect(files.find((f) => f.id === a)!.status).toBe("done");
    expect(files.find((f) => f.id === b)!.status).toBe("cancelled");
    expect(files.find((f) => f.id === c)!.status).toBe("cancelled");
  });
});
```

- [ ] **Step 2: Run tests — expect failure**

```bash
cd /Users/poropi/Documents/develop/imageUpscaling
npm test 2>&1 | tail -20
```
Expected: failure because `./store` doesn't exist.

- [ ] **Step 3: Implement the store**

Path: `src/state/store.ts`

```ts
import { create } from "zustand";
import type { Model, Scale } from "../lib/tauri";

export type FileStatus =
  | "pending"
  | "running"
  | "done"
  | "error"
  | "cancelled";

export interface FileEntry {
  id: string;
  inputPath: string;
  inputName: string;
  outputPath?: string;
  status: FileStatus;
  percent: number;
  errorMessage?: string;
}

export interface Settings {
  scale: Scale;
  model: Model;
}

interface State {
  files: FileEntry[];
  settings: Settings;
  addFiles: (paths: string[]) => void;
  removeFile: (id: string) => void;
  clearAll: () => void;
  setStatus: (id: string, status: FileStatus) => void;
  setProgress: (id: string, percent: number) => void;
  markDone: (id: string, outputPath: string) => void;
  markError: (id: string, message: string) => void;
  setScale: (scale: Scale) => void;
  setModel: (model: Model) => void;
  cancelAll: () => void;
}

const initial: Pick<State, "files" | "settings"> = {
  files: [],
  settings: { scale: 4, model: "realesrgan-x4plus" },
};

function basename(p: string): string {
  const parts = p.split(/[\\/]/);
  return parts[parts.length - 1] || p;
}

function clampPercent(n: number): number {
  if (Number.isNaN(n)) return 0;
  return Math.max(0, Math.min(100, n));
}

export const useAppStore = create<State>((set, get) => ({
  ...initial,

  addFiles: (paths) => {
    const existing = new Set(get().files.map((f) => f.inputPath));
    const additions: FileEntry[] = paths
      .filter((p) => !existing.has(p))
      .map((p) => ({
        id: crypto.randomUUID(),
        inputPath: p,
        inputName: basename(p),
        status: "pending",
        percent: 0,
      }));
    if (additions.length === 0) return;
    set({ files: [...get().files, ...additions] });
  },

  removeFile: (id) =>
    set({ files: get().files.filter((f) => f.id !== id) }),

  clearAll: () => set({ files: [] }),

  setStatus: (id, status) =>
    set({
      files: get().files.map((f) =>
        f.id === id ? { ...f, status } : f
      ),
    }),

  setProgress: (id, percent) =>
    set({
      files: get().files.map((f) =>
        f.id === id ? { ...f, percent: clampPercent(percent) } : f
      ),
    }),

  markDone: (id, outputPath) =>
    set({
      files: get().files.map((f) =>
        f.id === id
          ? { ...f, status: "done", outputPath, percent: 100 }
          : f
      ),
    }),

  markError: (id, message) =>
    set({
      files: get().files.map((f) =>
        f.id === id
          ? { ...f, status: "error", errorMessage: message }
          : f
      ),
    }),

  setScale: (scale) => set({ settings: { ...get().settings, scale } }),
  setModel: (model) => set({ settings: { ...get().settings, model } }),

  cancelAll: () =>
    set({
      files: get().files.map((f) =>
        f.status === "pending" || f.status === "running"
          ? { ...f, status: "cancelled" }
          : f
      ),
    }),
}));
```

- [ ] **Step 4: Run tests — expect pass**

```bash
npm test 2>&1 | tail -20
```
Expected: all store tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/state/store.ts src/state/store.test.ts
git commit -m "feat(store): add zustand store with file/status/settings tests"
```

---

## Task 13: Frontend — DropZone component

**Files:**
- Create: `src/components/DropZone.tsx`

DnD is handled both via Tauri's native file-drop event and a click-to-pick button. We do not write a Vitest test for DnD events (jsdom support is poor); the button path is verifiable manually.

- [ ] **Step 1: Implement DropZone**

Path: `src/components/DropZone.tsx`

```tsx
import { useEffect, useState } from "react";
import { listen, type UnlistenFn } from "@tauri-apps/api/event";
import { useAppStore } from "../state/store";
import { pickImages } from "../lib/tauri";

const ACCEPTED = /\.(png|jpe?g|webp)$/i;

export function DropZone() {
  const addFiles = useAppStore((s) => s.addFiles);
  const [hover, setHover] = useState(false);

  useEffect(() => {
    let unlisten: UnlistenFn | undefined;
    (async () => {
      unlisten = await listen<{ paths: string[] }>(
        "tauri://drag-drop",
        (e) => {
          setHover(false);
          const paths = (e.payload?.paths ?? []).filter((p) =>
            ACCEPTED.test(p)
          );
          if (paths.length > 0) addFiles(paths);
        }
      );
    })();
    const unlistenEnter = listen("tauri://drag-enter", () => setHover(true));
    const unlistenLeave = listen("tauri://drag-leave", () => setHover(false));
    return () => {
      unlisten?.();
      void unlistenEnter.then((u) => u());
      void unlistenLeave.then((u) => u());
    };
  }, [addFiles]);

  const handlePick = async () => {
    const paths = await pickImages();
    if (paths.length > 0) addFiles(paths);
  };

  return (
    <div
      className={`rounded-2xl border-2 border-dashed p-10 text-center transition-colors ${
        hover
          ? "border-blue-400 bg-blue-50"
          : "border-zinc-300 bg-zinc-50"
      }`}
    >
      <p className="text-zinc-700">
        画像をドラッグ&ドロップ、または
      </p>
      <button
        onClick={handlePick}
        className="mt-3 rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
      >
        ファイルを選択
      </button>
      <p className="mt-2 text-xs text-zinc-500">PNG / JPG / WebP に対応</p>
    </div>
  );
}
```

- [ ] **Step 2: Type-check**

```bash
npx tsc --noEmit 2>&1 | tail -5
```
Expected: success.

- [ ] **Step 3: Commit**

```bash
git add src/components/DropZone.tsx
git commit -m "feat(ui): add DropZone with native Tauri drag-drop + file picker"
```

---

## Task 14: Frontend — FileRow and FileList (with smoke test)

**Files:**
- Create: `src/components/FileRow.tsx`
- Create: `src/components/FileList.tsx`
- Create: `src/components/FileRow.test.tsx`

- [ ] **Step 1: Write FileRow test (failing)**

Path: `src/components/FileRow.test.tsx`

```tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { FileRow } from "./FileRow";

const base = {
  id: "1",
  inputPath: "/a/photo.jpg",
  inputName: "photo.jpg",
  percent: 0,
};

describe("FileRow", () => {
  it("shows pending label", () => {
    render(
      <FileRow file={{ ...base, status: "pending" }} onPreview={() => {}} onCancel={() => {}} />
    );
    expect(screen.getByText("photo.jpg")).toBeInTheDocument();
    expect(screen.getByText("待機中")).toBeInTheDocument();
  });

  it("shows running percent", () => {
    render(
      <FileRow
        file={{ ...base, status: "running", percent: 42.5 }}
        onPreview={() => {}}
        onCancel={() => {}}
      />
    );
    expect(screen.getByText(/42/)).toBeInTheDocument();
  });

  it("shows done status with output", () => {
    render(
      <FileRow
        file={{ ...base, status: "done", percent: 100, outputPath: "/a/photo_x4.png" }}
        onPreview={() => {}}
        onCancel={() => {}}
      />
    );
    expect(screen.getByText("完了")).toBeInTheDocument();
  });

  it("shows error message", () => {
    render(
      <FileRow
        file={{ ...base, status: "error", errorMessage: "GPU init failed" }}
        onPreview={() => {}}
        onCancel={() => {}}
      />
    );
    expect(screen.getByText(/GPU init failed/)).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Implement FileRow**

Path: `src/components/FileRow.tsx`

```tsx
import type { FileEntry } from "../state/store";

const LABELS: Record<FileEntry["status"], string> = {
  pending: "待機中",
  running: "処理中",
  done: "完了",
  error: "エラー",
  cancelled: "中断済み",
};

const STATUS_CLASS: Record<FileEntry["status"], string> = {
  pending: "text-zinc-500",
  running: "text-blue-600",
  done: "text-green-600",
  error: "text-red-600",
  cancelled: "text-zinc-500",
};

interface Props {
  file: FileEntry;
  onPreview: (file: FileEntry) => void;
  onCancel: (id: string) => void;
}

export function FileRow({ file, onPreview, onCancel }: Props) {
  const showProgress = file.status === "running";
  const clickable = file.status === "done";

  return (
    <div
      className={`flex items-center gap-3 rounded-lg border border-zinc-200 bg-white px-3 py-2 ${
        clickable ? "cursor-pointer hover:bg-zinc-50" : ""
      }`}
      onClick={() => clickable && onPreview(file)}
    >
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium text-zinc-900">
          {file.inputName}
        </div>
        {showProgress && (
          <div className="mt-1 h-1.5 w-full overflow-hidden rounded bg-zinc-100">
            <div
              className="h-full bg-blue-500 transition-all"
              style={{ width: `${file.percent}%` }}
            />
          </div>
        )}
        {file.status === "error" && file.errorMessage && (
          <div className="mt-1 text-xs text-red-600">{file.errorMessage}</div>
        )}
      </div>
      <div className={`shrink-0 text-xs ${STATUS_CLASS[file.status]}`}>
        {LABELS[file.status]}
        {showProgress && (
          <span className="ml-1 tabular-nums">
            {Math.round(file.percent)}%
          </span>
        )}
      </div>
      {file.status === "running" && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onCancel(file.id);
          }}
          className="shrink-0 rounded border border-zinc-300 px-2 py-1 text-xs text-zinc-700 hover:bg-zinc-100"
        >
          中断
        </button>
      )}
    </div>
  );
}
```

- [ ] **Step 3: Run tests — expect pass**

```bash
npm test 2>&1 | tail -20
```
Expected: FileRow tests pass.

- [ ] **Step 4: Implement FileList**

Path: `src/components/FileList.tsx`

```tsx
import { useAppStore } from "../state/store";
import type { FileEntry } from "../state/store";
import { FileRow } from "./FileRow";
import { cancelUpscale } from "../lib/tauri";

interface Props {
  onPreview: (file: FileEntry) => void;
}

export function FileList({ onPreview }: Props) {
  const files = useAppStore((s) => s.files);
  const setStatus = useAppStore((s) => s.setStatus);

  if (files.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-zinc-200 p-6 text-center text-sm text-zinc-400">
        まだ画像が追加されていません
      </div>
    );
  }

  const handleCancel = async (id: string) => {
    try {
      await cancelUpscale(id);
    } catch {
      // ignore — process may have just finished
    } finally {
      setStatus(id, "cancelled");
    }
  };

  return (
    <div className="flex flex-col gap-2">
      {files.map((f) => (
        <FileRow key={f.id} file={f} onPreview={onPreview} onCancel={handleCancel} />
      ))}
    </div>
  );
}
```

- [ ] **Step 5: Type-check**

```bash
npx tsc --noEmit 2>&1 | tail -5
```
Expected: success.

- [ ] **Step 6: Commit**

```bash
git add src/components/FileRow.tsx src/components/FileList.tsx src/components/FileRow.test.tsx
git commit -m "feat(ui): add FileRow and FileList with status/progress display"
```

---

## Task 15: Frontend — SettingsPanel

**Files:**
- Create: `src/components/SettingsPanel.tsx`

- [ ] **Step 1: Implement**

Path: `src/components/SettingsPanel.tsx`

```tsx
import { useAppStore } from "../state/store";
import type { Model, Scale } from "../lib/tauri";

const SCALES: Scale[] = [2, 4];
const MODELS: { value: Model; label: string }[] = [
  { value: "realesrgan-x4plus", label: "一般" },
  { value: "realesrgan-x4plus-anime", label: "アニメ" },
];

export function SettingsPanel() {
  const settings = useAppStore((s) => s.settings);
  const setScale = useAppStore((s) => s.setScale);
  const setModel = useAppStore((s) => s.setModel);

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-zinc-200 bg-white p-4">
      <div>
        <div className="mb-2 text-sm font-medium text-zinc-700">倍率</div>
        <div className="inline-flex rounded-lg border border-zinc-200 p-0.5">
          {SCALES.map((s) => (
            <button
              key={s}
              onClick={() => setScale(s)}
              className={`px-3 py-1 text-sm rounded-md ${
                settings.scale === s
                  ? "bg-blue-600 text-white"
                  : "text-zinc-700 hover:bg-zinc-100"
              }`}
            >
              {s}x
            </button>
          ))}
        </div>
      </div>
      <div>
        <div className="mb-2 text-sm font-medium text-zinc-700">モデル</div>
        <div className="inline-flex rounded-lg border border-zinc-200 p-0.5">
          {MODELS.map((m) => (
            <button
              key={m.value}
              onClick={() => setModel(m.value)}
              className={`px-3 py-1 text-sm rounded-md ${
                settings.model === m.value
                  ? "bg-blue-600 text-white"
                  : "text-zinc-700 hover:bg-zinc-100"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Type-check**

```bash
npx tsc --noEmit 2>&1 | tail -5
```

- [ ] **Step 3: Commit**

```bash
git add src/components/SettingsPanel.tsx
git commit -m "feat(ui): add SettingsPanel for scale and model selection"
```

---

## Task 16: Frontend — ActionBar (Start / Cancel All) and run orchestration

**Files:**
- Create: `src/components/ActionBar.tsx`

This component owns the run loop: dispatches `upscale_image` per pending file sequentially. It also subscribes to progress events on mount.

- [ ] **Step 1: Implement**

Path: `src/components/ActionBar.tsx`

```tsx
import { useEffect, useRef, useState } from "react";
import { useAppStore } from "../state/store";
import {
  cancelUpscale,
  onProgress,
  upscaleImage,
} from "../lib/tauri";

export function ActionBar() {
  const files = useAppStore((s) => s.files);
  const settings = useAppStore((s) => s.settings);
  const setStatus = useAppStore((s) => s.setStatus);
  const setProgress = useAppStore((s) => s.setProgress);
  const markDone = useAppStore((s) => s.markDone);
  const markError = useAppStore((s) => s.markError);
  const cancelAll = useAppStore((s) => s.cancelAll);

  const [running, setRunning] = useState(false);
  const stopRef = useRef(false);

  useEffect(() => {
    let unlisten: (() => void) | undefined;
    (async () => {
      unlisten = await onProgress(({ file_id, percent }) => {
        setProgress(file_id, percent);
      });
    })();
    return () => {
      unlisten?.();
    };
  }, [setProgress]);

  const pendingCount = files.filter((f) => f.status === "pending").length;
  const runningCount = files.filter((f) => f.status === "running").length;

  const handleStart = async () => {
    if (running) return;
    setRunning(true);
    stopRef.current = false;

    try {
      while (!stopRef.current) {
        const next = useAppStore
          .getState()
          .files.find((f) => f.status === "pending");
        if (!next) break;

        setStatus(next.id, "running");
        setProgress(next.id, 0);
        try {
          const outputPath = await upscaleImage({
            fileId: next.id,
            inputPath: next.inputPath,
            scale: settings.scale,
            model: settings.model,
          });
          // If user cancelled meanwhile, store will already be 'cancelled'
          const fresh = useAppStore
            .getState()
            .files.find((f) => f.id === next.id);
          if (fresh?.status === "cancelled") continue;
          markDone(next.id, outputPath);
        } catch (e) {
          const fresh = useAppStore
            .getState()
            .files.find((f) => f.id === next.id);
          if (fresh?.status === "cancelled") continue;
          markError(next.id, String(e));
        }
      }
    } finally {
      setRunning(false);
    }
  };

  const handleCancelAll = async () => {
    stopRef.current = true;
    const inFlight = useAppStore
      .getState()
      .files.filter((f) => f.status === "running");
    await Promise.all(
      inFlight.map((f) =>
        cancelUpscale(f.id).catch(() => undefined)
      )
    );
    cancelAll();
  };

  const startDisabled = running || pendingCount === 0;

  return (
    <div className="flex items-center justify-between rounded-xl border border-zinc-200 bg-white p-3">
      <div className="text-sm text-zinc-600">
        {pendingCount > 0 && (
          <span>{pendingCount} 件 待機中</span>
        )}
        {runningCount > 0 && (
          <span className="ml-2 text-blue-600">{runningCount} 件 処理中</span>
        )}
      </div>
      <div className="flex gap-2">
        <button
          onClick={handleCancelAll}
          disabled={!running && runningCount === 0 && pendingCount === 0}
          className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm text-zinc-700 hover:bg-zinc-100 disabled:opacity-40"
        >
          すべて中断
        </button>
        <button
          onClick={handleStart}
          disabled={startDisabled}
          className="rounded-lg bg-blue-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-40"
        >
          アップスケール開始
        </button>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Type-check**

```bash
npx tsc --noEmit 2>&1 | tail -5
```

- [ ] **Step 3: Commit**

```bash
git add src/components/ActionBar.tsx
git commit -m "feat(ui): add ActionBar with sequential run loop and cancel-all"
```

---

## Task 17: Frontend — PreviewModal (Before/After slider)

**Files:**
- Create: `src/components/PreviewModal.tsx`

- [ ] **Step 1: Implement**

Path: `src/components/PreviewModal.tsx`

```tsx
import { useRef, useState } from "react";
import type { FileEntry } from "../state/store";
import { toAssetUrl } from "../lib/tauri";

interface Props {
  file: FileEntry | null;
  onClose: () => void;
}

export function PreviewModal({ file, onClose }: Props) {
  const [position, setPosition] = useState(50);
  const dragging = useRef(false);
  const containerRef = useRef<HTMLDivElement>(null);

  if (!file || !file.outputPath) return null;

  const beforeUrl = toAssetUrl(file.inputPath);
  const afterUrl = toAssetUrl(file.outputPath);

  const updateFromClientX = (clientX: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.max(0, Math.min(100, pct)));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6"
      onClick={onClose}
    >
      <div
        className="relative max-h-full max-w-5xl overflow-hidden rounded-xl bg-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-200 px-4 py-2">
          <div className="text-sm text-zinc-700">{file.inputName}</div>
          <button
            onClick={onClose}
            className="rounded-md px-2 py-1 text-sm text-zinc-500 hover:bg-zinc-100"
          >
            閉じる
          </button>
        </div>
        <div
          ref={containerRef}
          className="relative select-none overflow-hidden"
          style={{ width: "min(80vw, 1024px)", height: "min(70vh, 720px)" }}
          onMouseDown={(e) => {
            dragging.current = true;
            updateFromClientX(e.clientX);
          }}
          onMouseMove={(e) => dragging.current && updateFromClientX(e.clientX)}
          onMouseUp={() => (dragging.current = false)}
          onMouseLeave={() => (dragging.current = false)}
        >
          <img
            src={afterUrl}
            alt="after"
            className="absolute inset-0 h-full w-full object-contain"
          />
          <div
            className="absolute inset-y-0 left-0 overflow-hidden"
            style={{ width: `${position}%` }}
          >
            <img
              src={beforeUrl}
              alt="before"
              className="absolute inset-0 h-full object-contain"
              style={{ width: `${(100 / position) * 100}%`, maxWidth: "none" }}
            />
          </div>
          <div
            className="absolute inset-y-0 w-0.5 bg-white shadow"
            style={{ left: `${position}%` }}
          >
            <div className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white p-2 shadow ring-1 ring-zinc-300">
              <span className="text-xs text-zinc-600">⇔</span>
            </div>
          </div>
          <div className="absolute left-2 top-2 rounded bg-black/60 px-2 py-0.5 text-xs text-white">
            Before
          </div>
          <div className="absolute right-2 top-2 rounded bg-black/60 px-2 py-0.5 text-xs text-white">
            After
          </div>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Type-check**

```bash
npx tsc --noEmit 2>&1 | tail -5
```

- [ ] **Step 3: Commit**

```bash
git add src/components/PreviewModal.tsx
git commit -m "feat(ui): add PreviewModal with Before/After slider compare"
```

---

## Task 18: Frontend — Assemble App.tsx

**Files:**
- Modify: `src/App.tsx`
- Delete: `src/App.css`

- [ ] **Step 1: Replace `App.tsx`**

Path: `src/App.tsx`

```tsx
import { useState } from "react";
import type { FileEntry } from "./state/store";
import { DropZone } from "./components/DropZone";
import { FileList } from "./components/FileList";
import { SettingsPanel } from "./components/SettingsPanel";
import { ActionBar } from "./components/ActionBar";
import { PreviewModal } from "./components/PreviewModal";

function App() {
  const [preview, setPreview] = useState<FileEntry | null>(null);

  return (
    <div className="min-h-screen bg-zinc-100 p-6">
      <div className="mx-auto max-w-5xl">
        <header className="mb-6">
          <h1 className="text-2xl font-bold text-zinc-900">imageUpscaling</h1>
          <p className="text-sm text-zinc-500">
            Real-ESRGAN による画像高解像度化
          </p>
        </header>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_280px]">
          <div className="flex flex-col gap-4">
            <DropZone />
            <FileList onPreview={setPreview} />
          </div>
          <div className="flex flex-col gap-4">
            <SettingsPanel />
            <ActionBar />
          </div>
        </div>
      </div>

      <PreviewModal file={preview} onClose={() => setPreview(null)} />
    </div>
  );
}

export default App;
```

- [ ] **Step 2: Delete `App.css`**

```bash
rm /Users/poropi/Documents/develop/imageUpscaling/src/App.css
```

- [ ] **Step 3: Type-check and full build**

```bash
cd /Users/poropi/Documents/develop/imageUpscaling
npm run build 2>&1 | tail -15
```
Expected: build succeeds.

- [ ] **Step 4: Run all tests**

```bash
npm test 2>&1 | tail -20
```
Expected: all green.

- [ ] **Step 5: Commit**

```bash
git add src/App.tsx
git rm src/App.css
git commit -m "feat(ui): assemble App layout (dropzone, list, settings, actions, preview)"
```

---

## Task 19: Rust full-build sanity check

**Files:** none (verification only)

- [ ] **Step 1: cargo test**

```bash
source "$HOME/.cargo/env"
cd /Users/poropi/Documents/develop/imageUpscaling/src-tauri
cargo test --lib 2>&1 | tail -10
```
Expected: all parser + path tests pass.

- [ ] **Step 2: cargo build (debug)**

```bash
cargo build 2>&1 | tail -10
```
Expected: `Finished dev profile`.

- [ ] **Step 3: No commit needed** (verification only).

---

## Task 20: Manual end-to-end verification

**Files:** none (manual checklist)

- [ ] **Step 1: Start dev app**

```bash
cd /Users/poropi/Documents/develop/imageUpscaling
source "$HOME/.cargo/env"
npm run tauri dev
```

The window should launch with the imageUpscaling UI (header, drop zone, settings, action bar).

- [ ] **Step 2: Validate single-file run**

1. Drop one JPEG photo onto the drop zone
2. Verify it appears in the file list as "待機中"
3. Confirm Settings shows 4x + 一般
4. Click "アップスケール開始"
5. Expected: status → 処理中 with progress bar, then 完了
6. Open the source folder in Finder: there should be a new `*_x4.png` next to the input

- [ ] **Step 3: Validate batch + cancel**

1. Drop 3 images
2. Click Start, observe sequential processing (1 running at a time)
3. While one is processing, click すべて中断
4. Expected: running file flips to 中断済み, partial output file removed; remaining pending also become 中断済み

- [ ] **Step 4: Validate preview modal**

1. Click a completed row
2. Expected: modal opens with Before/After slider; dragging the divider reveals before vs after; X closes the modal

- [ ] **Step 5: Validate anime model**

1. Drop an anime/illustration image
2. Switch model to アニメ, scale 2x
3. Start, confirm a `*_x2.png` is produced

- [ ] **Step 6: Validate name collision**

1. Without removing the previous output, run the same source image again with the same scale
2. Expected: output is `*_x4_1.png` (incrementing counter)

- [ ] **Step 7: Validate error handling**

1. Manually rename the binary at `src-tauri/binaries/realesrgan-ncnn-vulkan-aarch64-apple-darwin` to something else temporarily
2. Run an upscale
3. Expected: the file row shows status エラー with a message that includes "sidecar"
4. Restore the binary name

- [ ] **Step 8: Document the run results**

Append a short note to the commit log or a `docs/superpowers/notes/2026-05-27-mvp-e2e.md` file capturing:
- macOS version
- Sample image size & dimensions
- Time taken for 4x on one image
- Anything that failed unexpectedly

- [ ] **Step 9: Final commit (any small fixes from manual run)**

If steps surfaced bugs, fix them, commit each fix with a descriptive message. Then:

```bash
git log --oneline develop ^main
```
Expected: a clean linear set of commits from Task 1 to Task 20.

---

## Done Criteria

- All cargo tests pass (`cargo test --lib`)
- All vitest tests pass (`npm test`)
- `npm run build` succeeds
- `npm run tauri dev` launches the UI
- Manual e2e checklist Steps 2–7 all pass on macOS Apple Silicon
- The `develop` branch has commits per task
