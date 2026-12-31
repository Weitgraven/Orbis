mod files;
mod places;
mod remote;
mod route;
mod search;
mod secrets;

use std::{
    fs,
    path::{Path, PathBuf},
};
use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    DragDropEvent, Emitter, Manager, WindowEvent,
};

const QUIT: &str = "quit";
const SETTINGS: &str = "settings";

/// The standard Quit item of macOS ends the app at once, without closing the window, so the
/// unsaved-changes question never comes. This puts our own item in its place, and adds Settings.
fn mac_menu(app: &tauri::AppHandle) -> tauri::Result<Menu<tauri::Wry>> {
    let menu = Menu::default(app)?;
    if let Some(first) = menu.items()?.first().and_then(|item| item.as_submenu()) {
        // Quit is the last item of the app's own menu.
        if let Some(last) = first.items()?.len().checked_sub(1) {
            first.remove_at(last)?;
        }
        let label = format!("Quit {}", app.package_info().name);
        first.append(&MenuItem::with_id(app, QUIT, label, true, Some("CmdOrCtrl+Q"))?)?;
        // Below About and its separator, where macOS apps have it.
        let settings = MenuItem::with_id(app, SETTINGS, "Settings…", true, Some("CmdOrCtrl+,"))?;
        first.insert(&settings, 2)?;
        first.insert(&PredefinedMenuItem::separator(app)?, 3)?;
    }
    Ok(menu)
}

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
    let mut builder = tauri::Builder::default();
    if cfg!(target_os = "macos") {
        builder = builder.menu(mac_menu).on_menu_event(|app, event| {
            if event.id() == SETTINGS {
                let _ = app.emit("open-settings", ());
            }
            if event.id() != QUIT {
                return;
            }
            // Closing the window runs the same question as its close button.
            match app.get_webview_window("main") {
                Some(window) => {
                    let _ = window.unminimize();
                    let _ = window.set_focus();
                    let _ = window.close();
                }
                None => app.exit(0),
            }
        });
    }
    let app = builder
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
        .manage(route::Router::default())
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
            route::find_route,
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
