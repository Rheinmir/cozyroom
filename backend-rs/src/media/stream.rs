use super::transcode::{self, cache_path, encode_and_cache};
use crate::{AppState, error, serve_file::serve_file};
use axum::extract::{Path, Query, State};
use axum::http::{HeaderMap, HeaderValue, Method, StatusCode, header};
use axum::response::{IntoResponse, Response};
use std::collections::HashMap;

fn hv(s: &'static str) -> HeaderValue { HeaderValue::from_static(s) }

/// /stream/{id}: original file with Range support, or ?q=320 (MP3 320k) /
/// ?q=lossless-clean (FLAC without metadata) through ffmpeg, cached on disk.
pub async fn stream(
    State(s): State<AppState>, method: Method, req: HeaderMap, Path(id): Path<String>, Query(q): Query<HashMap<String, String>>,
) -> Response {
    let fp: Option<String> = match sqlx::query_scalar("SELECT file_path FROM tracks WHERE id = $1").bind(&id).fetch_optional(&s.db).await {
        Ok(v) => v,
        Err(e) => return error::http_error(StatusCode::INTERNAL_SERVER_ERROR, &e.to_string()),
    };
    let Some(file_path) = fp.filter(|f| !f.is_empty()) else { return error::not_found() };
    let quality = q.get("q").map(String::as_str).unwrap_or("");

    let variant: Option<(&'static str, &'static str, &'static str, &'static str, Vec<String>)> = match quality {
        "320" => Some(("320", "mp3", "audio/mpeg", "320kbps-mp3", transcode::mp3_320_args(&file_path))),
        "lossless-clean" if transcode::is_lossless(&file_path) => {
            Some(("lossless-clean", "flac", "audio/flac", "lossless-clean", transcode::clean_flac_args(&file_path)))
        }
        _ => None,
    };
    if let Some((qual, ext, ctype, label, args)) = variant {
        let cached = cache_path(&s.cfg.transcode_cache_dir, &id, qual, ext);
        if tokio::fs::metadata(&cached).await.is_ok() {
            let mut h = HeaderMap::new();
            h.insert("x-quality", hv(label));
            h.insert("x-cache", hv("hit"));
            return serve_file(&method, &req, &cached, h).await;
        }
        let mut res = encode_and_cache(s.clone(), id, qual, ext, args).into_response();
        let h = res.headers_mut();
        h.insert(header::CONTENT_TYPE, hv(ctype));
        h.insert(header::CACHE_CONTROL, hv("no-cache"));
        h.insert("x-accel-buffering", hv("no"));
        h.insert("x-quality", hv(label));
        h.insert("x-cache", hv("miss"));
        return res;
    }
    let mut h = HeaderMap::new();
    h.insert("x-quality", hv("lossless"));
    h.insert(header::CACHE_CONTROL, hv("public, max-age=3600"));
    serve_file(&method, &req, std::path::Path::new(&file_path), h).await
}
