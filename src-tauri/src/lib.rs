use std::fs;
use tauri::Manager;

/// ORBIS_BENCH=<minutes> starts the benchmark on launch and quits afterwards (0 = one lap).
#[tauri::command]
fn autorun_minutes() -> Option<f64> {
    std::env::var("ORBIS_BENCH").ok()?.parse().ok()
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

pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![autorun_minutes, save_report, quit])
        .setup(|app| {
            if let Some(window) = app.get_webview_window("main") {
                window.set_title(&app.package_info().name)?;
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running the application");
}
