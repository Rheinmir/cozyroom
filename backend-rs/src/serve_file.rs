//! Port of Go's http.ServeFile / http.ServeContent as this app uses them:
//! Last-Modified + If-Modified-Since/If-Range (second precision), single byte-range
//! requests (206), 416 for unsatisfiable ranges, Content-Type from the extension or
//! sniffing, Accept-Ranges, and a body streamed from disk (never buffered whole).
use crate::{error, mime_go};
use axum::body::Body;
use axum::http::{HeaderMap, HeaderValue, Method, StatusCode, header};
use axum::response::{IntoResponse, Response};
use std::path::Path;
use std::time::{SystemTime, UNIX_EPOCH};
use tokio::io::{AsyncReadExt, AsyncSeekExt};
use tokio_util::io::ReaderStream;

/// Headers the handler set before calling ServeFile (Cache-Control, X-Quality, a preset
/// Content-Type...). Like Go, they stay on success; on ServeContent's own error replies
/// Go drops Cache-Control/Last-Modified/ETag/Content-Encoding.
pub type Preset = HeaderMap;

fn serve_error(mut preset: Preset, status: StatusCode, msg: &str) -> Response {
    for h in [header::CACHE_CONTROL, header::LAST_MODIFIED, header::ETAG, header::CONTENT_ENCODING, header::CONTENT_TYPE] {
        preset.remove(h);
    }
    let mut res = error::http_error(status, msg);
    for (k, v) in preset.iter() {
        res.headers_mut().insert(k, v.clone());
    }
    res
}

/// http.ServeFile(w, r, path)
pub async fn serve_file(method: &Method, req: &HeaderMap, path: &Path, preset: Preset) -> Response {
    let file = match tokio::fs::File::open(path).await {
        Ok(f) => f,
        Err(e) => return open_error(e, preset),
    };
    let meta = match file.metadata().await {
        Ok(m) => m,
        Err(e) => return open_error(e, preset),
    };
    let name = path.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
    serve_content(method, req, &name, meta.modified().ok(), meta.len(), file, preset).await
}

fn open_error(e: std::io::Error, preset: Preset) -> Response {
    match e.kind() {
        std::io::ErrorKind::NotFound => serve_error(preset, StatusCode::NOT_FOUND, "404 page not found"),
        std::io::ErrorKind::PermissionDenied => serve_error(preset, StatusCode::FORBIDDEN, "403 Forbidden"),
        _ => serve_error(preset, StatusCode::INTERNAL_SERVER_ERROR, "500 Internal Server Error"),
    }
}

fn secs(t: SystemTime) -> Option<u64> {
    t.duration_since(UNIX_EPOCH).ok().map(|d| d.as_secs()).filter(|s| *s > 0)
}

struct Range {
    start: u64,
    len: u64,
}

enum RangeErr {
    Invalid,
    NoOverlap,
}

/// Go's parseRange for the "bytes=" unit.
fn parse_range(s: &str, size: u64) -> Result<Vec<Range>, RangeErr> {
    let Some(spec) = s.strip_prefix("bytes=") else { return Err(RangeErr::Invalid) };
    let mut out = Vec::new();
    let mut no_overlap = false;
    for ra in spec.split(',') {
        let ra = ra.trim_matches(|c| c == ' ' || c == '\t');
        if ra.is_empty() {
            continue;
        }
        let Some((start, end)) = ra.split_once('-') else { return Err(RangeErr::Invalid) };
        let (start, end) = (start.trim_matches(|c| c == ' ' || c == '\t'), end.trim_matches(|c| c == ' ' || c == '\t'));
        if start.is_empty() {
            // suffix range: last N bytes
            if end.is_empty() || end.starts_with('-') {
                return Err(RangeErr::Invalid);
            }
            let mut n: u64 = end.parse().map_err(|_| RangeErr::Invalid)?;
            if n == 0 {
                no_overlap = true;
                continue;
            }
            if n > size {
                n = size;
            }
            out.push(Range { start: size - n, len: n });
        } else {
            let i: u64 = start.parse().map_err(|_| RangeErr::Invalid)?;
            if i >= size {
                no_overlap = true;
                continue;
            }
            let len = if end.is_empty() {
                size - i
            } else {
                let mut j: u64 = end.parse().map_err(|_| RangeErr::Invalid)?;
                if i > j {
                    return Err(RangeErr::Invalid);
                }
                if j >= size {
                    j = size - 1;
                }
                j - i + 1
            };
            out.push(Range { start: i, len });
        }
    }
    if no_overlap && out.is_empty() {
        return Err(RangeErr::NoOverlap);
    }
    Ok(out)
}

/// http.ServeContent(w, r, name, modtime, content). `modtime: None` = Go's zero time.
pub async fn serve_content(
    method: &Method,
    req: &HeaderMap,
    name: &str,
    modtime: Option<SystemTime>,
    size: u64,
    mut file: tokio::fs::File,
    mut preset: Preset,
) -> Response {
    let mod_secs = modtime.and_then(secs);
    if let Some(m) = mod_secs {
        let lm = httpdate::fmt_http_date(UNIX_EPOCH + std::time::Duration::from_secs(m));
        preset.insert(header::LAST_MODIFIED, HeaderValue::from_str(&lm).unwrap());
    }
    let hstr = |n: header::HeaderName| req.get(n).and_then(|v| v.to_str().ok()).map(str::to_string);
    let is_get_head = method == Method::GET || method == Method::HEAD;

    // checkIfModifiedSince (only when there is no If-None-Match)
    if is_get_head && req.get(header::IF_NONE_MATCH).is_none() {
        if let (Some(ims), Some(m)) = (hstr(header::IF_MODIFIED_SINCE), mod_secs) {
            if let Ok(t) = httpdate::parse_http_date(&ims) {
                if m <= secs(t).unwrap_or(0) {
                    for h in [header::CONTENT_TYPE, header::CONTENT_LENGTH, header::CONTENT_ENCODING] {
                        preset.remove(h);
                    }
                    let mut res = StatusCode::NOT_MODIFIED.into_response();
                    *res.headers_mut() = preset;
                    return res;
                }
            }
        }
    }

    let mut range_hdr = hstr(header::RANGE);
    // checkIfRange: a date that does not match the modtime disables the Range request.
    if range_hdr.is_some() {
        if let Some(ir) = hstr(header::IF_RANGE) {
            let matches = match (httpdate::parse_http_date(&ir), mod_secs) {
                (Ok(t), Some(m)) => secs(t) == Some(m),
                _ => false,
            };
            if !matches {
                range_hdr = None;
            }
        }
    }

    if !preset.contains_key(header::CONTENT_TYPE) {
        let ct = match mime_go::by_extension(name) {
            Some(ct) => ct,
            None => {
                let mut buf = vec![0u8; 512];
                let n = file.read(&mut buf).await.unwrap_or(0);
                let _ = file.seek(std::io::SeekFrom::Start(0)).await;
                mime_go::sniff(&buf[..n])
            }
        };
        preset.insert(header::CONTENT_TYPE, HeaderValue::from_static(ct));
    }

    let mut status = StatusCode::OK;
    let (mut start, mut len) = (0u64, size);
    if let Some(r) = range_hdr.as_deref().filter(|_| size > 0 || true) {
        match parse_range(r, size) {
            Err(e) => {
                if matches!(e, RangeErr::NoOverlap) && size > 0 {
                    preset.insert(header::CONTENT_RANGE, HeaderValue::from_str(&format!("bytes */{size}")).unwrap());
                }
                if !(matches!(e, RangeErr::NoOverlap) && size == 0) {
                    let msg = if matches!(e, RangeErr::NoOverlap) { "invalid range: failed to overlap" } else { "invalid range" };
                    return serve_error(preset, StatusCode::RANGE_NOT_SATISFIABLE, msg);
                }
            }
            Ok(ranges) if ranges.iter().map(|r| r.len).sum::<u64>() > size => {} // ignore, serve whole file
            Ok(ranges) if ranges.len() == 1 => {
                start = ranges[0].start;
                len = ranges[0].len;
                status = StatusCode::PARTIAL_CONTENT;
                preset.insert(
                    header::CONTENT_RANGE,
                    HeaderValue::from_str(&format!("bytes {}-{}/{}", start, start + len - 1, size)).unwrap(),
                );
            }
            // Multi-range (multipart/byteranges): not used by any client of this app;
            // serve the whole file instead (documented deviation from Go).
            Ok(_) => {}
        }
    }

    preset.insert(header::ACCEPT_RANGES, HeaderValue::from_static("bytes"));
    preset.insert(header::CONTENT_LENGTH, HeaderValue::from(len));
    let body = if method == Method::HEAD {
        Body::empty()
    } else {
        if start > 0 && file.seek(std::io::SeekFrom::Start(start)).await.is_err() {
            return serve_error(preset, StatusCode::RANGE_NOT_SATISFIABLE, "seek failed");
        }
        Body::from_stream(ReaderStream::with_capacity(file.take(len), 64 * 1024))
    };
    let mut res = (status, body).into_response();
    *res.headers_mut() = preset;
    res
}
