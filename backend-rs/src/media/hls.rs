//! On-demand HLS for videos browsers cannot play directly: one ffmpeg job per video
//! writing `<hls>/<id>/index.m3u8` + `%05d.ts`; a watcher kills jobs stuck > 3 h.
use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};
use tokio::sync::watch;

pub static VALID_FILE: std::sync::LazyLock<regex::Regex> =
    std::sync::LazyLock::new(|| regex::Regex::new(r"^(index\.m3u8|\d{5}\.ts)$").unwrap());

struct Job {
    ready: watch::Receiver<bool>,
    started: Instant,
    kill: tokio::sync::mpsc::Sender<()>,
}

pub struct Manager {
    base: PathBuf,
    running: Mutex<HashMap<String, Job>>,
}

impl Manager {
    pub fn new(base: PathBuf) -> Arc<Self> {
        Arc::new(Self { base, running: Mutex::new(HashMap::new()) })
    }

    pub fn dir(&self, id: &str) -> PathBuf {
        self.base.join(id)
    }

    pub fn watch(self: &Arc<Self>) {
        let m = self.clone();
        tokio::spawn(async move {
            let mut t = tokio::time::interval(Duration::from_secs(30));
            t.tick().await;
            loop {
                t.tick().await;
                let active = {
                    let mut run = m.running.lock().unwrap();
                    run.retain(|id, j| {
                        let stuck = j.started.elapsed() > Duration::from_secs(3 * 3600);
                        if stuck {
                            tracing::warn!("[hls] watcher: job {id} stuck for {:?} — killing ffmpeg", j.started.elapsed());
                            let _ = j.kill.try_send(());
                        }
                        !stuck
                    });
                    run.len()
                };
                if active > 0 {
                    tracing::info!("[hls] watcher: {active} active transcode job(s)");
                }
            }
        });
    }

    /// Wait until index.m3u8 exists (or the job ends). Dropping the future (client gone)
    /// stops waiting but leaves the job running, like Go's ctx.Done branch.
    pub async fn ensure_ready(self: &Arc<Self>, id: &str, file_path: &str) -> Result<(), ()> {
        let dir = self.dir(id);
        let m3u8 = dir.join("index.m3u8");
        if is_complete(&m3u8).await {
            return Ok(());
        }
        let mut ready = {
            let mut run = self.running.lock().unwrap();
            if let Some(j) = run.get(id) {
                j.ready.clone()
            } else {
                let (tx, rx) = watch::channel(false);
                let (ktx, krx) = tokio::sync::mpsc::channel(1);
                run.insert(id.to_string(), Job { ready: rx.clone(), started: Instant::now(), kill: ktx });
                let (m, id2, fp) = (self.clone(), id.to_string(), file_path.to_string());
                tokio::spawn(async move { m.run(id2, fp, dir, m3u8, tx, krx).await });
                rx
            }
        };
        let _ = ready.wait_for(|r| *r).await;
        Ok(())
    }

    async fn run(self: Arc<Self>, id: String, fp: String, dir: PathBuf, m3u8: PathBuf, ready: watch::Sender<bool>, mut kill: tokio::sync::mpsc::Receiver<()>) {
        let done = |m: &Arc<Self>| {
            m.running.lock().unwrap().remove(&id);
            let _ = ready.send(true);
        };
        if let Err(e) = tokio::fs::create_dir_all(&dir).await {
            tracing::warn!("[hls] mkdir {}: {e}", dir.display());
            return done(&self);
        }
        let seg = dir.join("%05d.ts");
        let child = tokio::process::Command::new("ffmpeg")
            .args(["-hide_banner", "-loglevel", "error", "-i", &fp, "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-f", "hls",
                   "-hls_time", "4", "-hls_list_size", "0", "-hls_flags", "independent_segments", "-hls_segment_filename"])
            .arg(&seg).arg(&m3u8).kill_on_drop(true).spawn();
        let mut child = match child {
            Ok(c) => c,
            Err(e) => { tracing::warn!("[hls] ffmpeg start {id}: {e}"); return done(&self); }
        };
        tracing::info!("[hls] transcode started: {id}");
        let poll = {
            let (m3u8, ready) = (m3u8.clone(), ready.clone());
            tokio::spawn(async move {
                loop {
                    if tokio::fs::metadata(&m3u8).await.is_ok() { let _ = ready.send(true); return; }
                    tokio::time::sleep(Duration::from_millis(300)).await;
                }
            })
        };
        let res = tokio::select! {
            r = tokio::time::timeout(Duration::from_secs(2 * 3600), child.wait()) => r.ok().and_then(|r| r.ok()),
            _ = kill.recv() => { let _ = child.kill().await; None }
        };
        poll.abort();
        match res {
            Some(st) if st.success() => tracing::info!("[hls] transcode complete: {id}"),
            other => tracing::warn!("[hls] ffmpeg done {id}: {other:?}"),
        }
        done(&self);
    }
}

pub async fn wait_segment(path: &Path) {
    while tokio::fs::metadata(path).await.is_err() {
        tokio::time::sleep(Duration::from_millis(300)).await;
    }
}

async fn is_complete(m3u8: &Path) -> bool {
    match tokio::fs::read_to_string(m3u8).await {
        Ok(s) => s.lines().any(|l| l.trim() == "#EXT-X-ENDLIST"),
        Err(_) => false,
    }
}
