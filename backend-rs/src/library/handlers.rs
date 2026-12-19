use super::models::*;
use crate::{AppState, error::{self, Result}, json};
use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    response::{IntoResponse, Response},
};
use rand::RngCore;
use regex::Regex;
use std::{collections::{HashMap, HashSet}, sync::LazyLock};

const CACHE_5M: Option<&str> = Some("public, max-age=300");
const CACHE_30S: Option<&str> = Some("public, max-age=30");

static HEX_ID: LazyLock<Regex> = LazyLock::new(|| Regex::new(r"^[0-9a-f]{16}$").unwrap());

type Params = Query<HashMap<String, String>>;

fn param<'a>(q: &'a Params, k: &str) -> &'a str {
    q.get(k).map(String::as_str).unwrap_or("")
}

/// strconv.Atoi + range check, falling back to `default`.
fn int_param(q: &Params, k: &str, default: i64, max: i64) -> i64 {
    match param(q, k).parse::<i64>() {
        Ok(n) if n > 0 && n <= max => n,
        _ => default,
    }
}

pub async fn stats(State(s): State<AppState>) -> Result<Response> {
    let (artists, albums, tracks): (i64, i64, i64) = sqlx::query_as(
        "SELECT (SELECT COUNT(*) FROM artists), (SELECT COUNT(*) FROM albums), (SELECT COUNT(*) FROM tracks)",
    )
    .fetch_one(&s.db)
    .await?;
    Ok(json::ok(Some("public, max-age=60"), &Stats { artists, albums, tracks }))
}

pub async fn play_stats(State(s): State<AppState>, q: Params) -> Result<Response> {
    let days = int_param(&q, "days", 30, 365);
    let top: Vec<TopTrack> = sqlx::query_as(
        "SELECT t.id, t.title, ar.name AS artist_name, al.title AS album_title, COALESCE(al.cover_path,'') AS cover_url,
                t.lastfm_backfill_count + COUNT(tp.id) AS plays
         FROM tracks t
         JOIN albums al ON al.id = t.album_id
         JOIN artists ar ON ar.id = al.artist_id
         LEFT JOIN track_plays tp ON tp.track_id = t.id
         GROUP BY t.id, ar.name, al.title, al.cover_path
         HAVING t.lastfm_backfill_count + COUNT(tp.id) > 0
         ORDER BY plays DESC LIMIT 10",
    )
    .fetch_all(&s.db)
    .await?;
    let daily: Vec<DayCount> = sqlx::query_as(
        "SELECT to_char(to_timestamp(played_at), 'YYYY-MM-DD') AS date, COUNT(*) AS plays
         FROM track_plays
         WHERE played_at >= extract(epoch from now() - ($1::text || ' days')::interval)
         GROUP BY date ORDER BY date",
    )
    .bind(days.to_string())
    .fetch_all(&s.db)
    .await?;
    Ok(json::ok(None, &PlayStats { daily, top }))
}

pub async fn list_artists(State(s): State<AppState>) -> Result<Response> {
    let rows: Vec<Artist> =
        sqlx::query_as("SELECT id, name, COALESCE(image_path,'') AS image_url FROM artists ORDER BY name")
            .fetch_all(&s.db)
            .await?;
    Ok(json::ok(CACHE_5M, &nil_if_empty(rows)))
}

pub async fn artist_detail(State(s): State<AppState>, Path(id): Path<String>) -> Result<Response> {
    if !HEX_ID.is_match(&id) {
        return Ok(error::not_found());
    }
    let row: Option<(String, i64, i64)> = sqlx::query_as(
        "SELECT a.name, COUNT(DISTINCT al.id), COUNT(DISTINCT t.id)
         FROM artists a
         LEFT JOIN albums al ON al.artist_id = a.id
         LEFT JOIN tracks t  ON t.album_id   = al.id
         WHERE a.id = $1
         GROUP BY a.name",
    )
    .bind(&id)
    .fetch_optional(&s.db)
    .await?;
    let Some((name, album_count, track_count)) = row else {
        return Ok(error::not_found());
    };
    // Go ignores errors on the genre query and returns what it has.
    let genres: Vec<String> = sqlx::query_scalar(
        "SELECT DISTINCT t.genre FROM tracks t JOIN albums al ON al.id = t.album_id
         WHERE al.artist_id = $1 AND t.genre != '' ORDER BY t.genre",
    )
    .bind(&id)
    .fetch_all(&s.db)
    .await
    .unwrap_or_default();
    Ok(json::ok(CACHE_5M, &ArtistDetail { id, name, album_count, track_count, genres }))
}

const ALBUM_COLS: &str = "SELECT al.id, al.artist_id, ar.name AS artist_name, al.title, COALESCE(al.year,0) AS year,
    COALESCE(al.cover_path,'') AS cover_url, COALESCE(ar.image_path,'') AS artist_image_url
    FROM albums al JOIN artists ar ON ar.id = al.artist_id";

pub async fn list_albums(State(s): State<AppState>, q: Params) -> Result<Response> {
    let artist_id = param(&q, "artist_id");
    let rows: Vec<Album> = if artist_id.is_empty() {
        sqlx::query_as(&format!("{ALBUM_COLS} ORDER BY ar.name, al.year, al.title")).fetch_all(&s.db).await?
    } else {
        sqlx::query_as(&format!("{ALBUM_COLS} WHERE al.artist_id = $1 ORDER BY ar.name, al.year, al.title"))
            .bind(artist_id)
            .fetch_all(&s.db)
            .await?
    };
    Ok(json::ok(CACHE_5M, &nil_if_empty(rows)))
}

pub async fn get_album(State(s): State<AppState>, Path(id): Path<String>) -> Result<Response> {
    let row: Option<Album> = sqlx::query_as(&format!("{ALBUM_COLS} WHERE al.id = $1"))
        .bind(&id)
        .fetch_optional(&s.db)
        .await?;
    Ok(match row {
        Some(a) => json::ok(CACHE_5M, &a),
        None => error::not_found(),
    })
}

const TRACK_COLS: &str = "SELECT t.id, t.album_id, t.title, COALESCE(t.track_num,0) AS track_num,
    COALESCE(t.duration_s,0) AS duration_s, ar.name AS artist_name, al.title AS album_title, ar.id AS artist_id
    FROM tracks t JOIN albums al ON al.id = t.album_id JOIN artists ar ON ar.id = al.artist_id";

pub async fn list_tracks(State(s): State<AppState>, q: Params) -> Result<Response> {
    let album_id = param(&q, "album_id");
    let rows: Vec<Track> = if album_id.is_empty() {
        sqlx::query_as(&format!("{TRACK_COLS} ORDER BY t.track_num, t.title")).fetch_all(&s.db).await?
    } else {
        sqlx::query_as(&format!("{TRACK_COLS} WHERE t.album_id = $1 ORDER BY t.track_num, t.title"))
            .bind(album_id)
            .fetch_all(&s.db)
            .await?
    };
    Ok(json::ok(CACHE_5M, &nil_if_empty(rows)))
}

pub async fn record_play(State(s): State<AppState>, Path(id): Path<String>) -> Response {
    if !HEX_ID.is_match(&id) {
        return error::http_error(StatusCode::BAD_REQUEST, "invalid track id");
    }
    let mut b = [0u8; 8];
    rand::rng().fill_bytes(&mut b);
    let play_id: String = b.iter().map(|x| format!("{x:02x}")).collect();
    if let Err(e) = sqlx::query("INSERT INTO track_plays (id, track_id) VALUES ($1, $2)")
        .bind(play_id)
        .bind(&id)
        .execute(&s.db)
        .await
    {
        tracing::warn!("recordPlay {id}: {e}");
    }
    StatusCode::NO_CONTENT.into_response()
}

pub async fn smart_queue(State(s): State<AppState>, q: Params) -> Result<Response> {
    let track_id = param(&q, "track_id").to_string();
    if !HEX_ID.is_match(&track_id) {
        return Ok(error::http_error(StatusCode::BAD_REQUEST, "invalid track_id"));
    }
    let limit = int_param(&q, "limit", 30, 100);
    let seed: Option<(String, String)> = sqlx::query_as(
        "SELECT COALESCE(t.genre,''), al.artist_id FROM tracks t JOIN albums al ON al.id = t.album_id WHERE t.id = $1",
    )
    .bind(&track_id)
    .fetch_optional(&s.db)
    .await?;
    let Some((genre, artist_id)) = seed else {
        return Ok(error::not_found());
    };

    // Quota split by artist / same genre / similar genre / anything, carrying any
    // shortfall to the next bucket (same weights as the Go implementation).
    let t1 = limit * 8 / 17;
    let t2 = limit * 5 / 17;
    let t3 = limit * 3 / 17;
    let t4 = limit - t1 - t2 - t3;
    let mut seen: HashSet<String> = HashSet::from([track_id.clone()]);
    let mut out: Vec<Track> = Vec::new();

    let mut take = |rows: Vec<Track>, out: &mut Vec<Track>| -> i64 {
        let mut got = 0;
        for t in rows {
            if seen.insert(t.id.clone()) {
                out.push(t);
                got += 1;
            }
        }
        got
    };

    let rows = sqlx::query_as(&format!("{TRACK_COLS} WHERE al.artist_id = $1 AND t.id != $2 ORDER BY RANDOM() LIMIT $3"))
        .bind(&artist_id).bind(&track_id).bind(t1).fetch_all(&s.db).await?;
    let carry = t1 - take(rows, &mut out);

    let want2 = t2 + carry;
    let mut got2 = 0;
    if !genre.is_empty() && want2 > 0 {
        let rows = sqlx::query_as(&format!("{TRACK_COLS} WHERE t.genre = $1 AND t.id != $2 ORDER BY RANDOM() LIMIT $3"))
            .bind(&genre).bind(&track_id).bind(want2).fetch_all(&s.db).await?;
        got2 = take(rows, &mut out);
    }
    let want3 = t3 + (want2 - got2);
    let mut got3 = 0;
    if !genre.is_empty() && want3 > 0 {
        let rows = sqlx::query_as(&format!(
            "{TRACK_COLS} WHERE t.genre != '' AND t.genre % $1 AND t.id != $2 ORDER BY RANDOM() LIMIT $3"
        ))
        .bind(&genre).bind(&track_id).bind(want3).fetch_all(&s.db).await?;
        got3 = take(rows, &mut out);
    }
    let want4 = t4 + (want3 - got3);
    if want4 > 0 {
        let rows = sqlx::query_as(&format!("{TRACK_COLS} WHERE t.id != $1 ORDER BY RANDOM() LIMIT $2"))
            .bind(&track_id).bind(want4).fetch_all(&s.db).await?;
        take(rows, &mut out);
    }
    if out.is_empty() {
        return Ok(error::not_found());
    }
    Ok(json::ok(None, &out))
}

pub async fn search(State(s): State<AppState>, q: Params) -> Result<Response> {
    let query = param(&q, "q").trim().to_string();
    if query.len() < 2 {
        return Ok(json::ok(CACHE_30S, &EmptySearch { albums: [], artists: [], tracks: [] }));
    }
    let lk = format!("%{query}%");
    // Go skips a section silently when its query fails.
    let artists: Vec<SearchArtist> = sqlx::query_as(
        "SELECT id, name FROM artists WHERE f_unaccent(name) ILIKE f_unaccent($1) ORDER BY name LIMIT 20",
    )
    .bind(&lk).fetch_all(&s.db).await.unwrap_or_default();
    let albums: Vec<SearchAlbum> = sqlx::query_as(
        r"SELECT al.id, al.artist_id, ar.name AS artist_name, al.title, COALESCE(al.year,0) AS year, COALESCE(al.cover_path,'') AS cover_url
         FROM albums al JOIN artists ar ON ar.id = al.artist_id
         WHERE f_unaccent(al.title) ILIKE f_unaccent($1) OR f_unaccent(ar.name) ILIKE f_unaccent($1)
            OR f_unaccent(al.title || ' ' || ar.name) ILIKE ALL (SELECT '%' || f_unaccent(w) || '%' FROM regexp_split_to_table(trim($2), '\s+') w)
         ORDER BY al.title LIMIT 20",
    )
    .bind(&lk).bind(&query).fetch_all(&s.db).await.unwrap_or_default();
    let tracks: Vec<SearchTrack> = sqlx::query_as(
        r"SELECT t.id, t.album_id, al.title AS album_title, t.title, COALESCE(t.track_num,0) AS track_num, ar.name AS artist_name,
                COALESCE(t.duration_s,0) AS duration_s, ar.id AS artist_id
         FROM tracks t JOIN albums al ON al.id = t.album_id JOIN artists ar ON ar.id = al.artist_id
         WHERE f_unaccent(t.title) ILIKE f_unaccent($1) OR f_unaccent(ar.name) ILIKE f_unaccent($1) OR f_unaccent(al.title) ILIKE f_unaccent($1)
            OR f_unaccent(t.title || ' ' || ar.name || ' ' || al.title) ILIKE ALL (SELECT '%' || f_unaccent(w) || '%' FROM regexp_split_to_table(trim($2), '\s+') w)
         ORDER BY t.title LIMIT 30",
    )
    .bind(&lk).bind(&query).fetch_all(&s.db).await.unwrap_or_default();
    let dedup = |seen: &mut HashSet<String>, id: &str| seen.insert(id.to_string());
    let (mut sa, mut sb, mut sc) = (HashSet::new(), HashSet::new(), HashSet::new());
    let result = SearchResult {
        artists: artists.into_iter().filter(|a| dedup(&mut sa, &a.id)).collect(),
        albums: albums.into_iter().filter(|a| dedup(&mut sb, &a.id)).collect(),
        tracks: tracks.into_iter().filter(|t| dedup(&mut sc, &t.id)).collect(),
    };
    Ok(json::ok(CACHE_30S, &result))
}

const GENRE_KEY_T: &str = "upper(regexp_replace(t.genre, '[^a-zA-Z0-9]+', '', 'g'))";

pub async fn list_genres(State(s): State<AppState>) -> Result<Response> {
    let list: Vec<(String, String, i64)> = sqlx::query_as(
        "WITH g AS (
            SELECT genre, COUNT(*) AS cnt, upper(regexp_replace(genre, '[^a-zA-Z0-9]+', '', 'g')) AS key
            FROM tracks
            WHERE genre != ''
            GROUP BY genre
        ), ranked AS (
            SELECT key, genre AS display_name, cnt,
                   SUM(cnt) OVER (PARTITION BY key)                              AS total_cnt,
                   ROW_NUMBER() OVER (PARTITION BY key ORDER BY cnt DESC, genre) AS rn
            FROM g
        )
        SELECT key, display_name, total_cnt::bigint FROM ranked WHERE rn = 1 ORDER BY total_cnt DESC, key",
    )
    .fetch_all(&s.db)
    .await?;
    // Go ignores an error on the cover query (genres then have no cover).
    let covers: HashMap<String, String> = sqlx::query_as::<_, (String, String)>(&format!(
        "SELECT DISTINCT ON (key) key, cover_path FROM (
            SELECT {GENRE_KEY_T} AS key, COALESCE(al.cover_path,'') AS cover_path,
                   al.id AS al_id, COUNT(*) AS cnt
            FROM tracks t JOIN albums al ON al.id = t.album_id
            WHERE t.genre != ''
            GROUP BY key, al.id, al.cover_path
        ) x
        ORDER BY key, (cover_path != '') DESC, cnt DESC, al_id"
    ))
    .fetch_all(&s.db)
    .await
    .map(|v| v.into_iter().collect())
    .unwrap_or_default();
    let out: Vec<Genre> = list
        .into_iter()
        .map(|(key, name, n)| Genre { name, track_count: n, cover_url: covers.get(&key).cloned().unwrap_or_default() })
        .collect();
    Ok(json::ok(CACHE_5M, &out))
}

pub async fn genre_detail(State(s): State<AppState>, Path(genre): Path<String>) -> Result<Response> {
    let key_param = "upper(regexp_replace($1, '[^a-zA-Z0-9]+', '', 'g'))";
    let albums: Vec<SearchAlbum> = sqlx::query_as(&format!(
        "SELECT DISTINCT al.id, al.artist_id, ar.name AS artist_name, al.title, COALESCE(al.year,0) AS year, COALESCE(al.cover_path,'') AS cover_url
         FROM albums al JOIN artists ar ON ar.id = al.artist_id JOIN tracks t ON t.album_id = al.id
         WHERE {GENRE_KEY_T} = {key_param} ORDER BY al.title, al.id"
    ))
    .bind(&genre)
    .fetch_all(&s.db)
    .await?;
    let tracks: Vec<SearchTrack> = sqlx::query_as(&format!(
        "SELECT t.id, t.album_id, al.title AS album_title, t.title, COALESCE(t.track_num,0) AS track_num, ar.name AS artist_name,
                COALESCE(t.duration_s,0) AS duration_s, ar.id AS artist_id
         FROM tracks t JOIN albums al ON al.id = t.album_id JOIN artists ar ON ar.id = al.artist_id
         WHERE {GENRE_KEY_T} = {key_param} ORDER BY t.title, t.id LIMIT 200"
    ))
    .bind(&genre)
    .fetch_all(&s.db)
    .await?;
    Ok(json::ok(CACHE_5M, &GenreDetail { albums, tracks }))
}
