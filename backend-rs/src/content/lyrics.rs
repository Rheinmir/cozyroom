//! Lyrics: embedded tag > sidecar .lrc > online (LRCLIB, NetEase, QQ Music, Musixmatch,
//! cached in lyrics_cache), plus save / cache bust, translation and language detection.
//! Port of internal/api/lyrics.go — behaviour quirks are kept on purpose (see comments).
use crate::{AppState, error, gosort, json, owner};
use axum::body::Bytes;
use axum::extract::{ConnectInfo, Path, Query, State};
use axum::http::{HeaderMap, HeaderValue, Method, StatusCode, header};
use axum::response::{IntoResponse, Response};
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::net::SocketAddr;
use std::time::Duration;

static HEX_ID: std::sync::LazyLock<regex::Regex> = std::sync::LazyLock::new(|| regex::Regex::new(r"^[0-9a-f]{16}$").unwrap());

#[derive(Serialize, Deserialize, Clone, Default)]
#[serde(default)]
pub struct LyricLine {
    pub time: f64,
    pub text: String,
}

/// `synced: None` encodes as null (Go nil slice), `Some(vec![])` as [].
#[derive(Serialize, Deserialize, Clone, Default)]
#[serde(default)]
pub struct LyricsResp {
    pub synced: Option<Vec<LyricLine>>,
    pub plain: String,
    pub source: String,
}

#[derive(Serialize)]
pub struct SourceInfo {
    source: String,
    found: bool,
    lines: usize,
    #[serde(skip_serializing_if = "String::is_empty")]
    err: String,
}

impl SourceInfo {
    fn found(s: &str, lines: usize) -> Self { Self { source: s.into(), found: true, lines, err: String::new() } }
    fn missing(s: &str) -> Self { Self { source: s.into(), found: false, lines: 0, err: String::new() } }
}

#[derive(Serialize)]
struct MultiResp {
    results: Vec<LyricsResp>,
    sources: Vec<SourceInfo>,
    cached: bool,
}

fn go_float(s: &str) -> Result<f64, ()> {
    s.parse::<f64>().map_err(|_| ())
}

/// Enhanced-LRC word tags <mm:ss.xx>: dropped from the text; first one returned as the line time.
fn strip_inline_tags(text: &str) -> (f64, String) {
    let mut first = -1.0;
    let mut sb = String::new();
    let mut rest = text;
    loop {
        let Some(start) = rest.find('<') else { sb.push_str(rest); break };
        let Some(end_rel) = rest[start..].find('>') else { sb.push_str(rest); break };
        let end = start + end_rel;
        sb.push_str(&rest[..start]);
        let inner = &rest[start + 1..end];
        let (colon, dot) = (inner.find(':'), inner.find('.'));
        match (colon, dot) {
            (Some(c), Some(d)) if d > c => {
                let (m, s) = (go_float(&inner[..c]), go_float(&inner[c + 1..d]));
                let frac_str = &inner[d + 1..];
                let mut frac = go_float(frac_str).unwrap_or(0.0);
                if frac_str.len() == 3 { frac /= 10.0; }
                if let (Ok(m), Ok(s)) = (m, s) {
                    if first < 0.0 { first = m * 60.0 + s + frac / 100.0; }
                }
            }
            _ => sb.push_str(&rest[start..=end]),
        }
        rest = &rest[end + 1..];
    }
    (first, sb.trim().to_string())
}

pub fn parse_lrc(lrc: &str) -> Vec<LyricLine> {
    let mut out = Vec::new();
    for raw in lrc.split('\n') {
        let raw = raw.trim();
        let mut times: Vec<f64> = Vec::new();
        let mut rest = raw;
        while rest.starts_with('[') {
            let Some(end) = rest.find(']') else { break };
            let tag = &rest[1..end];
            rest = &rest[end + 1..];
            let Some(colon) = tag.find(':') else { break };
            let Ok(min) = go_float(&tag[..colon]) else { break };
            let (sec, frac) = match tag.find('.') {
                Some(dot) if dot > colon => {
                    let sec = go_float(&tag[colon + 1..dot]).unwrap_or(0.0);
                    let frac_str = &tag[dot + 1..];
                    let mut frac = go_float(frac_str).unwrap_or(0.0);
                    if frac_str.len() == 3 { frac /= 10.0; }
                    (sec, frac)
                }
                _ => (go_float(&tag[colon + 1..]).unwrap_or(0.0), 0.0),
            };
            times.push(min * 60.0 + sec + frac / 100.0);
        }
        let mut text = rest.trim().to_string();
        if text.contains('<') {
            let (t, cleaned) = strip_inline_tags(&text);
            text = cleaned;
            if times.is_empty() && t >= 0.0 { times.push(t); }
        }
        if text.is_empty() || times.is_empty() { continue; }
        for t in times { out.push(LyricLine { time: t, text: text.clone() }); }
    }
    // Go uses sort.Slice (unstable pdqsort); its order for equal times is observable.
    gosort::sort_slice(&mut out, |a, b| a.time < b.time);
    out
}

fn path_ext_stripped(p: &str) -> String {
    // filepath.Ext: from the last '.' after the last '/'
    let base_start = p.rfind('/').map(|i| i + 1).unwrap_or(0);
    match p[base_start..].rfind('.') { Some(i) => p[..base_start + i].to_string(), None => p.to_string() }
}

pub async fn fetch_sidecar(file_path: &str, lyrics_dir: &std::path::Path, id: &str) -> Option<LyricsResp> {
    for p in [lyrics_dir.join(format!("{id}.lrc")), format!("{}.lrc", path_ext_stripped(file_path)).into()] {
        if let Ok(data) = tokio::fs::read(&p).await {
            let s = String::from_utf8_lossy(&data).into_owned();
            return Some(LyricsResp { synced: Some(parse_lrc(&s)), plain: s, source: "sidecar".into() });
        }
    }
    None
}

/// dhowden/tag semantics: only Vorbis comments (FLAC / Ogg) yield lyrics — key "lyrics"
/// matched case-insensitively, last value wins. ID3 USLT is a struct there (skipped) and
/// the MP4 "©lyr" lookup never matches dhowden's raw atom key, so mp3/m4a give nothing.
pub async fn fetch_embedded(file_path: &str) -> Option<LyricsResp> {
    let fp = file_path.to_string();
    tokio::task::spawn_blocking(move || -> Option<LyricsResp> {
        use std::io::Read;
        let mut magic = [0u8; 4];
        std::fs::File::open(&fp).ok()?.read_exact(&mut magic).ok()?;
        if &magic != b"fLaC" && &magic != b"OggS" {
            return None;
        }
        use lofty::file::TaggedFileExt;
        let f = lofty::read_from_path(&fp).ok()?;
        let tag = f.tag(lofty::tag::TagType::VorbisComments)?;
        let mut last: Option<String> = None;
        for item in tag.items() {
            if let lofty::tag::ItemKey::Unknown(k) = item.key() {
                if k.eq_ignore_ascii_case("lyrics") { last = item.value().text().map(str::to_string); }
            } else if *item.key() == lofty::tag::ItemKey::Lyrics {
                last = item.value().text().map(str::to_string);
            }
        }
        let text = last?.trim().to_string();
        if text.is_empty() { return None; }
        Some(LyricsResp { synced: Some(parse_lrc(&text)), plain: text, source: "embedded".into() })
    })
    .await
    .ok()
    .flatten()
}

const UA_WIN: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36";

async fn fetch_lrclib(http: &reqwest::Client, title: &str, artist: &str, album: &str, dur: i64) -> Result<Option<LyricsResp>, String> {
    let mut q = vec![("track_name", title.to_string()), ("artist_name", artist.to_string()), ("album_name", album.to_string())];
    if dur > 0 { q.push(("duration", dur.to_string())); }
    let resp = http.get("https://lrclib.net/api/get").query(&q).timeout(Duration::from_secs(6)).send().await.map_err(|e| e.to_string())?;
    if resp.status().as_u16() == 404 { return Ok(None); }
    if resp.status().as_u16() != 200 { return Err(format!("lrclib status {}", resp.status().as_u16())); }
    #[derive(Deserialize, Default)]
    #[serde(default)]
    struct P { #[serde(rename = "syncedLyrics")] synced: Option<String>, #[serde(rename = "plainLyrics")] plain: Option<String>, instrumental: bool }
    let p: P = serde_json::from_slice(&resp.bytes().await.map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    if p.instrumental { return Ok(Some(LyricsResp { synced: None, plain: "[Instrumental]".into(), source: "lrclib".into() })); }
    let synced = p.synced.filter(|s| !s.is_empty()).map(|s| parse_lrc(&s));
    Ok(Some(LyricsResp { synced, plain: p.plain.unwrap_or_default(), source: "lrclib".into() }))
}

async fn fetch_netease(http: &reqwest::Client, title: &str, artist: &str) -> Result<Option<LyricsResp>, String> {
    let form = [("s", format!("{title} {artist}")), ("type", "1".into()), ("limit", "5".into()), ("offset", "0".into())];
    let r = http.post("https://music.163.com/api/search/get").form(&form)
        .header(header::USER_AGENT, "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
        .header(header::REFERER, "https://music.163.com").timeout(Duration::from_secs(8)).send().await.map_err(|e| e.to_string())?;
    let v: serde_json::Value = serde_json::from_slice(&r.bytes().await.map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    let Some(id) = v.pointer("/result/songs/0/id").and_then(|x| x.as_i64()) else { return Ok(None) };
    let r2 = http.get(format!("https://music.163.com/api/song/lyric?id={id}&lv=1&kv=1&tv=-1"))
        .header(header::USER_AGENT, UA_WIN).header(header::REFERER, "https://music.163.com").timeout(Duration::from_secs(8)).send().await.map_err(|e| e.to_string())?;
    let v2: serde_json::Value = serde_json::from_slice(&r2.bytes().await.map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    let lyr = v2.pointer("/lrc/lyric").and_then(|x| x.as_str()).unwrap_or("");
    if lyr.is_empty() { return Ok(None); }
    Ok(Some(LyricsResp { synced: Some(parse_lrc(lyr)), plain: lyr.to_string(), source: "netease".into() }))
}

fn strip_jsonp(b: &[u8]) -> &[u8] {
    let b = b.trim_ascii();
    if let Some(i) = b.iter().position(|c| *c == b'(').filter(|i| *i > 0 && *i < 40) {
        if let Some(j) = b.iter().rposition(|c| *c == b')').filter(|j| *j > i) { return b[i + 1..j].trim_ascii(); }
    }
    b
}

async fn fetch_qq(http: &reqwest::Client, title: &str, artist: &str) -> Result<Option<LyricsResp>, String> {
    let q = [("w", format!("{title} {artist}")), ("n", "5".into()), ("format", "json".into()), ("p", "1".into()), ("t", "0".into()), ("cr", "1".into()), ("new_json", "1".into())];
    let r = http.get("https://c.y.qq.com/soso/fcgi-bin/client_search_cp").query(&q)
        .header(header::REFERER, "https://y.qq.com").header(header::USER_AGENT, UA_WIN).timeout(Duration::from_secs(8)).send().await.map_err(|e| e.to_string())?;
    let body = r.bytes().await.map_err(|e| e.to_string())?;
    let Ok(v) = serde_json::from_slice::<serde_json::Value>(strip_jsonp(&body)) else { return Ok(None) };
    let Some(mid) = v.pointer("/data/song/list/0/songmid").and_then(|x| x.as_str()).map(str::to_string) else { return Ok(None) };
    let r2 = http.get(format!("https://c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg?songmid={mid}&format=json&nobase64=1"))
        .header(header::REFERER, "https://y.qq.com").header(header::USER_AGENT, UA_WIN).timeout(Duration::from_secs(8)).send().await.map_err(|e| e.to_string())?;
    let body2 = r2.bytes().await.map_err(|e| e.to_string())?;
    let Ok(v2) = serde_json::from_slice::<serde_json::Value>(strip_jsonp(&body2)) else { return Ok(None) };
    let lyr = v2.get("lyric").and_then(|x| x.as_str()).unwrap_or("");
    if lyr.is_empty() { return Ok(None); }
    Ok(Some(LyricsResp { synced: Some(parse_lrc(lyr)), plain: lyr.to_string(), source: "qqmusic".into() }))
}

static MXM_TOKEN: tokio::sync::Mutex<Option<(String, std::time::Instant)>> = tokio::sync::Mutex::const_new(None);

async fn mxm_sign(http: &reqwest::Client, url: String) -> Result<String, String> {
    let mut g = MXM_TOKEN.lock().await;
    if let Some((t, at)) = g.as_ref().filter(|(_, at)| at.elapsed() < Duration::from_secs(20 * 3600)) {
        let _ = at;
        return Ok(format!("{url}&usertoken={}", urlencoding::encode(t)));
    }
    let r = http.get("https://apic-desktop.musixmatch.com/ws/1.1/token.get?app_id=web-desktop-app-v1.0").timeout(Duration::from_secs(8)).send().await.map_err(|e| e.to_string())?;
    let v: serde_json::Value = serde_json::from_slice(&r.bytes().await.map_err(|e| e.to_string())?).map_err(|e| e.to_string())?;
    let t = v.pointer("/message/body/user_token").and_then(|x| x.as_str()).unwrap_or("").to_string();
    if t.is_empty() { return Err("musixmatch: token not found in response".into()); }
    *g = Some((t.clone(), std::time::Instant::now()));
    Ok(format!("{url}&usertoken={}", urlencoding::encode(&t)))
}

async fn fetch_mxm(http: &reqwest::Client, title: &str, artist: &str, dur: i64) -> Result<Option<LyricsResp>, String> {
    let ua = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/113.0.0.0 Safari/537.36";
    let enc = |pairs: &[(&str, String)]| pairs.iter().map(|(k, v)| format!("{k}={}", urlencoding::encode(v))).collect::<Vec<_>>().join("&");
    let get = |u: String| async move {
        let r = http.get(u).header(header::USER_AGENT, ua).timeout(Duration::from_secs(8)).send().await.map_err(|e| e.to_string())?;
        r.bytes().await.map_err(|e| e.to_string())
    };
    let ok = |v: &serde_json::Value| v.pointer("/message/header/status_code").and_then(|x| x.as_i64()) == Some(200);
    let mut sq = vec![("app_id", "web-desktop-app-v1.0".to_string()), ("format", "json".into()), ("q", format!("{title} {artist}")), ("f_has_lyrics", "true".into()), ("page_size", "5".into()), ("page", "1".into())];
    sq.sort_by(|a, b| a.0.cmp(b.0)); // url.Values.Encode sorts keys
    let body = get(mxm_sign(http, format!("https://apic-desktop.musixmatch.com/ws/1.1/track.search?{}", enc(&sq))).await?).await?;
    let Ok(v) = serde_json::from_slice::<serde_json::Value>(&body) else { return Ok(None) };
    if !ok(&v) { return Ok(None); }
    let Some(track_id) = v.pointer("/message/body/track_list/0/track/track_id").and_then(|x| x.as_i64()) else { return Ok(None) };
    let mut rq = vec![("app_id", "web-desktop-app-v1.0".to_string()), ("format", "json".into()), ("track_id", track_id.to_string())];
    if dur > 0 { rq.push(("f_richsync_length", dur.to_string())); rq.push(("f_richsync_length_max_deviation", "10".into())); }
    rq.sort_by(|a, b| a.0.cmp(b.0));
    let body2 = get(mxm_sign(http, format!("https://apic-desktop.musixmatch.com/ws/1.1/track.richsync.get?{}", enc(&rq))).await?).await?;
    if let Ok(v2) = serde_json::from_slice::<serde_json::Value>(&body2) {
        let rb = v2.pointer("/message/body/richsync/richsync_body").and_then(|x| x.as_str()).unwrap_or("");
        if ok(&v2) && !rb.is_empty() {
            #[derive(Deserialize)]
            struct L { #[serde(default)] ts: f64, #[serde(default)] x: String }
            if let Ok(lines) = serde_json::from_str::<Vec<L>>(rb) {
                let mut synced = Vec::new();
                let mut pb = String::new();
                for l in lines.into_iter().filter(|l| !l.x.is_empty()) { pb.push_str(&l.x); pb.push('\n'); synced.push(LyricLine { time: l.ts, text: l.x }); }
                if !synced.is_empty() { return Ok(Some(LyricsResp { synced: Some(synced), plain: pb.trim().to_string(), source: "musixmatch".into() })); }
            }
        }
    }
    let lq = [("app_id", "web-desktop-app-v1.0".to_string()), ("format", "json".into()), ("track_id", track_id.to_string())];
    let body3 = get(mxm_sign(http, format!("https://apic-desktop.musixmatch.com/ws/1.1/track.lyrics.get?{}", enc(&lq))).await?).await?;
    let Ok(v3) = serde_json::from_slice::<serde_json::Value>(&body3) else { return Ok(None) };
    if !ok(&v3) { return Ok(None); }
    let mut plain = v3.pointer("/message/body/lyrics/lyrics_body").and_then(|x| x.as_str()).unwrap_or("").trim().to_string();
    if plain.is_empty() { return Ok(None); }
    if let Some(i) = plain.find("\n****").filter(|i| *i > 0) { plain = plain[..i].trim().to_string(); }
    Ok(Some(LyricsResp { synced: None, plain, source: "musixmatch".into() }))
}

async fn fetch_online(http: &reqwest::Client, title: &str, artist: &str, album: &str, dur: i64) -> (Vec<LyricsResp>, Vec<SourceInfo>) {
    let (a, b, c, d) = tokio::join!(
        fetch_lrclib(http, title, artist, album, dur),
        fetch_netease(http, title, artist),
        fetch_qq(http, title, artist),
        fetch_mxm(http, title, artist, dur)
    );
    let mut online = Vec::new();
    let mut info = Vec::new();
    for (name, r) in [("lrclib", a), ("netease", b), ("qqmusic", c), ("musixmatch", d)] {
        match r {
            Ok(Some(l)) if l.synced.as_ref().is_some_and(|s| !s.is_empty()) || !l.plain.is_empty() => {
                info.push(SourceInfo::found(name, l.synced.as_ref().map_or(0, Vec::len)));
                online.push(l);
            }
            Err(e) => info.push(SourceInfo { source: name.into(), found: false, lines: 0, err: e }),
            _ => info.push(SourceInfo::missing(name)),
        }
    }
    (online, info)
}

struct Meta { file_path: String, title: String, artist: String, album: String, duration_s: i64 }

async fn track_meta(s: &AppState, id: &str) -> Result<Option<Meta>, sqlx::Error> {
    let row: Option<(String, String, String, String, i32)> = sqlx::query_as(
        "SELECT t.file_path, t.title, ar.name, al.title, COALESCE(t.duration_s, 0)
         FROM tracks t JOIN albums al ON al.id = t.album_id JOIN artists ar ON ar.id = al.artist_id WHERE t.id = $1",
    ).bind(id).fetch_optional(&s.db).await?;
    Ok(row.map(|(f, t, ar, al, d)| Meta { file_path: f, title: t, artist: ar, album: al, duration_s: d as i64 }))
}

async fn get_cached(s: &AppState, id: &str) -> String {
    sqlx::query_scalar::<_, String>("SELECT results FROM lyrics_cache WHERE track_id = $1").bind(id).fetch_optional(&s.db).await.ok().flatten().unwrap_or_default()
}

async fn set_cached(s: &AppState, id: &str, data: &str) {
    let _ = sqlx::query(
        "INSERT INTO lyrics_cache (track_id, results, fetched_at) VALUES ($1, $2, EXTRACT(EPOCH FROM NOW())::INTEGER)
         ON CONFLICT(track_id) DO UPDATE SET results = EXCLUDED.results, fetched_at = EXTRACT(EPOCH FROM NOW())::INTEGER",
    ).bind(id).bind(data).execute(&s.db).await;
}

async fn delete_cached(s: &AppState, id: &str) {
    let _ = sqlx::query("DELETE FROM lyrics_cache WHERE track_id = $1").bind(id).execute(&s.db).await;
}

/// GET/POST/DELETE /api/lyrics/{id}
pub async fn lyrics(
    State(s): State<AppState>, ConnectInfo(peer): ConnectInfo<SocketAddr>, method: Method, h: HeaderMap, Path(id): Path<String>, body: Bytes,
) -> Response {
    if !HEX_ID.is_match(&id) { return error::not_found(); }
    if method == Method::POST || method == Method::DELETE {
        if let Some(r) = owner::reject(&owner::check(&h, Some(peer)).await) { return r; }
    }
    let meta = match track_meta(&s, &id).await {
        Err(e) => return error::http_error(StatusCode::INTERNAL_SERVER_ERROR, &e.to_string()),
        Ok(None) => return error::not_found(),
        Ok(Some(m)) => m,
    };
    if method == Method::POST { return save(&s, &id, &meta.file_path, &body).await; }
    if method == Method::DELETE { delete_cached(&s, &id).await; return StatusCode::NO_CONTENT.into_response(); }

    let mut results = Vec::new();
    let mut sources = Vec::new();
    let mut from_cache = false;
    match fetch_embedded(&meta.file_path).await {
        Some(e) => { sources.push(SourceInfo::found("embedded", e.synced.as_ref().map_or(0, Vec::len))); results.push(e); }
        None => sources.push(SourceInfo::missing("embedded")),
    }
    match fetch_sidecar(&meta.file_path, &s.cfg.lyrics_dir, &id).await {
        Some(sc) => { sources.push(SourceInfo::found("sidecar", sc.synced.as_ref().map_or(0, Vec::len))); results.push(sc); }
        None => sources.push(SourceInfo::missing("sidecar")),
    }
    let cached = get_cached(&s, &id).await;
    if !cached.is_empty() {
        if let Ok(list) = serde_json::from_str::<Option<Vec<LyricsResp>>>(&cached) {
            let list = list.unwrap_or_default();
            from_cache = true;
            let found: HashSet<String> = list.iter().map(|c| c.source.clone()).collect();
            for c in &list { sources.push(SourceInfo::found(&c.source, c.synced.as_ref().map_or(0, Vec::len))); }
            for name in ["lrclib", "netease", "qqmusic", "musixmatch"] {
                if !found.contains(name) { sources.push(SourceInfo::missing(name)); }
            }
            results.extend(list);
        }
    } else {
        let (online, info) = fetch_online(&s.http, &meta.title, &meta.artist, &meta.album, meta.duration_s).await;
        sources.extend(info);
        set_cached(&s, &id, &String::from_utf8(json::encode_compact(&online)).unwrap()).await;
        results.extend(online);
    }
    json::ok_typed(None, "application/json", &MultiResp { results, sources, cached: from_cache })
}

async fn save(s: &AppState, id: &str, file_path: &str, body: &[u8]) -> Response {
    #[derive(Deserialize, Default)]
    #[serde(default)]
    struct B { lrc: String }
    let b: B = match serde_json::Deserializer::from_slice(body).into_iter::<B>().next() { Some(Ok(b)) => b, _ => B::default() };
    if b.lrc.is_empty() { return error::http_error(StatusCode::BAD_REQUEST, "invalid body"); }
    let emb = write_embedded(file_path, &b.lrc).await;
    if let Err(e) = &emb { tracing::warn!("embedded write failed ({file_path}): {e}"); }
    let lrc_path = s.cfg.lyrics_dir.join(format!("{id}.lrc"));
    let side = tokio::fs::write(&lrc_path, b.lrc.as_bytes()).await;
    if let Err(e) = &side { tracing::warn!("sidecar write failed ({}): {e}", lrc_path.display()); }
    if emb.is_err() && side.is_err() {
        return error::http_error(StatusCode::INTERNAL_SERVER_ERROR, "failed to write lyrics to both embedded tag and .lrc");
    }
    delete_cached(s, id).await;
    StatusCode::NO_CONTENT.into_response()
}

async fn write_embedded(file_path: &str, lrc: &str) -> Result<(), String> {
    let p = std::path::Path::new(file_path);
    let ext = p.extension().map(|e| e.to_string_lossy().to_ascii_lowercase()).unwrap_or_default();
    if !matches!(ext.as_str(), "flac" | "mp3" | "ogg" | "m4a" | "aac") {
        return Err(format!("format .{ext} does not support embedded lyrics"));
    }
    let tmp = p.with_file_name(format!(".tmp_{}", p.file_name().unwrap().to_string_lossy()));
    let out = tokio::process::Command::new("ffmpeg").args(["-y", "-i", file_path, "-metadata", &format!("LYRICS={lrc}"), "-c", "copy"]).arg(&tmp).output().await.map_err(|e| e.to_string())?;
    if !out.status.success() {
        let _ = tokio::fs::remove_file(&tmp).await;
        return Err(format!("ffmpeg: {}: {}", out.status, String::from_utf8_lossy(&out.stderr).trim()));
    }
    if let Err(e) = tokio::fs::rename(&tmp, p).await { let _ = tokio::fs::remove_file(&tmp).await; return Err(e.to_string()); }
    Ok(())
}

async fn google_translate(http: &reqwest::Client, tl: &str, q: &str, timeout: u64) -> Result<Vec<serde_json::Value>, String> {
    let url = format!("https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl={}&dt=t&q={}", urlencoding::encode(tl), urlencoding::encode(q));
    let r = http.get(url).timeout(Duration::from_secs(timeout)).send().await.map_err(|e| e.to_string())?;
    let body = r.bytes().await.map_err(|e| e.to_string())?;
    serde_json::from_slice::<Vec<serde_json::Value>>(&body).map_err(|e| format!("parse: {e}"))
}

async fn translate_lines(http: &reqwest::Client, lines: &[String], lang: &str) -> Result<Option<Vec<String>>, String> {
    if lines.is_empty() { return Ok(None); }
    let raw = google_translate(http, lang, &lines.join("\n"), 15).await.map_err(|e| format!("translate {e}"))?;
    if raw.is_empty() { return Ok(Some(lines.to_vec())); }
    let segs = raw[0].as_array().ok_or("translate: unexpected shape")?;
    let mut sb = String::new();
    for seg in segs { if let Some(t) = seg.get(0).and_then(|x| x.as_str()) { sb.push_str(t); } }
    let tr: Vec<&str> = sb.split('\n').collect();
    Ok(Some((0..lines.len()).map(|i| tr.get(i).map(|t| t.trim().to_string()).unwrap_or_default()).collect()))
}

/// GET /api/lyrics/detect-language?text=
pub async fn detect_language(State(s): State<AppState>, Query(q): Query<HashMap<String, String>>) -> Response {
    let text = q.get("text").map(|t| t.trim().to_string()).unwrap_or_default();
    if text.is_empty() { return error::http_error(StatusCode::BAD_REQUEST, "text required"); }
    let raw = match google_translate(&s.http, "vi", &text, 10).await {
        Ok(r) => r,
        Err(e) => return error::http_error(StatusCode::BAD_GATEWAY, &format!("detect {e}")),
    };
    if raw.len() < 3 { return error::http_error(StatusCode::BAD_GATEWAY, "detect: unexpected response shape"); }
    let Some(lang) = raw[2].as_str() else { return error::http_error(StatusCode::BAD_GATEWAY, "detect: unexpected response shape") };
    let confidence = raw.get(6).and_then(|v| v.as_f64()).unwrap_or(0.0);
    #[derive(Serialize)]
    struct D<'a> { confidence: f64, lang: &'a str } // map[string]any → sorted keys
    json::ok(None, &D { confidence, lang })
}

/// The lyrics a translation is made from: the source the client shows (?source=),
/// else sidecar > embedded > first synced online result.
async fn translation_source(s: &AppState, id: &str, file_path: &str, want: &str) -> (Vec<LyricLine>, String) {
    let side = || async { fetch_sidecar(file_path, &s.cfg.lyrics_dir, id).await.and_then(|r| r.synced).unwrap_or_default() };
    let emb = || async { fetch_embedded(file_path).await.and_then(|r| r.synced).unwrap_or_default() };
    let online = |name: String| async move {
        let c = get_cached(s, id).await;
        let list: Vec<LyricsResp> = serde_json::from_str::<Option<Vec<LyricsResp>>>(&c).ok().flatten().unwrap_or_default();
        list.into_iter().find(|r| r.synced.as_ref().is_some_and(|v| !v.is_empty()) && (name.is_empty() || r.source == name))
            .map(|r| (r.synced.unwrap(), r.source)).unwrap_or_default()
    };
    match want {
        "" => {}
        "sidecar" => { let v = side().await; if !v.is_empty() { return (v, want.into()); } }
        "embedded" => { let v = emb().await; if !v.is_empty() { return (v, want.into()); } }
        other => { let (v, src) = online(other.to_string()).await; if !v.is_empty() { return (v, src); } }
    }
    let v = side().await;
    if !v.is_empty() { return (v, "sidecar".into()); }
    let v = emb().await;
    if !v.is_empty() { return (v, "embedded".into()); }
    online(String::new()).await
}

/// GET /api/lyrics/{id}/translate?lang=&source=
pub async fn translate(State(s): State<AppState>, Path(id): Path<String>, Query(q): Query<HashMap<String, String>>) -> Response {
    if !HEX_ID.is_match(&id) { return error::not_found(); }
    let lang = q.get("lang").filter(|l| !l.is_empty()).cloned().unwrap_or_else(|| "vi".into());
    let Ok(Some(meta)) = track_meta(&s, &id).await else { return error::not_found() };
    let (synced, source) = translation_source(&s, &id, &meta.file_path, q.get("source").map(String::as_str).unwrap_or("")).await;
    if synced.is_empty() { return error::http_error(StatusCode::NOT_FOUND, "no synced lyrics available"); }
    let mut orig: Vec<String> = Vec::new();
    let mut seen = HashSet::new();
    for (i, l) in synced.iter().enumerate() {
        let t = l.text.trim().to_string();
        if (i > 0 && l.time == synced[i - 1].time) || t.is_empty() || seen.contains(&t) { continue; }
        seen.insert(t.clone());
        orig.push(t);
    }
    #[derive(Deserialize, Default)]
    #[serde(default)]
    struct C { lines: Option<Vec<String>>, orig: Option<Vec<String>> }
    let cached_json: String = sqlx::query_scalar("SELECT lines_json FROM lyrics_translations WHERE track_id=$1 AND lang=$2")
        .bind(&id).bind(&lang).fetch_optional(&s.db).await.ok().flatten().unwrap_or_default();
    let mut translated: Option<Vec<String>> = None;
    if !cached_json.is_empty() {
        if let Ok(c) = serde_json::from_str::<C>(&cached_json) {
            let (cl, co) = (c.lines, c.orig.unwrap_or_default());
            if co == orig && cl.as_ref().map_or(0, Vec::len) == orig.len() { translated = Some(cl.unwrap_or_default()); }
        }
    }
    let fresh = translated.is_none();
    if fresh {
        match translate_lines(&s.http, &orig, &lang).await {
            Ok(t) => translated = t,
            Err(e) => return error::http_error(StatusCode::BAD_GATEWAY, &e),
        }
    }
    #[derive(Serialize)]
    struct Out<'a> { lines: &'a Option<Vec<String>>, orig: &'a Vec<String>, source: &'a str }
    let b = json::encode_compact(&Out { lines: &translated, orig: &orig, source: &source });
    if fresh {
        let _ = sqlx::query("INSERT INTO lyrics_translations(track_id,lang,lines_json) VALUES($1,$2,$3) ON CONFLICT(track_id,lang) DO UPDATE SET lines_json=excluded.lines_json")
            .bind(&id).bind(&lang).bind(String::from_utf8_lossy(&b).as_ref()).execute(&s.db).await;
    }
    let mut res = b.into_response();
    res.headers_mut().insert(header::CONTENT_TYPE, HeaderValue::from_static("application/json"));
    res
}
