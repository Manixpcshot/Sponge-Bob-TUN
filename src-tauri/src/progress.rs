use crate::types::{ProgressData, TrafficDayPoint};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

/// Simple JSON-backed progress store (achievements, missions, jellyfish
/// records, daily traffic history). Mirrors `electron/core/progressStore.ts`.
pub struct ProgressStore {
    path: PathBuf,
    cache: Mutex<ProgressData>,
}

fn today_string() -> String {
    // YYYY-MM-DD in UTC — matches the TS side (toISOString slice).
    let now = crate::log_sanitizer::now_millis();
    let secs = now / 1000;
    let days = secs / 86_400;
    // Civil-from-days algorithm (Howard Hinnant) for the UTC date.
    let z = days as i64 + 719_468;
    let era = z / 146_097;
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1_460 + doe / 36_524 - doe / 146_096) / 365;
    let y = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let d = doy - (153 * mp + 2) / 5 + 1;
    let m = if mp < 10 { mp + 3 } else { mp - 9 };
    let y = if m <= 2 { y + 1 } else { y };
    format!("{:04}-{:02}-{:02}", y, m, d)
}

impl ProgressStore {
    pub fn new(data_dir: &Path) -> Self {
        fs::create_dir_all(data_dir).ok();
        let path = data_dir.join("progress.json");
        let cache = fs::read_to_string(&path)
            .ok()
            .and_then(|txt| serde_json::from_str::<ProgressData>(&txt).ok())
            .unwrap_or_default();
        Self {
            path,
            cache: Mutex::new(cache),
        }
    }

    pub fn get(&self) -> ProgressData {
        self.cache.lock().unwrap().clone()
    }

    pub fn save(&self, data: ProgressData) {
        {
            let mut g = self.cache.lock().unwrap();
            *g = data.clone();
        }
        if let Ok(json) = serde_json::to_string_pretty(&data) {
            let _ = fs::write(&self.path, json);
        }
    }

    /// Records traffic deltas into today's bucket (kept to the last 60 days).
    pub fn record_traffic(&self, up_delta: u64, down_delta: u64) {
        let mut g = self.cache.lock().unwrap();
        let today = today_string();
        match g.traffic_history.last_mut() {
            Some(last) if last.date == today => {
                last.upload_bytes += up_delta;
                last.download_bytes += down_delta;
            }
            _ => {
                g.traffic_history.push(TrafficDayPoint {
                    date: today,
                    upload_bytes: up_delta,
                    download_bytes: down_delta,
                });
            }
        }
        if g.traffic_history.len() > 60 {
            let drop_n = g.traffic_history.len() - 60;
            g.traffic_history.drain(0..drop_n);
        }
        if let Ok(json) = serde_json::to_string_pretty(&*g) {
            let _ = fs::write(&self.path, json);
        }
    }

    /// Merges UI progress (scores, achievements, missions) without touching
    /// the traffic history or backup timestamp maintained by the backend.
    pub fn merge_ui_progress(&self, incoming: ProgressData) {
        let mut g = self.cache.lock().unwrap();
        g.best_jelly_score = incoming.best_jelly_score;
        g.total_jelly_catches = incoming.total_jelly_catches;
        g.achievements = incoming.achievements;
        g.missions_date = incoming.missions_date;
        g.missions_done = incoming.missions_done;
        g.speed_history = incoming.speed_history;
        if let Ok(json) = serde_json::to_string_pretty(&*g) {
            let _ = fs::write(&self.path, json);
        }
    }

    pub fn mark_backup_done(&self) {
        let mut g = self.cache.lock().unwrap();
        g.last_backup_at = crate::log_sanitizer::now_millis();
        if let Ok(json) = serde_json::to_string_pretty(&*g) {
            let _ = fs::write(&self.path, json);
        }
    }
}
