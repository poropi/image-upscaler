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
