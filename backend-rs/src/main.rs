mod error;
mod json;
mod library;

use axum::Router;
use sqlx::postgres::{PgConnectOptions, PgPoolOptions};
use std::str::FromStr;

#[derive(Clone)]
pub struct AppState {
    pub db: sqlx::PgPool,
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
    let state = AppState { db };

    let app = Router::new()
        .merge(library::router())
        .fallback(|| async { error::not_found() })
        .layer(tower_http::catch_panic::CatchPanicLayer::new())
        .with_state(state);

    let addr = "0.0.0.0:8080";
    tracing::info!("cozyroom (rust) listening on {addr}");
    let listener = tokio::net::TcpListener::bind(addr).await.expect("bind");
    axum::serve(listener, app).await.expect("serve");
}
