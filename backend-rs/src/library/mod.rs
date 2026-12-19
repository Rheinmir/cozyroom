//! Music library: stats, artists, albums, tracks, genres, search, smart queue, plays.
//! SQL mirrors the Go repositories. Where Go left ORDER BY ties to Postgres (genres),
//! which was non-deterministic even in Go, Rust adds an id tie-breaker.
mod handlers;
mod models;

use crate::AppState;
use axum::{Router, routing::{get, post}};

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/api/stats", get(handlers::stats))
        .route("/api/stats/plays", get(handlers::play_stats))
        .route("/api/artists", get(handlers::list_artists))
        .route("/api/artists/{id}", get(handlers::artist_detail))
        .route("/api/albums", get(handlers::list_albums))
        .route("/api/albums/{id}", get(handlers::get_album))
        .route("/api/tracks", get(handlers::list_tracks))
        .route("/api/tracks/{id}/play", post(handlers::record_play))
        .route("/api/smart-queue", get(handlers::smart_queue))
        .route("/api/search", get(handlers::search))
        .route("/api/genres", get(handlers::list_genres))
        .route("/api/genres/{genre}", get(handlers::genre_detail))
}
