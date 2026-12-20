//! Last.fm: mobile-session login, status, now-playing, scrobble and the play-count
//! backfill. Port of internal/api/lastfm.go. NOTE (kept for parity, see SPEC): none of
//! these endpoints require the owner password in the Go backend.
use crate::{AppState, error, json};
use axum::body::Bytes;
use axum::extract::State;
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use md5::{Digest, Md5};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::sync::Mutex;

const API: &str = "https://ws.audioscrobbler.com/2.0/";

fn md5_hex(s: &str) -> String {
    Md5::digest(s.as_bytes()).iter().map(|b| format!("{b:02x}")).collect()
}

/// api_sig: md5 of the params sorted by key (k1v1k2v2...) + secret.
fn sign(params: &BTreeMap<String, String>, secret: &str) -> String {
    let mut s = String::new();
    for (k, v) in params { s.push_str(k); s.push_str(v); }
    s.push_str(secret);
    md5_hex(&s)
}

fn form(mut params: BTreeMap<String, String>) -> BTreeMap<String, String> {
    params.insert("format".into(), "json".into());
    params
}

fn decode_first<T: for<'de> Deserialize<'de>>(body: &[u8]) -> Option<T> {
    serde_json::Deserializer::from_slice(body).into_iter::<T>().next()?.ok()
}

pub async fn setting(s: &AppState, key: &str) -> String {
    sqlx::query_scalar::<_, String>("SELECT value FROM settings WHERE key = $1").bind(key).fetch_optional(&s.db).await.ok().flatten().unwrap_or_default()
}

pub async fn set_setting(s: &AppState, key: &str, value: &str) {
    let _ = sqlx::query("INSERT INTO settings (key, value) VALUES ($1, $2) ON CONFLICT(key) DO UPDATE SET value = EXCLUDED.value")
        .bind(key).bind(value).execute(&s.db).await;
}

pub async fn login(State(s): State<AppState>, body: Bytes) -> Response {
    if s.cfg.lastfm_key.is_empty() { return error::http_error(StatusCode::SERVICE_UNAVAILABLE, "Last.fm not configured"); }
    #[derive(Deserialize, Default)]
    #[serde(default)]
    struct B { username: String, password: String }
    let b = match decode_first::<B>(&body) { Some(b) if !b.username.is_empty() && !b.password.is_empty() => b, _ => return error::http_error(StatusCode::BAD_REQUEST, "username and password required") };
    let auth_token = md5_hex(&format!("{}{}", b.username.to_lowercase(), md5_hex(&b.password)));
    let mut p = BTreeMap::from([
        ("method".to_string(), "auth.getMobileSession".to_string()), ("api_key".into(), s.cfg.lastfm_key.clone()),
        ("username".into(), b.username.clone()), ("authToken".into(), auth_token),
    ]);
    let sig = sign(&p, &s.cfg.lastfm_secret);
    p.insert("api_sig".into(), sig);
    let resp = match s.http.post(API).form(&form(p)).send().await {
        Ok(r) => r,
        Err(e) => return error::http_error(StatusCode::BAD_GATEWAY, &e.to_string()),
    };
    #[derive(Deserialize, Default)]
    #[serde(default)]
    struct Sess { name: String, key: String }
    #[derive(Deserialize, Default)]
    #[serde(default)]
    struct R { session: Sess, error: i64, message: String }
    let r: R = decode_first(&resp.bytes().await.unwrap_or_default()).unwrap_or_default();
    if r.error != 0 || r.session.key.is_empty() { return error::http_error(StatusCode::UNAUTHORIZED, &r.message); }
    set_setting(&s, "lastfm_session_key", &r.session.key).await;
    set_setting(&s, "lastfm_username", &r.session.name).await;
    #[derive(Serialize)]
    struct Out { username: String }
    json::ok(None, &Out { username: r.session.name })
}

pub async fn disconnect(State(s): State<AppState>) -> Response {
    let _ = sqlx::query("DELETE FROM settings WHERE key IN ($1,$2)").bind("lastfm_session_key").bind("lastfm_username").execute(&s.db).await;
    StatusCode::NO_CONTENT.into_response()
}

pub async fn status(State(s): State<AppState>) -> Response {
    let username = setting(&s, "lastfm_username").await;
    #[derive(Serialize)]
    struct Out { configured: bool, connected: bool, username: String } // map → sorted keys
    json::ok(None, &Out { configured: !s.cfg.lastfm_key.is_empty(), connected: !username.is_empty(), username })
}

#[derive(Deserialize, Default)]
#[serde(default)]
struct TrackBody { artist: String, track: String, album: String, timestamp: i64 }

async fn post_signed(s: &AppState, mut p: BTreeMap<String, String>) -> Result<(), String> {
    let sig = sign(&p, &s.cfg.lastfm_secret);
    p.insert("api_sig".into(), sig);
    s.http.post(API).form(&form(p)).send().await.map(|_| ()).map_err(|e| e.to_string())
}

pub async fn now_playing(State(s): State<AppState>, body: Bytes) -> Response {
    let b = match decode_first::<TrackBody>(&body) { Some(b) if !b.track.is_empty() => b, _ => return error::http_error(StatusCode::BAD_REQUEST, "bad request") };
    let sk = setting(&s, "lastfm_session_key").await;
    if sk.is_empty() { return error::http_error(StatusCode::UNAUTHORIZED, "not connected to Last.fm"); }
    let p = BTreeMap::from([
        ("method".to_string(), "track.updateNowPlaying".to_string()), ("api_key".into(), s.cfg.lastfm_key.clone()), ("sk".into(), sk),
        ("artist".into(), b.artist), ("track".into(), b.track), ("album".into(), b.album),
    ]);
    match post_signed(&s, p).await { Ok(()) => StatusCode::NO_CONTENT.into_response(), Err(e) => error::http_error(StatusCode::BAD_GATEWAY, &e) }
}

pub async fn scrobble(State(s): State<AppState>, body: Bytes) -> Response {
    let b = match decode_first::<TrackBody>(&body) { Some(b) if !b.track.is_empty() => b, _ => return error::http_error(StatusCode::BAD_REQUEST, "bad request") };
    let sk = setting(&s, "lastfm_session_key").await;
    if sk.is_empty() { return error::http_error(StatusCode::UNAUTHORIZED, "not connected to Last.fm"); }
    let ts = if b.timestamp == 0 { std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_secs() as i64 } else { b.timestamp };
    let p = BTreeMap::from([
        ("method".to_string(), "track.scrobble".to_string()), ("api_key".into(), s.cfg.lastfm_key.clone()), ("sk".into(), sk),
        ("artist[0]".into(), b.artist), ("track[0]".into(), b.track), ("album[0]".into(), b.album), ("timestamp[0]".into(), ts.to_string()),
    ]);
    match post_signed(&s, p).await { Ok(()) => StatusCode::NO_CONTENT.into_response(), Err(e) => error::http_error(StatusCode::BAD_GATEWAY, &e) }
}

#[derive(Serialize, Clone, Default)]
struct Backfill { running: bool, done: i64, total: i64, error: String }

static BACKFILL: Mutex<Option<Backfill>> = Mutex::new(None);

fn bf<R>(f: impl FnOnce(&mut Backfill) -> R) -> R {
    let mut g = BACKFILL.lock().unwrap();
    f(g.get_or_insert_with(Backfill::default))
}

pub async fn backfill_status() -> Response {
    json::ok(None, &bf(|b| b.clone()))
}

pub async fn backfill_start(State(s): State<AppState>) -> Response {
    let username = setting(&s, "lastfm_username").await;
    if username.is_empty() { return error::http_error(StatusCode::SERVICE_UNAVAILABLE, "not connected to Last.fm"); }
    if bf(|b| if b.running { true } else { *b = Backfill { running: true, ..Default::default() }; false }) {
        return error::http_error(StatusCode::CONFLICT, "backfill already running");
    }
    let tracks: Result<Vec<(String, String, String)>, _> = sqlx::query_as(
        "SELECT t.id, t.title, ar.name FROM tracks t JOIN albums al ON al.id = t.album_id JOIN artists ar ON ar.id = al.artist_id ORDER BY t.track_num, t.title",
    ).fetch_all(&s.db).await;
    let tracks = match tracks {
        Ok(t) => t,
        Err(e) => { bf(|b| { b.running = false; b.error = e.to_string(); }); return error::http_error(StatusCode::INTERNAL_SERVER_ERROR, &e.to_string()); }
    };
    bf(|b| b.total = tracks.len() as i64);
    tokio::spawn(async move {
        for (id, title, artist) in tracks {
            match play_count(&s, &artist, &title, &username).await {
                Err(e) => tracing::warn!("lastfm backfill {artist} - {title}: {e}"),
                Ok(n) if n > 0 => {
                    if let Err(e) = sqlx::query("UPDATE tracks SET lastfm_backfill_count = GREATEST(lastfm_backfill_count, $1) WHERE id = $2").bind(n).bind(&id).execute(&s.db).await {
                        tracing::warn!("lastfm backfill update {id}: {e}");
                    }
                }
                _ => {}
            }
            bf(|b| b.done += 1);
            tokio::time::sleep(std::time::Duration::from_millis(250)).await; // stay under Last.fm's rate limit
        }
        bf(|b| b.running = false);
    });
    StatusCode::ACCEPTED.into_response()
}

async fn play_count(s: &AppState, artist: &str, track: &str, username: &str) -> Result<i32, String> {
    let q = [("api_key", s.cfg.lastfm_key.as_str()), ("artist", artist), ("format", "json"), ("method", "track.getInfo"), ("track", track), ("username", username)];
    let r = s.http.get(API).query(&q).send().await.map_err(|e| e.to_string())?;
    let v: serde_json::Value = decode_first(&r.bytes().await.map_err(|e| e.to_string())?).ok_or("decode")?;
    if v.get("error").and_then(|e| e.as_i64()).unwrap_or(0) != 0 { return Ok(0); }
    Ok(v.pointer("/track/userplaycount").and_then(|x| x.as_str()).and_then(|x| x.parse().ok()).unwrap_or(0))
}
