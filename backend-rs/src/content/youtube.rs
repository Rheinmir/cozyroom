//! YouTube via yt-dlp: search (5 min cache), channel listing/search, audio stream proxy
//! (stream URL cached 4 h, refetched once when a cached URL fails), and `yt-dlp -U`.
//! Port of internal/api/youtube.go. NOTE (kept for parity): no owner password here in Go.
//! POST /api/youtube/download lives with the library scanner (shared indexing code).
use crate::{AppState, error, json};
use axum::body::Body;
use axum::extract::{Path, Query, State};
use axum::http::{HeaderMap, HeaderValue, StatusCode, header};
use axum::response::{IntoResponse, Response};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::Mutex;
use std::time::{Duration, Instant};

static YT_ID: std::sync::LazyLock<regex::Regex> = std::sync::LazyLock::new(|| regex::Regex::new(r"^[a-zA-Z0-9_-]{11}$").unwrap());
static STREAM_CACHE: Mutex<Option<HashMap<String, (String, Instant)>>> = Mutex::new(None);
static SEARCH_CACHE: Mutex<Option<HashMap<String, (Vec<Result_>, Instant)>>> = Mutex::new(None);

#[derive(Serialize, Clone)]
pub struct Result_ {
    id: String,
    title: String,
    duration: i64,
    thumbnail: String,
    uploader: String,
    channel_url: String,
}

#[derive(Deserialize, Default)]
#[serde(default)]
struct Entry { id: String, title: String, duration: Option<f64>, thumbnail: String, uploader: String, channel_url: String, uploader_id: String }

#[derive(Deserialize, Default)]
#[serde(default)]
struct Playlist { entries: Option<Vec<Entry>> }

/// Go's json.Unmarshal into string fields fails on non-strings; yt-dlp emits null for
/// missing values, which Go turns into "" — serde: Option-free fields + null → default.
fn parse_playlist(out: &[u8]) -> Option<Playlist> {
    let v: serde_json::Value = serde_json::from_slice(out).ok()?;
    let clean = |v: &serde_json::Value| -> serde_json::Value {
        match v {
            serde_json::Value::Object(m) => serde_json::Value::Object(m.iter().filter(|(_, x)| !x.is_null()).map(|(k, x)| (k.clone(), x.clone())).collect()),
            o => o.clone(),
        }
    };
    let entries = v.get("entries").and_then(|e| e.as_array()).map(|a| a.iter().map(clean).collect::<Vec<_>>());
    let pl = serde_json::json!({ "entries": entries });
    serde_json::from_value(pl).ok()
}

async fn ytdlp(args: &[String]) -> Result<Vec<u8>, String> {
    let out = tokio::process::Command::new("yt-dlp").args(args).kill_on_drop(true).output().await.map_err(|e| e.to_string())?;
    if !out.status.success() { return Err(format!("{}", out.status)); }
    Ok(out.stdout)
}

pub async fn search(Query(q): Query<HashMap<String, String>>) -> Response {
    let query = q.get("q").map(|s| s.trim().to_string()).unwrap_or_default();
    if query.is_empty() { return error::http_error(StatusCode::BAD_REQUEST, "missing query"); }
    let key = query.to_lowercase();
    if let Some(hit) = SEARCH_CACHE.lock().unwrap().get_or_insert_with(HashMap::new).get(&key).filter(|e| Instant::now() < e.1).map(|e| e.0.clone()) {
        return json::ok(None, &hit);
    }
    let out = match ytdlp(&["--flat-playlist".into(), "--dump-single-json".into(), format!("ytsearch10:{query}")]).await {
        Ok(o) => o,
        Err(e) => { tracing::warn!("yt-dlp search: {e}"); return error::http_error(StatusCode::INTERNAL_SERVER_ERROR, "search failed"); }
    };
    let Some(pl) = parse_playlist(&out) else { return error::http_error(StatusCode::INTERNAL_SERVER_ERROR, "parse failed") };
    let results: Vec<Result_> = pl.entries.unwrap_or_default().into_iter().map(|e| {
        let channel_url = if e.channel_url.is_empty() && !e.uploader_id.is_empty() { format!("https://www.youtube.com/@{}", e.uploader_id) } else { e.channel_url };
        Result_ { id: e.id, title: e.title, duration: e.duration.map_or(0, |d| d as i64), thumbnail: e.thumbnail, uploader: e.uploader, channel_url }
    }).collect();
    SEARCH_CACHE.lock().unwrap().get_or_insert_with(HashMap::new).insert(key, (results.clone(), Instant::now() + Duration::from_secs(300)));
    json::ok(None, &results)
}

pub async fn channel(Query(q): Query<HashMap<String, String>>) -> Response {
    let raw = q.get("url").map(|s| s.trim().to_string()).unwrap_or_default();
    if raw.is_empty() { return error::http_error(StatusCode::BAD_REQUEST, "missing url"); }
    let sq = q.get("q").map(|s| s.trim().to_string()).unwrap_or_default();
    let base = raw.trim_end_matches('/');
    let base = base.strip_suffix("/videos").unwrap_or(base);
    let base = base.strip_suffix("/search").unwrap_or(base);
    let args: Vec<String> = if !sq.is_empty() {
        vec!["--flat-playlist".into(), "--dump-single-json".into(), "--playlist-end".into(), "20".into(), format!("{base}/search?query={}", sq.replace(' ', "+"))]
    } else {
        // fmt.Sscanf("%d"): leading integer, negatives clamp to 0
        let s = q.get("offset").map(String::as_str).unwrap_or("");
        let digits: String = s.chars().enumerate().take_while(|(i, c)| c.is_ascii_digit() || (*i == 0 && (*c == '-' || *c == '+'))).map(|(_, c)| c).collect();
        let offset = digits.parse::<i64>().unwrap_or(0).max(0);
        vec!["--flat-playlist".into(), "--dump-single-json".into(), "--playlist-start".into(), (offset + 1).to_string(), "--playlist-end".into(), (offset + 20).to_string(), format!("{base}/videos")]
    };
    let out = match ytdlp(&args).await {
        Ok(o) => o,
        Err(e) => { tracing::warn!("yt-dlp channel: {e}"); return error::http_error(StatusCode::INTERNAL_SERVER_ERROR, "channel fetch failed"); }
    };
    let Some(pl) = parse_playlist(&out) else { return error::http_error(StatusCode::INTERNAL_SERVER_ERROR, "parse failed") };
    let fallback_uploader = raw.trim_end_matches('/').rsplit('/').next().unwrap_or("").trim_start_matches('@').to_string();
    let results: Vec<Result_> = pl.entries.unwrap_or_default().into_iter().map(|e| {
        let channel_url = if e.channel_url.is_empty() && !e.uploader_id.is_empty() { format!("https://www.youtube.com/@{}", e.uploader_id) } else { e.channel_url };
        let thumbnail = if e.thumbnail.is_empty() && !e.id.is_empty() { format!("https://i.ytimg.com/vi/{}/mqdefault.jpg", e.id) } else { e.thumbnail };
        let uploader = if e.uploader.is_empty() { fallback_uploader.clone() } else { e.uploader };
        Result_ { id: e.id, title: e.title, duration: e.duration.map_or(0, |d| d as i64), thumbnail, uploader, channel_url }
    }).collect();
    json::ok(None, &results)
}

async fn fetch_stream_url(id: &str) -> Result<String, String> {
    let out = ytdlp(&["-g".into(), "-f".into(), "bestaudio".into(), format!("https://www.youtube.com/watch?v={id}")]).await?;
    let url = String::from_utf8_lossy(&out).trim().to_string();
    if url.is_empty() { return Err("empty stream URL".into()); }
    STREAM_CACHE.lock().unwrap().get_or_insert_with(HashMap::new).insert(id.into(), (url.clone(), Instant::now() + Duration::from_secs(4 * 3600)));
    Ok(url)
}

async fn proxy(s: &AppState, req: &HeaderMap, url: &str) -> Result<Response, String> {
    let mut rb = s.http.get(url);
    for h in [header::RANGE, header::USER_AGENT] {
        if let Some(v) = req.get(&h).filter(|v| !v.is_empty()) { rb = rb.header(h, v); }
    }
    let up = rb.send().await.map_err(|e| e.to_string())?;
    if up.status().as_u16() >= 400 { return Err(format!("http status {}", up.status().as_u16())); }
    let status = StatusCode::from_u16(up.status().as_u16()).unwrap_or(StatusCode::OK);
    let mut hm = HeaderMap::new();
    hm.insert(header::CONTENT_TYPE, up.headers().get(header::CONTENT_TYPE).cloned().unwrap_or(HeaderValue::from_static("")));
    for h in [header::CONTENT_LENGTH, header::CONTENT_RANGE, header::ACCEPT_RANGES] {
        if let Some(v) = up.headers().get(&h).filter(|v| !v.is_empty()) { hm.insert(h, v.clone()); }
    }
    let mut res = (status, Body::from_stream(up.bytes_stream())).into_response();
    *res.headers_mut() = hm;
    Ok(res)
}

pub async fn stream(State(s): State<AppState>, req: HeaderMap, Path(id): Path<String>) -> Response {
    if !YT_ID.is_match(&id) { return error::http_error(StatusCode::BAD_REQUEST, "invalid video id"); }
    let cached = {
        let mut g = STREAM_CACHE.lock().unwrap();
        let m = g.get_or_insert_with(HashMap::new);
        match m.get(&id) { Some((u, exp)) if Instant::now() < *exp => Some(u.clone()), Some(_) => { m.remove(&id); None } None => None }
    };
    let (url, from_cache) = match cached {
        Some(u) => (u, true),
        None => match fetch_stream_url(&id).await {
            Ok(u) => (u, false),
            Err(e) => { tracing::warn!("[yt-dlp] stream {id}: {e}"); return error::http_error(StatusCode::INTERNAL_SERVER_ERROR, "stream unavailable"); }
        },
    };
    match proxy(&s, &req, &url).await {
        Ok(r) => r,
        Err(e) if from_cache => {
            tracing::info!("[proxy] cached stream URL expired or failed for {id} ({e}), retrying with fresh URL...");
            STREAM_CACHE.lock().unwrap().get_or_insert_with(HashMap::new).remove(&id);
            match fetch_stream_url(&id).await {
                Err(e) => { tracing::warn!("[yt-dlp] stream retry {id}: {e}"); error::http_error(StatusCode::INTERNAL_SERVER_ERROR, "stream unavailable") }
                Ok(u) => proxy(&s, &req, &u).await.unwrap_or_else(|e| { tracing::warn!("[proxy] stream retry {id} failed: {e}"); StatusCode::OK.into_response() }),
            }
        }
        Err(e) => { tracing::warn!("[proxy] stream {id} failed: {e}"); error::http_error(StatusCode::INTERNAL_SERVER_ERROR, "stream unavailable") }
    }
}

pub async fn update_tools() -> Response {
    let out = tokio::process::Command::new("yt-dlp").arg("-U").output().await;
    match out {
        Ok(o) if o.status.success() => {
            let mut text = String::from_utf8_lossy(&o.stdout).into_owned();
            text.push_str(&String::from_utf8_lossy(&o.stderr));
            #[derive(Serialize)]
            struct Out { output: String, status: &'static str } // map → sorted keys
            json::ok(None, &Out { output: text.trim().to_string(), status: "ok" })
        }
        other => {
            tracing::warn!("yt-dlp update: {other:?}");
            error::http_error(StatusCode::INTERNAL_SERVER_ERROR, "update failed")
        }
    }
}
