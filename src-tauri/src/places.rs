//! Writing: My Places (kept by the app, with backups) and files the user chose a place for.

use std::{
    ffi::OsString,
    fs,
    path::{Path, PathBuf},
};
use tauri::{
    ipc::{InvokeBody, Request, Response},
    AppHandle, Manager, State,
};
use tauri_plugin_dialog::DialogExt;

use crate::files::{chosen, is_kml, Opened};

const BACKUPS: u8 = 3;

fn with_suffix(path: &Path, suffix: &str) -> PathBuf {
    let mut name: OsString = path.into();
    name.push(suffix);
    name.into()
}

/// Writes next to the file first and renames, so a crash cannot leave half a file.
fn write_safely(path: &Path, bytes: &[u8]) -> Result<(), String> {
    let temporary = with_suffix(path, ".orbis-tmp");
    fs::write(&temporary, bytes).map_err(|e| e.to_string())?;
    fs::rename(&temporary, path).map_err(|e| {
        let _ = fs::remove_file(&temporary);
        e.to_string()
    })
}

/// Keeps the last few versions as `<file>.1` (newest) to `<file>.3`.
fn back_up(path: &Path) -> Result<(), String> {
    if !path.exists() {
        return Ok(());
    }
    for n in (1..BACKUPS).rev() {
        let from = with_suffix(path, &format!(".{n}"));
        if from.exists() {
            fs::rename(&from, with_suffix(path, &format!(".{}", n + 1))).map_err(|e| e.to_string())?;
        }
    }
    fs::copy(path, with_suffix(path, ".1")).map(drop).map_err(|e| e.to_string())
}

fn places_path(app: &AppHandle) -> Result<PathBuf, String> {
    let dir = app.path().app_data_dir().map_err(|e| e.to_string())?;
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    Ok(dir.join("myplaces.kmz"))
}

fn body<'a>(request: &'a Request) -> Result<&'a [u8], String> {
    match request.body() {
        InvokeBody::Raw(bytes) => Ok(bytes),
        _ => Err("expected file contents".into()),
    }
}

/// Empty when there is no My Places yet.
#[tauri::command]
pub fn load_places(app: AppHandle) -> Result<Response, String> {
    let path = places_path(&app)?;
    if !path.exists() {
        return Ok(Response::new(Vec::new()));
    }
    fs::read(path).map(Response::new).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn save_places(app: AppHandle, request: Request) -> Result<(), String> {
    let path = places_path(&app)?;
    back_up(&path)?;
    write_safely(&path, body(&request)?)
}

#[tauri::command]
pub async fn pick_save(app: AppHandle, name: String) -> Option<String> {
    let kmz = name.to_ascii_lowercase().ends_with(".kmz");
    let mut dialog = app.dialog().file().set_file_name(&name);
    let filters = [("KMZ", "kmz"), ("KML", "kml")];
    // The first filter is the preselected one.
    for (label, extension) in if kmz { filters } else { [filters[1], filters[0]] } {
        dialog = dialog.add_filter(label, &[extension]);
    }
    let path = dialog.blocking_save_file()?.into_path().ok()?;
    if !is_kml(&path) {
        return None;
    }
    app.state::<Opened>().allow(path.clone());
    Some(path.display().to_string())
}

#[tauri::command]
pub fn write_file(state: State<Opened>, request: Request) -> Result<(), String> {
    let path = request.headers().get("path").and_then(|v| v.to_str().ok()).ok_or("no path")?;
    let path = percent_encoding::percent_decode_str(path).decode_utf8().map_err(|e| e.to_string())?;
    write_safely(&chosen(&state, &path)?, body(&request)?)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_three_backups() {
        let dir = std::env::temp_dir().join(format!("orbis-backup-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let file = dir.join("p.kmz");
        for version in ["a", "b", "c", "d", "e"] {
            back_up(&file).unwrap();
            write_safely(&file, version.as_bytes()).unwrap();
        }
        let read = |suffix: &str| fs::read_to_string(with_suffix(&file, suffix)).unwrap();
        assert_eq!([read(""), read(".1"), read(".2"), read(".3")], ["e", "d", "c", "b"]);
        assert_eq!(fs::read_dir(&dir).unwrap().count(), 4);
        fs::remove_dir_all(dir).unwrap();
    }
}
