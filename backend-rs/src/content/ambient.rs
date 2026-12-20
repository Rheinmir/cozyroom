//! Ambient sounds (rain, ocean...) from AMBIENT_SOUNDS_DIR (default ./sounds/ambient).
use crate::{error, json, serve_file::serve_file};
use axum::extract::Path;
use axum::http::{HeaderMap, Method};
use axum::response::Response;
use serde::Serialize;

const EXTS: [&str; 5] = ["m4a", "mp3", "ogg", "wav", "aac"];

fn dir() -> std::path::PathBuf {
    std::env::var("AMBIENT_SOUNDS_DIR").ok().filter(|d| !d.is_empty()).unwrap_or_else(|| "./sounds/ambient".into()).into()
}

#[derive(Serialize)]
struct Item { name: String, label: String }

pub async fn list() -> Response {
    let mut names: Vec<String> = match std::fs::read_dir(dir()) {
        Ok(rd) => rd.filter_map(|e| e.ok()).filter(|e| e.file_type().map(|t| !t.is_dir()).unwrap_or(false)).map(|e| e.file_name().to_string_lossy().into_owned()).collect(),
        Err(_) => vec![],
    };
    names.sort(); // os.ReadDir returns entries sorted by filename
    let items: Vec<Item> = names.into_iter().filter_map(|n| {
        let (base, ext) = n.rsplit_once('.')?;
        if !EXTS.contains(&ext.to_ascii_lowercase().as_str()) { return None; }
        let label = match base { "ocean" => "Ocean", "rain" => "Rain", "stream" => "Stream", "night" => "Night", "fire" => "Fire", other => other }.to_string();
        Some(Item { name: base.to_string(), label })
    }).collect();
    json::ok(Some("public, max-age=60"), &items)
}

pub async fn serve(method: Method, req: HeaderMap, Path(name): Path<String>) -> Response {
    if !name.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_') { return error::not_found(); }
    let d = dir();
    for ext in EXTS {
        let p = d.join(format!("{name}.{ext}"));
        if p.exists() { return serve_file(&method, &req, &p, HeaderMap::new()).await; }
    }
    error::not_found()
}
