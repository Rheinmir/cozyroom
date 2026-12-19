//! JSON shapes of the library endpoints. Field order and `omitempty` behaviour are
//! the contract (see backend/internal/domain/entity.go).
use serde::Serialize;

fn empty(s: &String) -> bool {
    s.is_empty()
}

#[derive(Serialize)]
pub struct Stats {
    pub artists: i64,
    pub albums: i64,
    pub tracks: i64,
}

#[derive(Serialize, sqlx::FromRow)]
pub struct Artist {
    pub id: String,
    pub name: String,
    #[serde(skip_serializing_if = "empty")]
    pub image_url: String,
}

#[derive(Serialize, sqlx::FromRow)]
pub struct Album {
    pub id: String,
    pub artist_id: String,
    pub artist_name: String,
    pub title: String,
    pub year: i32,
    pub cover_url: String,
    #[serde(skip_serializing_if = "empty")]
    pub artist_image_url: String,
}

#[derive(Serialize, sqlx::FromRow)]
pub struct Track {
    pub id: String,
    pub album_id: String,
    pub title: String,
    pub track_num: i32,
    pub duration_s: i32,
    pub artist_name: String,
    pub album_title: String,
    pub artist_id: String,
}

#[derive(Serialize)]
pub struct ArtistDetail {
    pub id: String,
    pub name: String,
    pub album_count: i64,
    pub track_count: i64,
    pub genres: Vec<String>,
}

#[derive(Serialize, sqlx::FromRow)]
pub struct SearchArtist {
    pub id: String,
    pub name: String,
}

#[derive(Serialize, sqlx::FromRow)]
pub struct SearchAlbum {
    pub id: String,
    pub artist_id: String,
    pub artist_name: String,
    pub title: String,
    pub year: i32,
    pub cover_url: String,
}

#[derive(Serialize, sqlx::FromRow)]
pub struct SearchTrack {
    pub id: String,
    pub album_id: String,
    pub album_title: String,
    pub title: String,
    pub track_num: i32,
    pub artist_name: String,
    pub duration_s: i32,
    pub artist_id: String,
}

#[derive(Serialize)]
pub struct SearchResult {
    pub artists: Vec<SearchArtist>,
    pub albums: Vec<SearchAlbum>,
    pub tracks: Vec<SearchTrack>,
}

/// Go encodes `map[string]any`, so keys come out sorted.
#[derive(Serialize)]
pub struct EmptySearch {
    pub albums: [(); 0],
    pub artists: [(); 0],
    pub tracks: [(); 0],
}

#[derive(Serialize)]
pub struct Genre {
    pub name: String,
    pub track_count: i64,
    pub cover_url: String,
}

#[derive(Serialize)]
pub struct GenreDetail {
    pub albums: Vec<SearchAlbum>,
    pub tracks: Vec<SearchTrack>,
}

#[derive(Serialize, sqlx::FromRow)]
pub struct TopTrack {
    pub id: String,
    pub title: String,
    pub artist_name: String,
    pub album_title: String,
    pub cover_url: String,
    pub plays: i64,
}

#[derive(Serialize, sqlx::FromRow)]
pub struct DayCount {
    pub date: String,
    pub plays: i64,
}

/// `map[string]any{"top":…, "daily":…}` → sorted keys.
#[derive(Serialize)]
pub struct PlayStats {
    pub daily: Vec<DayCount>,
    pub top: Vec<TopTrack>,
}

/// Go's nil slice encodes as `null`; an empty result from the list repos is nil.
pub fn nil_if_empty<T>(v: Vec<T>) -> Option<Vec<T>> {
    if v.is_empty() { None } else { Some(v) }
}
