mod search;
mod secrets;

use std::fs;
use tauri::Manager;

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

/// Opens a web page in the system browser. Only https, so page content cannot start other programs.
#[tauri::command]
fn open_link(url: String) -> Result<(), String> {
    let parsed = url::Url::parse(&url).map_err(|e| e.to_string())?;
    if parsed.scheme() != "https" {
        return Err("only https links can be opened".into());
    }
    tauri_plugin_opener::open_url(parsed.as_str(), None::<&str>).map_err(|e| e.to_string())
}

pub fn run() {
    tauri::Builder::default()
        .manage(search::Nominatim::default())
        .invoke_handler(tauri::generate_handler![
            autorun,
            save_report,
            quit,
            open_link,
            search::nominatim_search,
            secrets::set_key,
            secrets::get_key,
            secrets::delete_key
        ])
        .setup(|app| {
            if let Some(window) = app.get_webview_window("main") {
                window.set_title(&app.package_info().name)?;
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running the application");
}
