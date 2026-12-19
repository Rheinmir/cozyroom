use super::HEX_ID;
use crate::{AppState, error, json};
use axum::body::Bytes;
use axum::extract::{Path, State};
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use serde::{Deserialize, Serialize};

#[derive(Serialize, sqlx::FromRow)]
struct Progress {
    item_type: String,
    item_id: String,
    position_s: f64,
    updated_at: i64,
}

/// Go's json.NewDecoder(r.Body).Decode(&v): reads the first JSON value, ignores what follows.
fn decode_first<T: for<'de> Deserialize<'de>>(body: &[u8]) -> Option<T> {
    serde_json::Deserializer::from_slice(body).into_iter::<T>().next()?.ok()
}

pub async fn get_progress(State(s): State<AppState>, Path((kind, id)): Path<(String, String)>) -> Response {
    if kind != "track" && kind != "video" {
        return error::http_error(StatusCode::BAD_REQUEST, "invalid type: must be track or video");
    }
    if !HEX_ID.is_match(&id) {
        return error::not_found();
    }
    let row: Result<Option<(String, String, f32, i32)>, _> = sqlx::query_as(
        "SELECT item_type, item_id, position_s, updated_at FROM playback_progress WHERE item_type=$1 AND item_id=$2",
    )
    .bind(&kind).bind(&id).fetch_optional(&s.db).await;
    let p = match row {
        Err(e) => return error::http_error(StatusCode::INTERNAL_SERVER_ERROR, &e.to_string()),
        Ok(Some((t, i, pos, upd))) => Progress { item_type: t, item_id: i, position_s: pos as f64, updated_at: upd as i64 },
        Ok(None) => Progress { item_type: kind, item_id: id, position_s: 0.0, updated_at: 0 },
    };
    json::ok(None, &p)
}

#[derive(Deserialize)]
struct SetBody {
    #[serde(default)]
    item_type: String,
    #[serde(default)]
    item_id: String,
    #[serde(default)]
    position_s: f64,
}

pub async fn set_progress(State(s): State<AppState>, body: Bytes) -> Response {
    let Some(b) = decode_first::<SetBody>(&body) else { return error::http_error(StatusCode::BAD_REQUEST, "invalid body") };
    if b.item_type != "track" && b.item_type != "video" {
        return error::http_error(StatusCode::BAD_REQUEST, "invalid item_type");
    }
    if !HEX_ID.is_match(&b.item_id) {
        return error::http_error(StatusCode::BAD_REQUEST, "invalid item_id");
    }
    let r = sqlx::query(
        "INSERT INTO playback_progress (item_type, item_id, position_s, updated_at)
         VALUES ($1, $2, $3, EXTRACT(EPOCH FROM NOW())::INTEGER)
         ON CONFLICT(item_type, item_id) DO UPDATE SET
            position_s=EXCLUDED.position_s,
            updated_at=EXTRACT(EPOCH FROM NOW())::INTEGER",
    )
    .bind(&b.item_type).bind(&b.item_id).bind(b.position_s as f32).execute(&s.db).await;
    match r {
        Ok(_) => StatusCode::NO_CONTENT.into_response(),
        Err(e) => error::http_error(StatusCode::INTERNAL_SERVER_ERROR, &e.to_string()),
    }
}

#[derive(Deserialize, Default)]
#[serde(default)]
struct ErrBody {
    track_id: String,
    src: String,
    error_code: i64,
    error_message: String,
    user_agent: String,
    version: String,
    client_id: String,
    attempt_id: String,
}

pub async fn log_error(body: Bytes) -> Response {
    let Some(b) = decode_first::<ErrBody>(&body) else { return error::http_error(StatusCode::BAD_REQUEST, "invalid body") };
    tracing::info!(
        "[PLAYBACK_ERROR] Version: {}, Track: {}, Src: {}, Code: {}, Message: {:?}, UA: {:?}, Client: {}, Attempt: {}",
        b.version, b.track_id, b.src, b.error_code, b.error_message, b.user_agent, b.client_id, b.attempt_id
    );
    StatusCode::OK.into_response()
}
