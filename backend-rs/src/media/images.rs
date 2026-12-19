use super::HEX_ID;
use crate::{AppState, error, serve_file::{Preset, serve_file}};
use axum::extract::{Path, Query, State};
use axum::http::{HeaderMap, HeaderValue, Method, StatusCode, header};
use axum::response::{IntoResponse, Response};
use std::collections::HashMap;
use std::path::{Path as FsPath, PathBuf};

const WEEK: &str = "public, max-age=604800";
const RESIZE_WIDTHS: [u32; 5] = [80, 200, 300, 400, 512];

fn week() -> Preset {
    let mut h = HeaderMap::new();
    h.insert(header::CACHE_CONTROL, HeaderValue::from_static(WEEK));
    h
}

/// serveResizedImage: `<dir>/<id>.jpg`, optionally downscaled to a whitelisted ?w=,
/// cached as `<dir>/resized/<id>_<w>.jpg` (bilinear, JPEG quality 75).
async fn serve_resized(s: &AppState, method: &Method, req: &HeaderMap, dir: &FsPath, id: &str, w: Option<&String>) -> Response {
    let file = dir.join(format!("{id}.jpg"));
    if tokio::fs::metadata(&file).await.is_err() {
        tracing::info!("serveResizedImage: cover not found: {id}");
        let mut res = error::not_found();
        res.headers_mut().insert(header::CACHE_CONTROL, HeaderValue::from_static(WEEK));
        return res;
    }
    let width = w.and_then(|w| w.parse::<u32>().ok()).filter(|w| RESIZE_WIDTHS.contains(w));
    let Some(width) = width else {
        return serve_file(method, req, &file, week()).await;
    };
    let resized = dir.join("resized").join(format!("{id}_{width}.jpg"));
    if tokio::fs::metadata(&resized).await.is_err() {
        let _g = s.locks.lock(&resized.to_string_lossy()).await;
        if tokio::fs::metadata(&resized).await.is_err() {
            let (src, dst) = (file.clone(), resized.clone());
            let _ = tokio::task::spawn_blocking(move || make_resized(&src, &dst, width)).await;
        }
    }
    if tokio::fs::metadata(&resized).await.is_ok() {
        return serve_file(method, req, &resized, week()).await;
    }
    serve_file(method, req, &file, week()).await
}

fn make_resized(src: &FsPath, dst: &FsPath, width: u32) -> Result<(), String> {
    let img = image::ImageReader::open(src)
        .map_err(|e| e.to_string())?
        .with_guessed_format()
        .map_err(|e| e.to_string())?
        .decode()
        .map_err(|e| e.to_string())?;
    if width >= img.width() {
        return Ok(()); // original is smaller — caller serves it as is
    }
    let new_h = img.height() * width / img.width();
    let out = image::imageops::resize(&img.to_rgb8(), width, new_h, image::imageops::FilterType::Triangle);
    if let Some(parent) = dst.parent() {
        std::fs::create_dir_all(parent).map_err(|e| {
            tracing::warn!("serveResizedImage mkdir {}: {e}", parent.display());
            e.to_string()
        })?;
    }
    let f = std::fs::File::create(dst).map_err(|e| {
        tracing::warn!("serveResizedImage create {}: {e}", dst.display());
        e.to_string()
    })?;
    let mut enc = image::codecs::jpeg::JpegEncoder::new_with_quality(std::io::BufWriter::new(f), 75);
    if let Err(e) = enc.encode_image(&out) {
        let _ = std::fs::remove_file(dst);
        tracing::warn!("serveResizedImage encode {}: {e}", dst.display());
        return Err(e.to_string());
    }
    Ok(())
}

pub async fn cover(
    State(s): State<AppState>, method: Method, req: HeaderMap, Path(id): Path<String>, Query(q): Query<HashMap<String, String>>,
) -> Response {
    if let Some(yt) = id.strip_prefix("yt:") {
        return yt_cover(&s, &method, &req, yt).await;
    }
    if !HEX_ID.is_match(&id) {
        return error::not_found();
    }
    serve_resized(&s, &method, &req, &s.cfg.covers_dir, &id, q.get("w")).await
}

pub async fn artist_image(
    State(s): State<AppState>, method: Method, req: HeaderMap, Path(id): Path<String>, Query(q): Query<HashMap<String, String>>,
) -> Response {
    if !HEX_ID.is_match(&id) {
        return error::not_found();
    }
    serve_resized(&s, &method, &req, &s.cfg.artist_img_dir, &id, q.get("w")).await
}

fn is_jpeg(b: &[u8]) -> bool {
    b.len() >= 2 && b[0] == 0xFF && b[1] == 0xD8
}

/// YouTube thumbnails, fetched once from i.ytimg.com and cached as covers/yt_<id>.jpg.
async fn yt_cover(s: &AppState, method: &Method, req: &HeaderMap, yt: &str) -> Response {
    if yt.len() != 11 {
        return error::not_found();
    }
    let cache: PathBuf = s.cfg.covers_dir.join(format!("yt_{yt}.jpg"));
    // Evict a cached file that is not a JPEG (left over from an old proxy bug).
    if let Ok(head) = tokio::fs::read(&cache).await.map(|b| b.into_iter().take(2).collect::<Vec<u8>>()) {
        if !is_jpeg(&head) {
            let _ = tokio::fs::remove_file(&cache).await;
        }
    }
    if tokio::fs::metadata(&cache).await.is_err() {
        let _g = s.locks.lock(&format!("yt:{yt}")).await;
        if tokio::fs::metadata(&cache).await.is_err() {
            for q in ["maxresdefault", "sddefault", "hqdefault", "mqdefault"] {
                let url = format!("https://i.ytimg.com/vi/{yt}/{q}.jpg");
                let got = s.http.get(&url).timeout(std::time::Duration::from_secs(8)).send().await;
                let data = match got {
                    Ok(r) if r.status() == reqwest::StatusCode::OK => r.bytes().await.ok(),
                    Ok(r) => { tracing::info!("[cover] yt thumbnail {yt} → {url}: status {}", r.status()); None }
                    Err(e) => { tracing::info!("[cover] yt thumbnail {yt} → {url}: {e}"); None }
                };
                let Some(data) = data else { continue };
                if !is_jpeg(&data) {
                    tracing::info!("[cover] yt thumbnail {yt} → {url}: invalid JPEG (len={})", data.len());
                    continue;
                }
                if tokio::fs::write(&cache, &data).await.is_err() {
                    let _ = tokio::fs::remove_file(&cache).await;
                }
                break;
            }
        }
    }
    if tokio::fs::metadata(&cache).await.is_err() {
        let mut res = error::http_error(StatusCode::SERVICE_UNAVAILABLE, "thumbnail unavailable");
        res.headers_mut().insert(header::CACHE_CONTROL, HeaderValue::from_static("no-store"));
        return res;
    }
    serve_file(method, req, &cache, week()).await
}

/// A track's own embedded picture, extracted once to covers/t_<id>.jpg; falls back to
/// the album cover given as ?album=.
pub async fn track_cover(
    State(s): State<AppState>, method: Method, req: HeaderMap, Path(id): Path<String>, Query(q): Query<HashMap<String, String>>,
) -> Response {
    if !HEX_ID.is_match(&id) {
        return error::not_found();
    }
    let name = format!("t_{id}");
    let cached = s.cfg.covers_dir.join(format!("{name}.jpg"));
    if tokio::fs::metadata(&cached).await.is_err() {
        let _g = s.locks.lock(&format!("track:{id}")).await;
        if tokio::fs::metadata(&cached).await.is_err() {
            let fp: Option<String> = sqlx::query_scalar("SELECT file_path FROM tracks WHERE id = $1")
                .bind(&id).fetch_optional(&s.db).await.ok().flatten();
            if let Some(fp) = fp.filter(|f| !f.is_empty()) {
                extract_track_cover(&fp, &cached).await;
            }
        }
    }
    if tokio::fs::metadata(&cached).await.is_ok() {
        return serve_resized(&s, &method, &req, &s.cfg.covers_dir, &name, q.get("w")).await;
    }
    if let Some(album) = q.get("album").filter(|a| HEX_ID.is_match(a)) {
        return serve_resized(&s, &method, &req, &s.cfg.covers_dir, album, q.get("w")).await;
    }
    error::not_found().into_response()
}

async fn extract_track_cover(fp: &str, cached: &FsPath) {
    let tmp = PathBuf::from(format!("{}.tmp", cached.display()));
    let src = fp.to_string();
    // Raw bytes of the first embedded picture (what Go's dhowden/tag returns).
    let pic = tokio::task::spawn_blocking(move || -> Option<Vec<u8>> {
        use lofty::file::TaggedFileExt;
        let f = lofty::read_from_path(&src).ok()?;
        let tag = f.primary_tag().or_else(|| f.first_tag())?;
        tag.pictures().first().map(|p| p.data().to_vec()).filter(|d| !d.is_empty())
    })
    .await
    .ok()
    .flatten();
    if let Some(data) = pic {
        if tokio::fs::write(&tmp, &data).await.is_ok() {
            let _ = tokio::fs::rename(&tmp, cached).await;
        }
        return;
    }
    // Fallback: ffmpeg reads attached pictures some tag parsers miss.
    let run = tokio::process::Command::new("ffmpeg")
        .args(["-v", "error", "-y", "-i", fp, "-map", "0:v:0", "-frames:v", "1", "-c:v", "mjpeg", "-f", "image2"])
        .arg(&tmp)
        .kill_on_drop(true)
        .status();
    if let Ok(Ok(st)) = tokio::time::timeout(std::time::Duration::from_secs(15), run).await {
        if st.success() && tokio::fs::metadata(&tmp).await.map(|m| m.len() > 0).unwrap_or(false) {
            let _ = tokio::fs::rename(&tmp, cached).await;
            return;
        }
    }
    let _ = tokio::fs::remove_file(&tmp).await;
}
