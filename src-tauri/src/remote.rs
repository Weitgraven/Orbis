//! Loads what a KML file points to on the web, after the user allowed that host.

use std::time::Duration;
use tauri::ipc::Response;

const MAX_BYTES: usize = 50_000_000;

#[tauri::command]
pub async fn fetch_url(url: String) -> Result<Response, String> {
    let parsed = url::Url::parse(&url).map_err(|e| e.to_string())?;
    if !matches!(parsed.scheme(), "http" | "https") {
        return Err("only web addresses can be loaded".into());
    }
    let host = parsed.host_str().map(str::to_owned);
    // Redirects may not leave the host the user allowed.
    let same_host = reqwest::redirect::Policy::custom(move |attempt| {
        if attempt.previous().len() < 5 && attempt.url().host_str() == host.as_deref() {
            attempt.follow()
        } else {
            attempt.stop()
        }
    });
    let client = reqwest::Client::builder()
        .user_agent(concat!("Orbis/", env!("CARGO_PKG_VERSION"), " (desktop globe app)"))
        .timeout(Duration::from_secs(30))
        .redirect(same_host)
        .build()
        .map_err(|e| e.to_string())?;
    let mut response = client.get(parsed).send().await.map_err(|e| e.to_string())?;
    if !response.status().is_success() {
        return Err(format!("the server answered {}", response.status()));
    }
    let mut body = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|e| e.to_string())? {
        if body.len() + chunk.len() > MAX_BYTES {
            return Err("the download is too large".into());
        }
        body.extend_from_slice(&chunk);
    }
    Ok(Response::new(body))
}
