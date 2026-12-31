//! Routes from openrouteservice, with the user's own free key. Terms:
//! https://account.heigit.org/info/tos, limits (2000 a day, 40 a minute): https://account.heigit.org/info/plans
//! The key stays on this side: it is read from the keychain and never handed to the webview.
use std::time::Duration;
use tokio::{sync::Mutex, time::Instant};

#[derive(Default)]
pub struct Router(Mutex<Option<Instant>>);

fn address(travel: &str, points: &[[f64; 2]]) -> Result<String, String> {
    let profile = match travel {
        "car" => "driving-car",
        "bike" => "cycling-regular",
        "foot" => "foot-walking",
        _ => return Err("unknown way of travelling".into()),
    };
    let on_earth = |p: &[f64; 2]| p[0].abs() <= 180.0 && p[1].abs() <= 90.0;
    if !(2..=50).contains(&points.len()) || !points.iter().all(on_earth) {
        return Err("a route takes 2 to 50 points".into());
    }
    Ok(format!("https://api.heigit.org/openrouteservice/v2/directions/{profile}/geojson"))
}

#[tauri::command]
pub async fn find_route(
    state: tauri::State<'_, Router>,
    travel: String,
    points: Vec<[f64; 2]>,
) -> Result<String, String> {
    let url = address(&travel, &points)?;
    let key = crate::secrets::get_key("ors".into())?.ok_or("no key")?;
    let mut last = state.0.lock().await;
    if let Some(before) = *last {
        tokio::time::sleep_until(before + Duration::from_millis(1500)).await;
    }
    *last = Some(Instant::now());

    let response = reqwest::Client::builder()
        .user_agent(concat!("Orbis/", env!("CARGO_PKG_VERSION"), " (desktop globe app)"))
        .timeout(Duration::from_secs(20))
        .build()
        .map_err(|e| e.to_string())?
        .post(url)
        .header("Authorization", key)
        .header("Content-Type", "application/json")
        .body(serde_json::json!({ "coordinates": points }).to_string())
        .send()
        .await
        .map_err(|e| e.without_url().to_string())?;
    // "No route" and the like come with status 400 or 404 and say why in the body.
    let status = response.status();
    if !status.is_success() && !matches!(status.as_u16(), 400 | 404) {
        return Err(status.as_u16().to_string());
    }
    response.text().await.map_err(|e| e.without_url().to_string())
}

#[cfg(test)]
mod tests {
    use super::address;

    #[test]
    fn asks_only_for_known_travel_and_real_points() {
        let points = [[5.12, 52.09], [5.11, 52.089]];
        assert!(address("bike", &points).unwrap().ends_with("/directions/cycling-regular/geojson"));
        assert!(address("../x", &points).is_err());
        assert!(address("car", &points[..1]).is_err());
        assert!(address("car", &[[200.0, 0.0], [0.0, 0.0]]).is_err());
    }
}
