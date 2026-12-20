mod content;
mod error;
mod gosort;
mod json;
mod keyed;
mod library;
mod media;
mod mime_go;
mod owner;
mod serve_file;

use axum::Router;
use sqlx::postgres::{PgConnectOptions, PgPoolOptions};
use std::str::FromStr;

use std::{path::PathBuf, sync::Arc};

/// Directories and limits, read from the same env vars (and defaults) as the Go backend.
pub struct Config {
    pub covers_dir: PathBuf,
    pub artist_img_dir: PathBuf,
    pub transcode_cache_dir: PathBuf,
    pub transcode_cache_max_mb: u64,
    pub hls_dir: PathBuf,
    pub trickplay_dir: PathBuf,
    pub video_poster_dir: PathBuf,
    pub lyrics_dir: PathBuf,
    pub lastfm_key: String,
    pub lastfm_secret: String,
}

fn env_or(k: &str, d: &str) -> String {
    std::env::var(k).ok().filter(|v| !v.is_empty()).unwrap_or_else(|| d.to_string())
}

impl Config {
    fn from_env() -> Self {
        let max = std::env::var("TRANSCODE_CACHE_MAX_MB").ok().and_then(|v| v.parse::<u64>().ok()).filter(|n| *n > 0).unwrap_or(5000);
        Config {
            covers_dir: env_or("COVERS_DIR", "/data/covers").into(),
            artist_img_dir: env_or("ARTIST_IMG_DIR", "/data/artist-images").into(),
            transcode_cache_dir: env_or("TRANSCODE_CACHE_DIR", "/data/transcode-cache").into(),
            transcode_cache_max_mb: max,
            hls_dir: env_or("HLS_DIR", "/data/hls").into(),
            trickplay_dir: env_or("TRICKPLAY_DIR", "/data/trickplay").into(),
            video_poster_dir: env_or("VIDEO_POSTER_DIR", "/data/video-posters").into(),
            lyrics_dir: env_or("LYRICS_DIR", "/data/lyrics").into(),
            lastfm_key: env_or("LASTFM_API_KEY", ""),
            lastfm_secret: env_or("LASTFM_API_SECRET", ""),
        }
    }
}

#[derive(Clone)]
pub struct AppState {
    pub db: sqlx::PgPool,
    pub cfg: Arc<Config>,
    pub locks: Arc<keyed::KeyedLocks>,
    pub http: reqwest::Client,
    pub hls: Arc<media::hls::Manager>,
}

/// DATABASE_URL is shared with the Go backend; drop pgx-only query parameters
/// (e.g. `default_query_exec_mode`) that sqlx does not understand.
fn connect_options(url: &str) -> PgConnectOptions {
    let (base, query) = url.split_once('?').unwrap_or((url, ""));
    let kept: Vec<&str> = query
        .split('&')
        .filter(|kv| !kv.is_empty() && !kv.starts_with("default_query_exec_mode="))
        .collect();
    let cleaned = if kept.is_empty() { base.to_string() } else { format!("{base}?{}", kept.join("&")) };
    PgConnectOptions::from_str(&cleaned).expect("invalid DATABASE_URL")
}

#[tokio::main]
async fn main() {
    tracing_subscriber::fmt()
        .with_env_filter(tracing_subscriber::EnvFilter::try_from_default_env().unwrap_or_else(|_| "info".into()))
        .init();
    let url = std::env::var("DATABASE_URL")
        .unwrap_or_else(|_| "postgres://cozyroom:cozyroom@localhost:5432/cozyroom?sslmode=disable".into());
    let db = PgPoolOptions::new()
        .max_connections(16)
        // Go talks to Postgres with pgx simple_protocol, so every query is planned for its
        // actual values. Keep that with prepared statements: never fall back to a generic plan
        // (a generic plan for `ILIKE '%…%'` search is ~10% slower).
        .after_connect(|conn, _| Box::pin(async move {
            sqlx::query("SET plan_cache_mode = force_custom_plan").execute(conn).await?;
            Ok(())
        }))
        .connect_with(connect_options(&url))
        .await
        .expect("connect db");
    let cfg = Arc::new(Config::from_env());
    // The Go backend refuses to start when it cannot create these (log.Fatalf).
    for d in [&cfg.lyrics_dir, &cfg.hls_dir, &cfg.trickplay_dir, &cfg.video_poster_dir, &cfg.transcode_cache_dir] {
        if let Err(e) = std::fs::create_dir_all(d) {
            panic!("create dir {}: {e}", d.display());
        }
    }
    let hls = media::hls::Manager::new(cfg.hls_dir.clone());
    hls.watch();
    {
        let (dir, max) = (cfg.transcode_cache_dir.clone(), cfg.transcode_cache_max_mb * 1024 * 1024);
        tokio::spawn(async move {
            let mut t = tokio::time::interval(std::time::Duration::from_secs(3600));
            loop {
                t.tick().await; // first tick fires immediately, like Go's cleanup-at-start
                media::transcode::cleanup_cache(&dir, max).await;
            }
        });
    }
    let state = AppState { db, cfg, locks: Default::default(), http: reqwest::Client::new(), hls };

    let app = Router::new()
        .merge(library::router())
        .merge(media::router())
        .merge(content::router())
        .fallback(|| async { error::not_found() })
        .layer(tower_http::catch_panic::CatchPanicLayer::new())
        .with_state(state);

    let addr = "0.0.0.0:8080";
    tracing::info!("cozyroom (rust) listening on {addr}");
    let listener = tokio::net::TcpListener::bind(addr).await.expect("bind");
    // peer address: the owner-password rate limit keys on it (like Go's r.RemoteAddr)
    axum::serve(listener, app.into_make_service_with_connect_info::<std::net::SocketAddr>()).await.expect("serve");
}
