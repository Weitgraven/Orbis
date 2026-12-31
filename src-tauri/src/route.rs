//! Routes from the OSRM servers that FOSSGIS runs for openstreetmap.org: identifying User-Agent,
//! at most one request per second, no heavy use. https://routing.openstreetmap.de/about.html
use std::time::Duration;
use tokio::{sync::Mutex, time::Instant};

#[derive(Default)]
pub struct Router(Mutex<Option<Instant>>);

fn address(travel: &str, points: &[[f64; 2]]) -> Result<String, String> {
    if !matches!(travel, "car" | "bike" | "foot") {
        return Err("unknown way of travelling".into());
    }
    let on_earth = |p: &[f64; 2]| p[0].abs() <= 180.0 && p[1].abs() <= 90.0;
    if !(2..=25).contains(&points.len()) || !points.iter().all(on_earth) {
        return Err("a route takes 2 to 25 points".into());
    }
    let path: Vec<String> = points.iter().map(|p| format!("{:.6},{:.6}", p[0], p[1])).collect();
    Ok(format!(
        "https://routing.openstreetmap.de/routed-{travel}/route/v1/driving/{}?overview=full&geometries=geojson",
        path.join(";")
    ))
}

#[tauri::command]
pub async fn find_route(
    state: tauri::State<'_, Router>,
    travel: String,
    points: Vec<[f64; 2]>,
) -> Result<String, String> {
    let url = address(&travel, &points)?;
    let mut last = state.0.lock().await;
    if let Some(before) = *last {
        tokio::time::sleep_until(before + Duration::from_secs(1)).await;
    }
    *last = Some(Instant::now());

    let response = reqwest::Client::builder()
        .user_agent(concat!("Orbis/", env!("CARGO_PKG_VERSION"), " (desktop globe app)"))
        .timeout(Duration::from_secs(20))
        .build()
        .map_err(|e| e.to_string())?
        .get(url)
        .send()
        .await
        .map_err(|e| e.without_url().to_string())?;
    // "No route" comes with status 400 and says so in the body.
    let status = response.status();
    if !status.is_success() && status.as_u16() != 400 {
        return Err(status.to_string());
    }
    response.text().await.map_err(|e| e.without_url().to_string())
}

#[cfg(test)]
mod tests {
    use super::address;

    #[test]
    fn asks_only_for_known_travel_and_real_points() {
        let points = [[5.12, 52.09], [5.11, 52.089]];
        assert!(address("bike", &points).unwrap().contains("routed-bike/route/v1/driving/5.120000,52.090000;5.110000,52.089000?"));
        assert!(address("../x", &points).is_err());
        assert!(address("car", &points[..1]).is_err());
        assert!(address("car", &[[200.0, 0.0], [0.0, 0.0]]).is_err());
    }
}
