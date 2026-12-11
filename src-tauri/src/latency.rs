use crate::log_sanitizer::now_millis;
use crate::types::{PublicServerInfo, ServerSecretRecord};
use std::collections::{HashMap, HashSet};
use std::sync::Arc;
use std::time::{Duration, Instant};
use tokio::net::TcpStream;
use tokio::sync::Semaphore;

#[derive(Debug, Clone)]
pub struct LatencyCheckResult {
    pub latency_ms: Option<u32>,
    pub healthy: bool,
    pub checked_at: i64,
}

pub async fn tcp_ping(host: &str, port: u16, timeout_ms: u64) -> Option<u32> {
    let start = Instant::now();
    let fut = TcpStream::connect((host, port));
    match tokio::time::timeout(Duration::from_millis(timeout_ms), fut).await {
        Ok(Ok(stream)) => {
            drop(stream);
            Some(start.elapsed().as_millis().max(1) as u32)
        }
        _ => None,
    }
}

pub async fn measure_all_servers(
    servers: &[ServerSecretRecord],
    concurrency: usize,
    timeout_ms: u64,
) -> HashMap<String, LatencyCheckResult> {
    let sem = Arc::new(Semaphore::new(concurrency.max(1)));
    let mut handles = Vec::with_capacity(servers.len());

    for srv in servers {
        let sem_c = sem.clone();
        let id = srv.id.clone();
        let addr = srv.address.clone();
        let port = srv.port;
        handles.push(tokio::spawn(async move {
            let _permit = sem_c.acquire_owned().await;
            let lat = tcp_ping(&addr, port, timeout_ms).await;
            (
                id,
                LatencyCheckResult {
                    latency_ms: lat,
                    healthy: lat.is_some(),
                    checked_at: now_millis(),
                },
            )
        }));
    }

    let mut map = HashMap::with_capacity(servers.len());
    for h in handles {
        if let Ok((id, res)) = h.await {
            map.insert(id, res);
        }
    }
    map
}

pub async fn check_proxy_egress_health(http_port: u16, timeout_ms: u64) -> bool {
    let Ok(proxy) = reqwest::Proxy::all(format!("http://127.0.0.1:{}", http_port)) else {
        return false;
    };
    let Ok(client) = reqwest::Client::builder()
        .proxy(proxy)
        .timeout(Duration::from_millis(timeout_ms))
        .build()
    else {
        return false;
    };

    match client
        .get("https://www.gstatic.com/generate_204")
        .send()
        .await
    {
        Ok(resp) => resp.status().as_u16() == 204 || resp.status().is_success(),
        Err(_) => false,
    }
}

pub fn pick_best_server<'a>(
    servers: &'a [PublicServerInfo],
    pinned_ids: &HashSet<String>,
    exclude_ids: &HashSet<String>,
) -> Option<&'a PublicServerInfo> {
    let mut candidates: Vec<&PublicServerInfo> = servers
        .iter()
        .filter(|s| !exclude_ids.contains(&s.id))
        .collect();
    if candidates.is_empty() {
        candidates = servers.iter().collect();
    }
    if candidates.is_empty() {
        return None;
    }

    // Ranking mirrors the tested TypeScript selectBestServer():
    //   rank 0 = healthy with measured latency and no recent failures,
    //   rank 1 = untested (no measurement yet),
    //   rank 2 = unhealthy or with recorded failures;
    // then fewer failures, then lowest latency (pinned servers get a small -15ms bonus).
    let rank_tier = |s: &PublicServerInfo| -> u8 {
        if s.healthy && s.latency_ms.is_some() && s.consecutive_failures == 0 {
            0
        } else if !s.healthy || s.consecutive_failures > 0 {
            2
        } else {
            1
        }
    };
    let effective_latency = |s: &PublicServerInfo| -> i64 {
        match s.latency_ms {
            Some(l) => {
                let bonus = if pinned_ids.contains(&s.id) { -15 } else { 0 };
                l as i64 + bonus
            }
            None => 999_999,
        }
    };

    candidates.sort_by(|a, b| {
        rank_tier(a)
            .cmp(&rank_tier(b))
            .then_with(|| a.consecutive_failures.cmp(&b.consecutive_failures))
            .then_with(|| effective_latency(a).cmp(&effective_latency(b)))
    });

    candidates.into_iter().next()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn mk(id: &str, latency: Option<u32>, healthy: bool, failures: u32) -> PublicServerInfo {
        PublicServerInfo {
            id: id.to_string(),
            remark: id.to_string(),
            protocol: "vless".to_string(),
            country_code: "??".to_string(),
            country_name_fa: "نامشخص".to_string(),
            country_name_en: "Unknown".to_string(),
            network: "tcp".to_string(),
            security: "reality".to_string(),
            is_pinned: false,
            latency_ms: latency,
            healthy,
            last_checked_at: None,
            consecutive_failures: failures,
        }
    }

    fn pinset(ids: &[&str]) -> HashSet<String> {
        ids.iter().map(|s| s.to_string()).collect()
    }

    #[test]
    fn prefers_fastest_healthy_server() {
        let servers = vec![
            mk("slow", Some(300), true, 0),
            mk("fast", Some(90), true, 0),
            mk("untested", None, true, 0),
        ];
        let best = pick_best_server(&servers, &pinset(&[]), &HashSet::new()).unwrap();
        assert_eq!(best.id, "fast");
    }

    #[test]
    fn pin_bonus_breaks_close_latency_tie() {
        // Pinned 70ms => effective 55ms beats unpinned 60ms.
        let servers = vec![
            mk("plain", Some(60), true, 0),
            mk("fav", Some(70), true, 0),
        ];
        let best = pick_best_server(&servers, &pinset(&["fav"]), &HashSet::new()).unwrap();
        assert_eq!(best.id, "fav");

        // But a clearly faster server still wins over a pinned one (50ms < 55ms).
        let servers = vec![
            mk("plain", Some(50), true, 0),
            mk("fav", Some(70), true, 0),
        ];
        let best = pick_best_server(&servers, &pinset(&["fav"]), &HashSet::new()).unwrap();
        assert_eq!(best.id, "plain");
    }

    #[test]
    fn pin_bonus_requires_pin_membership() {
        // The serialized is_pinned flag alone must NOT grant the bonus —
        // only membership of the pinned-id set does (mirrors TS selectBestServer).
        let mut flagged = mk("flagged", Some(70), true, 0);
        flagged.is_pinned = true;
        let servers = vec![mk("plain", Some(60), true, 0), flagged];
        let best = pick_best_server(&servers, &pinset(&[]), &HashSet::new()).unwrap();
        assert_eq!(best.id, "plain");
    }

    #[test]
    fn untested_ranks_after_healthy_before_failed() {
        let servers = vec![
            mk("failed", Some(5), false, 3),
            mk("untested", None, true, 0),
            mk("healthy", Some(120), true, 0),
        ];
        let best = pick_best_server(&servers, &pinset(&[]), &HashSet::new()).unwrap();
        assert_eq!(best.id, "healthy");

        // Without any healthy measured server, the untested one is the fallback.
        let servers = vec![
            mk("failed", Some(5), false, 3),
            mk("untested", None, true, 0),
        ];
        let best = pick_best_server(&servers, &pinset(&[]), &HashSet::new()).unwrap();
        assert_eq!(best.id, "untested");
    }

    #[test]
    fn fewer_failures_breaks_ties_within_tier() {
        let servers = vec![
            mk("flaky", None, false, 3),
            mk("steadier", None, false, 1),
        ];
        let best = pick_best_server(&servers, &pinset(&[]), &HashSet::new()).unwrap();
        assert_eq!(best.id, "steadier");
    }

    #[test]
    fn excluded_ids_are_skipped() {
        let servers = vec![
            mk("best", Some(10), true, 0),
            mk("second", Some(50), true, 0),
        ];
        let mut exclude = HashSet::new();
        exclude.insert("best".to_string());
        let best = pick_best_server(&servers, &pinset(&[]), &exclude).unwrap();
        assert_eq!(best.id, "second");

        // If everything is excluded, fall back to the full list instead of giving up.
        exclude.insert("second".to_string());
        let best = pick_best_server(&servers, &pinset(&[]), &exclude).unwrap();
        assert_eq!(best.id, "best");
    }
}
