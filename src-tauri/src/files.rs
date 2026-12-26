//! Reading the files a user opens. The page can only read what the user chose here
//! (dialog, drop, file association) and images or KML next to those files.

use std::{
    collections::HashSet,
    fs,
    path::{Component, Path, PathBuf},
    sync::Mutex,
};
use tauri::{ipc::Response, AppHandle, Emitter, Manager, State};
use tauri_plugin_dialog::DialogExt;

const MAX_BYTES: u64 = 200_000_000;
const SIBLINGS: [&str; 8] = ["kml", "kmz", "png", "jpg", "jpeg", "gif", "bmp", "webp"];

#[derive(Default)]
pub struct Opened {
    chosen: Mutex<HashSet<PathBuf>>,
    /// Files waiting for the page to ask for them.
    waiting: Mutex<Vec<PathBuf>>,
}

pub(crate) fn is_kml(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .is_some_and(|e| e.eq_ignore_ascii_case("kml") || e.eq_ignore_ascii_case("kmz"))
}

impl Opened {
    /// A file the user chose, to read or to save over.
    pub(crate) fn allow(&self, path: PathBuf) {
        self.chosen.lock().unwrap().insert(path);
    }
}

/// Records files the user asked to open and tells the page.
pub fn open(app: &AppHandle, paths: impl IntoIterator<Item = PathBuf>) {
    let paths: Vec<PathBuf> = paths.into_iter().filter(|p| is_kml(p) && p.is_file()).collect();
    if paths.is_empty() {
        return;
    }
    let state = app.state::<Opened>();
    state.chosen.lock().unwrap().extend(paths.iter().cloned());
    state.waiting.lock().unwrap().extend(paths);
    let _ = app.emit("open-files", ());
}

#[tauri::command]
pub fn take_opened(state: State<Opened>) -> Vec<String> {
    let paths = std::mem::take(&mut *state.waiting.lock().unwrap());
    paths.iter().map(|p| p.display().to_string()).collect()
}

#[tauri::command]
pub async fn pick_files(app: AppHandle) {
    let picked = app
        .dialog()
        .file()
        .add_filter("KML / KMZ", &["kml", "kmz"])
        .blocking_pick_files()
        .unwrap_or_default();
    open(&app, picked.into_iter().filter_map(|f| f.into_path().ok()));
}

fn read(path: &Path) -> Result<Response, String> {
    if fs::metadata(path).map_err(|e| e.to_string())?.len() > MAX_BYTES {
        return Err("the file is too large".into());
    }
    fs::read(path).map(Response::new).map_err(|e| e.to_string())
}

pub(crate) fn chosen(state: &State<Opened>, path: &str) -> Result<PathBuf, String> {
    let path = PathBuf::from(path);
    if state.chosen.lock().unwrap().contains(&path) {
        Ok(path)
    } else {
        Err("this file was not opened by you".into())
    }
}

#[tauri::command]
pub fn read_file(state: State<Opened>, path: String) -> Result<Response, String> {
    read(&chosen(&state, &path)?)
}

/// The file `relative` to the folder of `base`, never outside that folder.
fn sibling(base: &Path, relative: &str) -> Result<PathBuf, String> {
    let relative = Path::new(relative);
    let plain = relative.components().all(|c| matches!(c, Component::Normal(_)));
    let known = relative
        .extension()
        .and_then(|e| e.to_str())
        .is_some_and(|e| SIBLINGS.contains(&e.to_ascii_lowercase().as_str()));
    if !plain || !known {
        return Err("only images and KML files next to the opened file can be loaded".into());
    }
    let folder = base.parent().ok_or("no folder")?.canonicalize().map_err(|e| e.to_string())?;
    let path = folder.join(relative).canonicalize().map_err(|e| e.to_string())?;
    // A link inside the folder could point elsewhere.
    if !path.starts_with(&folder) {
        return Err("outside the folder of the opened file".into());
    }
    Ok(path)
}

#[tauri::command]
pub fn read_sibling(state: State<Opened>, path: String, relative: String) -> Result<Response, String> {
    read(&sibling(&chosen(&state, &path)?, &relative)?)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn siblings_stay_in_the_folder() {
        let dir = std::env::temp_dir().join(format!("orbis-test-{}", std::process::id()));
        fs::create_dir_all(dir.join("files")).unwrap();
        fs::write(dir.join("files/a.png"), "x").unwrap();
        fs::write(dir.join("secret.txt"), "x").unwrap();
        let base = dir.join("map.kml");
        assert!(sibling(&base, "files/a.png").is_ok());
        for bad in ["../a.png", "/etc/a.png", "C:\\a.png", "secret.txt", "files/missing.png"] {
            assert!(sibling(&base, bad).is_err(), "{bad}");
        }
        fs::remove_dir_all(dir).unwrap();
    }
}
