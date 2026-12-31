//! API keys live in the OS keychain only. Never log them.
use keyring::{Entry, Error};

const SERVICE: &str = "app.orbis.desktop";

fn entry(name: &str) -> Result<Entry, String> {
    if !matches!(name, "esri" | "ion" | "ors") {
        return Err("unknown key name".into());
    }
    Entry::new(SERVICE, name).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn set_key(name: String, value: String) -> Result<(), String> {
    entry(&name)?.set_password(value.trim()).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn get_key(name: String) -> Result<Option<String>, String> {
    match entry(&name)?.get_password() {
        Ok(value) => Ok(Some(value)),
        Err(Error::NoEntry) => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

#[tauri::command]
pub fn delete_key(name: String) -> Result<(), String> {
    match entry(&name)?.delete_credential() {
        Ok(()) | Err(Error::NoEntry) => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}
