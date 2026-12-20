//! Content from outside services: lyrics (+ translation), Last.fm, YouTube, trending, ambient sounds.
pub mod ambient;
pub mod lastfm;
pub mod lyrics;
pub mod trending;
pub mod youtube;

use crate::AppState;
use axum::{Router, routing::{delete, get, post}};

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/api/lyrics/detect-language", get(lyrics::detect_language))
        .route("/api/lyrics/{id}", get(lyrics::lyrics).post(lyrics::lyrics).delete(lyrics::lyrics))
        .route("/api/lyrics/{id}/translate", get(lyrics::translate))
        .route("/api/youtube/search", get(youtube::search))
        .route("/api/youtube/channel", get(youtube::channel))
        .route("/api/youtube/stream/{id}", get(youtube::stream))
        .route("/api/youtube/update-tools", post(youtube::update_tools))
        .route("/api/trending", get(trending::list))
        .route("/api/trending/dates", get(trending::dates))
        .route("/api/trending/history", get(trending::history))
        .route("/api/ambient-sounds", get(ambient::list))
        .route("/api/ambient-sounds/{name}", get(ambient::serve))
        .route("/api/lastfm/status", get(lastfm::status))
        .route("/api/lastfm/login", post(lastfm::login))
        .route("/api/lastfm/disconnect", delete(lastfm::disconnect))
        .route("/api/lastfm/now-playing", post(lastfm::now_playing))
        .route("/api/lastfm/scrobble", post(lastfm::scrobble))
        .route("/api/lastfm/backfill-play-counts", post(lastfm::backfill_start).get(lastfm::backfill_status))
}
