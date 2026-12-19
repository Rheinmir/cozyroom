//! ffmpeg transcodes with an on-disk cache `<cache>/<track>-<quality>.<ext>`.
//! The first request streams ffmpeg's output to the client while writing `.tmp`, then
//! renames it into the cache; concurrent requests for the same key wait for that run
//! and then copy the cached file (Go: singleflight + io.MultiWriter).
use crate::AppState;
use axum::body::Body;
use bytes::Bytes;
use std::path::{Path, PathBuf};
use std::process::Stdio;
use tokio::io::{AsyncReadExt, AsyncWriteExt};

pub fn cache_path(dir: &Path, track: &str, quality: &str, ext: &str) -> PathBuf {
    dir.join(format!("{track}-{quality}.{ext}"))
}

pub fn is_lossless(path: &str) -> bool {
    let ext = Path::new(path).extension().map(|e| e.to_string_lossy().to_ascii_lowercase()).unwrap_or_default();
    matches!(ext.as_str(), "flac" | "wav" | "aiff" | "aif")
}

pub fn mp3_320_args(path: &str) -> Vec<String> {
    ["-hide_banner", "-loglevel", "error", "-i", path, "-vn", "-map_metadata", "-1", "-c:a", "libmp3lame", "-b:a", "320k", "-ac", "2", "-f", "mp3", "pipe:1"]
        .iter().map(|s| s.to_string()).collect()
}

pub fn clean_flac_args(path: &str) -> Vec<String> {
    ["-hide_banner", "-loglevel", "error", "-i", path, "-vn", "-map_metadata", "-1", "-c:a", "flac", "-ac", "2", "-f", "flac", "pipe:1"]
        .iter().map(|s| s.to_string()).collect()
}

/// Body for a cache miss. Spawns the encode in a task; the body yields ffmpeg's stdout.
pub fn encode_and_cache(s: AppState, track: String, quality: &'static str, ext: &'static str, args: Vec<String>) -> Body {
    let (tx, rx) = tokio::sync::mpsc::channel::<Result<Bytes, std::io::Error>>(8);
    tokio::spawn(async move {
        let path = cache_path(&s.cfg.transcode_cache_dir, &track, quality, ext);
        let key = format!("{track}-{quality}.{ext}");
        let guard = s.locks.lock(&key).await;
        // Someone else finished the same encode while we waited: copy the cached file.
        if let Ok(mut f) = tokio::fs::File::open(&path).await {
            drop(guard);
            let mut buf = vec![0u8; 64 * 1024];
            loop {
                match f.read(&mut buf).await {
                    Ok(0) => break,
                    Ok(n) => { if tx.send(Ok(Bytes::copy_from_slice(&buf[..n]))).await.is_err() { break; } }
                    Err(e) => { let _ = tx.send(Err(e)).await; break; }
                }
            }
            return;
        }
        let tmp = PathBuf::from(format!("{}.tmp", path.display()));
        let mut file = tokio::fs::File::create(&tmp).await.ok();
        let child = tokio::process::Command::new("ffmpeg")
            .args(&args).stdout(Stdio::piped()).stdin(Stdio::null()).kill_on_drop(true).spawn();
        let mut child = match child {
            Ok(c) => c,
            Err(e) => { tracing::warn!("transcode {track}: spawn ffmpeg: {e}"); let _ = tokio::fs::remove_file(&tmp).await; return; }
        };
        let mut out = child.stdout.take().unwrap();
        let mut buf = vec![0u8; 32 * 1024];
        let mut failed = false;
        loop {
            match out.read(&mut buf).await {
                Ok(0) => break,
                Ok(n) => {
                    if let Some(f) = file.as_mut() {
                        if f.write_all(&buf[..n]).await.is_err() { file = None; failed = true; }
                    }
                    // client went away: stop ffmpeg (Go: the request context is cancelled)
                    if tx.send(Ok(Bytes::copy_from_slice(&buf[..n]))).await.is_err() {
                        let _ = child.kill().await;
                        failed = true;
                        break;
                    }
                }
                Err(_) => { failed = true; break; }
            }
        }
        let status = child.wait().await;
        let ok = !failed && matches!(status, Ok(st) if st.success());
        if let Some(mut f) = file { let _ = f.flush().await; }
        if ok {
            let _ = tokio::fs::rename(&tmp, &path).await;
        } else {
            tracing::warn!("transcode {track} ({quality}): encode failed");
            let _ = tokio::fs::remove_file(&tmp).await;
        }
        drop(guard);
    });
    Body::from_stream(tokio_stream_from(rx))
}

fn tokio_stream_from(
    mut rx: tokio::sync::mpsc::Receiver<Result<Bytes, std::io::Error>>,
) -> impl futures_util::Stream<Item = Result<Bytes, std::io::Error>> {
    futures_util::stream::poll_fn(move |cx| rx.poll_recv(cx))
}

/// Delete orphaned .tmp files, then the oldest cached files until the cache fits.
pub async fn cleanup_cache(dir: &Path, max_bytes: u64) {
    let mut rd = match tokio::fs::read_dir(dir).await {
        Ok(r) => r,
        Err(e) => { tracing::warn!("transcode cache cleanup: read dir: {e}"); return; }
    };
    let mut files = Vec::new();
    let mut total = 0u64;
    while let Ok(Some(e)) = rd.next_entry().await {
        let Ok(meta) = e.metadata().await else { continue };
        if meta.is_dir() { continue; }
        let p = e.path();
        if p.extension().is_some_and(|x| x == "tmp") {
            let _ = tokio::fs::remove_file(&p).await;
            continue;
        }
        total += meta.len();
        files.push((p, meta.len(), meta.modified().ok()));
    }
    if total <= max_bytes { return; }
    files.sort_by_key(|f| f.2);
    let mut removed = 0;
    for (p, size, _) in files {
        if total <= max_bytes { break; }
        if let Err(e) = tokio::fs::remove_file(&p).await { tracing::warn!("transcode cache cleanup: remove {}: {e}", p.display()); continue; }
        total -= size;
        removed += 1;
    }
    if removed > 0 {
        tracing::info!("transcode cache cleanup: removed {removed} file(s), now {:.1} MB", total as f64 / 1024.0 / 1024.0);
    }
}
