//! Owner password gate (port of internal/api/ownerpw.go): constant-time compare against
//! COZYROOM_OWNER_PASSWORD, per-client (CF-Connecting-IP / X-Real-IP / peer) failure
//! window of 1 minute — 10 failures per client, 60 global — and a 500 ms delay per miss.
use axum::http::{HeaderMap, HeaderValue, StatusCode, header};
use axum::response::Response;
use sha2::{Digest, Sha256};
use std::collections::HashMap;
use std::net::SocketAddr;
use std::sync::{Mutex, Once};
use std::time::{Duration, Instant};
use subtle::ConstantTimeEq;

const FAIL_DELAY: Duration = Duration::from_millis(500);
const FAIL_MAX: usize = 10;
const FAIL_GLOBAL_MAX: usize = 60;
const FAIL_MAX_KEYS: usize = 1000;
const WINDOW: Duration = Duration::from_secs(60);

#[derive(Default)]
struct Fails {
    by: HashMap<String, Vec<Instant>>,
    all: Vec<Instant>,
}

static FAILS: Mutex<Option<Fails>> = Mutex::new(None);
static UNSET_WARN: Once = Once::new();

fn password_ok(pw: &str) -> bool {
    let want = std::env::var("COZYROOM_OWNER_PASSWORD").unwrap_or_default();
    if want.is_empty() {
        UNSET_WARN.call_once(|| tracing::warn!("COZYROOM_OWNER_PASSWORD is not set: owner endpoints refuse every request"));
        return false;
    }
    let (a, b) = (Sha256::digest(pw.as_bytes()), Sha256::digest(want.as_bytes()));
    a.ct_eq(&b).into()
}

fn client_key(h: &HeaderMap, peer: Option<SocketAddr>) -> String {
    for name in ["cf-connecting-ip", "x-real-ip"] {
        if let Some(v) = h.get(name).and_then(|v| v.to_str().ok()).filter(|v| !v.is_empty()) {
            return v.to_string();
        }
    }
    peer.map(|p| p.ip().to_string()).unwrap_or_default()
}

fn recent(ts: &mut Vec<Instant>, now: Instant) {
    ts.retain(|t| now.duration_since(*t) < WINDOW);
}

fn blocked(key: &str, now: Instant) -> bool {
    let mut g = FAILS.lock().unwrap();
    let f = g.get_or_insert_with(Fails::default);
    recent(&mut f.all, now);
    let mut ts = f.by.remove(key).unwrap_or_default();
    recent(&mut ts, now);
    let n = ts.len();
    if n > 0 {
        f.by.insert(key.to_string(), ts);
    }
    if f.by.len() > FAIL_MAX_KEYS {
        f.by.retain(|_, v| {
            recent(v, now);
            !v.is_empty()
        });
    }
    if n >= FAIL_MAX {
        return true;
    }
    n > 0 && f.all.len() >= FAIL_GLOBAL_MAX
}

fn note_fail(key: &str, now: Instant) {
    let mut g = FAILS.lock().unwrap();
    let f = g.get_or_insert_with(Fails::default);
    f.by.entry(key.to_string()).or_default().push(now);
    f.all.push(now);
}

pub enum Auth {
    Ok,
    Unauthorized,
    TooMany,
}

/// ownerAuthPW: check `pw` for the request's client.
pub async fn check_pw(h: &HeaderMap, peer: Option<SocketAddr>, pw: &str) -> Auth {
    if pw.is_empty() {
        return if password_ok("") { Auth::Ok } else { Auth::Unauthorized };
    }
    let (key, now) = (client_key(h, peer), Instant::now());
    if blocked(&key, now) {
        return Auth::TooMany;
    }
    if password_ok(pw) {
        return Auth::Ok;
    }
    note_fail(&key, now);
    tokio::time::sleep(FAIL_DELAY).await;
    Auth::Unauthorized
}

/// ownerAuth: password from the X-Owner-Password header.
pub async fn check(h: &HeaderMap, peer: Option<SocketAddr>) -> Auth {
    let pw = h.get("x-owner-password").and_then(|v| v.to_str().ok()).unwrap_or("").to_string();
    check_pw(h, peer, &pw).await
}

/// The 401 / 429 replies the Go handlers write for a failed owner check (None when ok).
pub fn reject(a: &Auth) -> Option<Response> {
    match a {
        Auth::Ok => None,
        Auth::TooMany => {
            let mut r = crate::error::http_error(StatusCode::TOO_MANY_REQUESTS, "too many attempts");
            r.headers_mut().insert(header::RETRY_AFTER, HeaderValue::from_static("60"));
            Some(r)
        }
        Auth::Unauthorized => Some(crate::error::http_error(StatusCode::UNAUTHORIZED, "unauthorized")),
    }
}
