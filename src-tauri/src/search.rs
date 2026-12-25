//! Nominatim usage policy: identifying User-Agent, at most one request per second, cache results.
//! https://operations.osmfoundation.org/policies/nominatim/
use std::{collections::HashMap, time::Duration};
use tokio::{sync::Mutex, time::Instant};

#[derive(Default)]
pub struct Nominatim(Mutex<State>);

#[derive(Default)]
struct State {
    last: Option<Instant>,
    cache: HashMap<String, String>,
}

#[tauri::command]
pub async fn nominatim_search(
    state: tauri::State<'_, Nominatim>,
    base: String,
    query: String,
) -> Result<String, String> {
    let mut url = url::Url::parse(&format!("{}/search", base.trim_end_matches('/'))).map_err(|e| e.to_string())?;
    if url.scheme() != "https" {
        return Err("the search service must use https".into());
    }
    url.query_pairs_mut()
        .append_pair("q", query.trim())
        .append_pair("format", "jsonv2")
        .append_pair("limit", "6");

    let mut state = state.0.lock().await;
    if let Some(body) = state.cache.get(url.as_str()) {
        return Ok(body.clone());
    }
    if let Some(last) = state.last {
        tokio::time::sleep_until(last + Duration::from_secs(1)).await;
    }
    state.last = Some(Instant::now());

    let body = reqwest::Client::builder()
        .user_agent(concat!("Orbis/", env!("CARGO_PKG_VERSION"), " (desktop globe app)"))
        .timeout(Duration::from_secs(10))
        .build()
        .map_err(|e| e.to_string())?
        .get(url.clone())
        .send()
        .await
        .and_then(|r| r.error_for_status())
        .map_err(|e| e.to_string())?
        .text()
        .await
        .map_err(|e| e.to_string())?;
    state.cache.insert(url.into(), body.clone());
    Ok(body)
}
