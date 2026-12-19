use super::hls::{VALID_FILE, wait_segment};
use crate::{AppState, error, json, serve_file::{serve_content, serve_file}};
use axum::extract::{Path, State};
use axum::http::{HeaderMap, HeaderValue, Method, StatusCode, header};
use axum::response::{IntoResponse, Response};
use serde::Serialize;

pub const TRICKPLAY_COLS: i64 = 10;
pub const TRICKPLAY_FRAME_W: i64 = 160;
pub const TRICKPLAY_FRAME_H: i64 = 90;
pub const TRICKPLAY_INTERVAL_S: i64 = 10;

#[derive(sqlx::FromRow)]
struct Row {
    id: String,
    title: String,
    duration_s: i32,
    size_bytes: i32,
    file_path: String,
    created_at: i32,
    trickplay_ready: i32,
    poster_path: String,
}

#[derive(Serialize)]
struct Video {
    id: String,
    title: String,
    duration_s: i64,
    size_bytes: i64,
    created_at: i64,
    trickplay_ready: bool,
    #[serde(skip_serializing_if = "String::is_empty")]
    poster_url: String,
    #[serde(skip_serializing_if = "String::is_empty")]
    group_name: String,
}

const COLS: &str = "SELECT id, title, duration_s, size_bytes, file_path, created_at, trickplay_ready, COALESCE(poster_path,'') AS poster_path FROM videos";

async fn get_video(s: &AppState, id: &str) -> Option<Row> {
    sqlx::query_as::<_, Row>(&format!("{COLS} WHERE id=$1")).bind(id).fetch_optional(&s.db).await.ok().flatten()
}

pub async fn list_videos(State(s): State<AppState>) -> Response {
    let rows: Vec<Row> = match sqlx::query_as(&format!("{COLS} ORDER BY title ASC")).fetch_all(&s.db).await {
        Ok(r) => r,
        Err(e) => return error::http_error(StatusCode::INTERNAL_SERVER_ERROR, &e.to_string()),
    };
    let out: Vec<Video> = rows
        .into_iter()
        .map(|r| {
            let group_name = std::path::Path::new(&r.file_path).parent()
                .and_then(|p| p.file_name()).map(|n| n.to_string_lossy().into_owned())
                .unwrap_or_else(|| ".".into());
            Video { id: r.id, title: r.title, duration_s: r.duration_s as i64, size_bytes: r.size_bytes as i64, created_at: r.created_at as i64,
                    trickplay_ready: r.trickplay_ready != 0, poster_url: r.poster_path, group_name }
        })
        .collect();
    json::ok(None, &out)
}

pub async fn stream_video(State(s): State<AppState>, method: Method, req: HeaderMap, Path(id): Path<String>) -> Response {
    let Some(v) = get_video(&s, &id).await else { return error::not_found() };
    let file = match tokio::fs::File::open(&v.file_path).await {
        Ok(f) => f,
        Err(_) => return error::http_error(StatusCode::NOT_FOUND, "File not found"),
    };
    let size = file.metadata().await.map(|m| m.len()).unwrap_or(0);
    // Go passes a zero modtime: no Last-Modified, no If-Modified-Since handling.
    serve_content(&method, &req, &v.title, None, size, file, HeaderMap::new()).await
}

fn can_direct_play(ua: &str, path: &str) -> bool {
    let ext = std::path::Path::new(path).extension().map(|e| e.to_string_lossy().to_ascii_lowercase()).unwrap_or_default();
    match ext.as_str() {
        "mp4" | "m4v" => true,
        "mkv" | "webm" => { let ua = ua.to_ascii_lowercase(); ua.contains("chrome") || ua.contains("firefox") }
        _ => false,
    }
}

/// Go's http.Redirect(w, r, url, 302) for a GET.
fn redirect(url: &str) -> Response {
    let esc = url.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;").replace('"', "&#34;").replace('\'', "&#39;");
    let mut res = (StatusCode::FOUND, format!("<a href=\"{esc}\">Found</a>.\n\n")).into_response();
    let h = res.headers_mut();
    h.insert(header::LOCATION, HeaderValue::from_str(url).unwrap());
    h.insert(header::CONTENT_TYPE, HeaderValue::from_static("text/html; charset=utf-8"));
    res
}

pub async fn smart_stream(State(s): State<AppState>, req: HeaderMap, Path(id): Path<String>) -> Response {
    let Some(v) = get_video(&s, &id).await else { return error::not_found() };
    let ua = req.get(header::USER_AGENT).and_then(|v| v.to_str().ok()).unwrap_or("");
    if can_direct_play(ua, &v.file_path) {
        return redirect(&format!("/stream-video/{id}"));
    }
    redirect(&format!("/hls/{id}/index.m3u8"))
}

pub async fn video_poster(State(s): State<AppState>, method: Method, req: HeaderMap, Path(id): Path<String>) -> Response {
    let poster = s.cfg.video_poster_dir.join(format!("{id}.jpg"));
    if tokio::fs::metadata(&poster).await.is_err() {
        if let Some(v) = get_video(&s, &id).await {
            let _ = tokio::fs::create_dir_all(&s.cfg.video_poster_dir).await;
            let _ = tokio::process::Command::new("ffmpeg")
                .args(["-y", "-ss", "00:00:10", "-i", &v.file_path, "-vframes", "1", "-q:v", "2", "-vf", "scale=800:-1"])
                .arg(&poster).kill_on_drop(true).status().await;
        }
    }
    serve_file(&method, &req, &poster, HeaderMap::new()).await
}

#[derive(Serialize)]
struct TrickplayMeta {
    ready: bool,
    interval_s: i64,
    cols: i64,
    frame_width: i64,
    frame_height: i64,
    count: i64,
    #[serde(skip_serializing_if = "String::is_empty")]
    sprite_url: String,
}

pub async fn trickplay_meta(State(s): State<AppState>, Path(id): Path<String>) -> Response {
    let Some(v) = get_video(&s, &id).await else { return error::not_found() };
    let sprite = s.cfg.trickplay_dir.join(format!("{id}.png"));
    let base = TrickplayMeta { ready: false, interval_s: TRICKPLAY_INTERVAL_S, cols: TRICKPLAY_COLS, frame_width: TRICKPLAY_FRAME_W, frame_height: TRICKPLAY_FRAME_H, count: 0, sprite_url: String::new() };
    if v.trickplay_ready == 0 {
        if tokio::fs::metadata(&sprite).await.is_err() {
            let (s2, fp, id2) = (s.clone(), v.file_path.clone(), id.clone());
            tokio::spawn(async move {
                let vf = format!("fps=1/{TRICKPLAY_INTERVAL_S},scale={TRICKPLAY_FRAME_W}:{TRICKPLAY_FRAME_H},tile={TRICKPLAY_COLS}x999");
                let st = tokio::process::Command::new("ffmpeg")
                    .args(["-hide_banner", "-loglevel", "error", "-i", &fp, "-vf", &vf, "-vframes", "1", "-y"]).arg(&sprite)
                    .status().await;
                if !matches!(st, Ok(ref s) if s.success()) {
                    tracing::warn!("trickplay: generate {id2}: {st:?}");
                    return;
                }
                if let Err(e) = sqlx::query("UPDATE videos SET trickplay_ready=1 WHERE id=$1").bind(&id2).execute(&s2.db).await {
                    tracing::warn!("trickplay: set ready {id2}: {e}");
                }
            });
        }
        return json::ok(None, &base);
    }
    let count = if v.duration_s > 0 { (v.duration_s as i64 + TRICKPLAY_INTERVAL_S - 1) / TRICKPLAY_INTERVAL_S } else { 0 };
    json::ok(None, &TrickplayMeta { ready: true, count, sprite_url: format!("/api/trickplay/{id}/sprite"), ..base })
}

pub async fn trickplay_sprite(State(s): State<AppState>, method: Method, req: HeaderMap, Path(id): Path<String>) -> Response {
    let sprite = s.cfg.trickplay_dir.join(format!("{id}.png"));
    if tokio::fs::metadata(&sprite).await.is_err() {
        return error::not_found();
    }
    let mut h = HeaderMap::new();
    h.insert(header::CONTENT_TYPE, HeaderValue::from_static("image/png"));
    h.insert(header::CACHE_CONTROL, HeaderValue::from_static("public, max-age=86400"));
    serve_file(&method, &req, &sprite, h).await
}

pub async fn serve_hls(State(s): State<AppState>, method: Method, req: HeaderMap, Path((id, file)): Path<(String, String)>) -> Response {
    if !VALID_FILE.is_match(&file) {
        return error::not_found();
    }
    let Some(v) = get_video(&s, &id).await else { return error::not_found() };
    let dir = s.hls.dir(&id);
    if file == "index.m3u8" {
        if s.hls.ensure_ready(&id, &v.file_path).await.is_err() {
            return error::http_error(StatusCode::SERVICE_UNAVAILABLE, "transcoding unavailable");
        }
        return match tokio::fs::read(dir.join("index.m3u8")).await {
            Ok(data) => {
                let mut res = data.into_response();
                let h = res.headers_mut();
                h.insert(header::CONTENT_TYPE, HeaderValue::from_static("application/vnd.apple.mpegurl"));
                h.insert(header::CACHE_CONTROL, HeaderValue::from_static("no-cache, no-store, must-revalidate"));
                res
            }
            Err(_) => error::http_error(StatusCode::SERVICE_UNAVAILABLE, "playlist not ready"),
        };
    }
    let seg = dir.join(&file);
    wait_segment(&seg).await;
    let mut h = HeaderMap::new();
    h.insert(header::CONTENT_TYPE, HeaderValue::from_static("video/mp2t"));
    serve_file(&method, &req, &seg, h).await
}
