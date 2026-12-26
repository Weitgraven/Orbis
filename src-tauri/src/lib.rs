mod files;
mod places;
mod remote;
mod search;
mod secrets;

use std::{
    fs,
    path::{Path, PathBuf},
};
use tauri::{DragDropEvent, Manager, WindowEvent};

#[derive(serde::Serialize)]
struct Autorun {
    minutes: f64,
    sharpness: Option<f64>,
}

/// ORBIS_BENCH=<minutes> starts the benchmark on launch and quits afterwards (0 = one lap).
/// ORBIS_SHARPNESS=1|1.5|2 overrides the sharpness setting for that run.
#[tauri::command]
fn autorun() -> Option<Autorun> {
    let number = |name| std::env::var(name).ok()?.parse().ok();
    Some(Autorun {
        minutes: number("ORBIS_BENCH")?,
        sharpness: number("ORBIS_SHARPNESS"),
    })
}

#[tauri::command]
fn save_report(app: tauri::AppHandle, report: String) -> Result<String, String> {
    let dir = app.path().download_dir().map_err(|e| e.to_string())?;
    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_err(|e| e.to_string())?
        .as_secs();
    let path = dir.join(format!("orbis-benchmark-{}-{stamp}.json", std::env::consts::OS));
    fs::write(&path, report).map_err(|e| e.to_string())?;
    Ok(path.display().to_string())
}

#[tauri::command]
fn quit(app: tauri::AppHandle) {
    app.exit(0);
}

/// Opens a web page in the system browser. Only web addresses, so page content cannot start other programs.
#[tauri::command]
fn open_link(url: String) -> Result<(), String> {
    let parsed = url::Url::parse(&url).map_err(|e| e.to_string())?;
    if !matches!(parsed.scheme(), "https" | "http") {
        return Err("only web links can be opened".into());
    }
    tauri_plugin_opener::open_url(parsed.as_str(), None::<&str>).map_err(|e| e.to_string())
}

pub fn run() {
    let app = tauri::Builder::default()
        // Must come first: a second start hands its files to the running app.
        .plugin(tauri_plugin_single_instance::init(|app, args, cwd| {
            files::open(app, args.iter().skip(1).map(|a| Path::new(&cwd).join(a)));
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .manage(files::Opened::default())
        .manage(search::Nominatim::default())
        .on_window_event(|window, event| {
            if let WindowEvent::DragDrop(DragDropEvent::Drop { paths, .. }) = event {
                files::open(window.app_handle(), paths.iter().cloned());
            }
        })
        .invoke_handler(tauri::generate_handler![
            autorun,
            save_report,
            quit,
            open_link,
            search::nominatim_search,
            secrets::set_key,
            secrets::get_key,
            secrets::delete_key,
            files::take_opened,
            files::pick_files,
            files::read_file,
            files::read_sibling,
            places::load_places,
            places::save_places,
            places::pick_save,
            places::write_file,
            remote::fetch_url
        ])
        .setup(|app| {
            if let Some(window) = app.get_webview_window("main") {
                window.set_title(&app.package_info().name)?;
            }
            // Files given on the command line (file association on Windows).
            files::open(app.handle(), std::env::args_os().skip(1).map(PathBuf::from));
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while running the application");
    app.run(|_app, _event| {
        // macOS hands over opened files as events instead of arguments.
        #[cfg(target_os = "macos")]
        if let tauri::RunEvent::Opened { urls } = _event {
            files::open(_app, urls.iter().filter_map(|u| u.to_file_path().ok()));
        }
    });
}
