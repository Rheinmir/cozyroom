//! Media: covers / artist images / per-track covers (with resize), audio streaming and
//! transcoding, videos (stream, smart redirect, poster, trickplay, HLS), playback progress.
pub mod hls;
mod images;
mod playback;
mod stream;
pub mod transcode;
mod video;

use crate::AppState;
use axum::{Router, routing::{get, post}};

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/api/covers/{id}", get(images::cover))
        .route("/api/track-covers/{id}", get(images::track_cover))
        .route("/api/artist-images/{id}", get(images::artist_image))
        .route("/stream/{id}", get(stream::stream))
        .route("/api/videos", get(video::list_videos))
        .route("/stream-video/{id}", get(video::stream_video))
        .route("/api/videos/{id}/stream", get(video::smart_stream))
        .route("/api/video-posters/{id}", get(video::video_poster))
        .route("/api/trickplay/{id}", get(video::trickplay_meta))
        .route("/api/trickplay/{id}/sprite", get(video::trickplay_sprite))
        .route("/hls/{id}/{file}", get(video::serve_hls))
        .route("/api/playback/progress/{kind}/{id}", get(playback::get_progress))
        .route("/api/playback/progress", post(playback::set_progress))
        .route("/api/playback/error", post(playback::log_error))
}

pub(crate) static HEX_ID: std::sync::LazyLock<regex::Regex> =
    std::sync::LazyLock::new(|| regex::Regex::new(r"^[0-9a-f]{16}$").unwrap());
