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
