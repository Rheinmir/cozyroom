//! Content-Type the way Go's net/http picks it: mime.TypeByExtension (Go 1.27 builtin
//! table — the Go image ships no /etc/mime.types), else http.DetectContentType sniffing.

pub fn by_extension(name: &str) -> Option<&'static str> {
    let ext = name.rsplit_once('.').map(|(_, e)| e.to_ascii_lowercase())?;
    Some(match ext.as_str() {
        "avif" => "image/avif",
        "css" => "text/css; charset=utf-8",
        "flac" => "audio/flac",
        "gif" => "image/gif",
        "htm" | "html" => "text/html; charset=utf-8",
        "jpeg" | "jpg" => "image/jpeg",
        "js" | "mjs" => "text/javascript; charset=utf-8",
        "json" => "application/json",
        "m4a" => "audio/mp4",
        "mp3" => "audio/mpeg",
        "mp4" => "video/mp4",
        "oga" | "ogg" | "opus" => "audio/ogg",
        "ogv" => "video/ogg",
        "pdf" => "application/pdf",
        "png" => "image/png",
        "svg" => "image/svg+xml",
        "txt" => "text/plain; charset=utf-8",
        "vtt" => "text/vtt; charset=utf-8",
        "wasm" => "application/wasm",
        "wav" => "audio/wav",
        "webm" => "video/webm",
        "webp" => "image/webp",
        "xml" => "text/xml; charset=utf-8",
        "zip" => "application/zip",
        _ => return None,
    })
}

fn is_ws(b: u8) -> bool {
    matches!(b, b'\t' | b'\n' | 0x0c | b'\r' | b' ')
}

fn masked(data: &[u8], mask: &[u8], pat: &[u8]) -> bool {
    data.len() >= pat.len() && pat.iter().zip(mask).zip(data).all(|((p, m), d)| d & m == *p)
}

fn html_sig(data: &[u8], tag: &[u8]) -> bool {
    let d: &[u8] = &data[data.iter().position(|b| !is_ws(*b)).unwrap_or(data.len())..];
    if d.len() < tag.len() + 1 {
        return false;
    }
    if !d[..tag.len()].iter().zip(tag).all(|(a, b)| a.to_ascii_uppercase() == *b) {
        return false;
    }
    matches!(d[tag.len()], b' ' | b'>')
}

fn mp4_sig(d: &[u8]) -> bool {
    if d.len() < 12 {
        return false;
    }
    let box_size = u32::from_be_bytes([d[0], d[1], d[2], d[3]]) as usize;
    if d.len() < box_size || box_size % 4 != 0 || &d[4..8] != b"ftyp" {
        return false;
    }
    let mut st = 8;
    while st < box_size {
        if st == 12 {
            st += 4;
            continue;
        }
        if d.len() >= st + 3 && &d[st..st + 3] == b"mp4" {
            return true;
        }
        st += 4;
    }
    false
}

/// Port of Go's http.DetectContentType (first 512 bytes).
pub fn sniff(data: &[u8]) -> &'static str {
    let data = &data[..data.len().min(512)];
    let first_non_ws = data.iter().position(|b| !is_ws(*b)).unwrap_or(data.len());
    let tags: [&[u8]; 17] = [
        b"<!DOCTYPE HTML", b"<HTML", b"<HEAD", b"<SCRIPT", b"<IFRAME", b"<H1", b"<DIV", b"<FONT", b"<TABLE", b"<A",
        b"<STYLE", b"<TITLE", b"<B", b"<BODY", b"<BR", b"<P", b"<!--",
    ];
    if tags.iter().any(|t| html_sig(data, t)) {
        return "text/html; charset=utf-8";
    }
    if data[first_non_ws..].starts_with(b"<?xml") {
        return "text/xml; charset=utf-8";
    }
    let exact: [(&[u8], &str); 21] = [
        (b"%PDF-", "application/pdf"),
        (b"%!PS-Adobe-", "application/postscript"),
        (b"\xFE\xFF", "text/plain; charset=utf-16be"),
        (b"\xFF\xFE", "text/plain; charset=utf-16le"),
        (b"\xEF\xBB\xBF", "text/plain; charset=utf-8"),
        (b"\x00\x00\x01\x00", "image/x-icon"),
        (b"\x00\x00\x02\x00", "image/x-icon"),
        (b"BM", "image/bmp"),
        (b"GIF87a", "image/gif"),
        (b"GIF89a", "image/gif"),
        (b"\x89PNG\x0D\x0A\x1A\x0A", "image/png"),
        (b"\xFF\xD8\xFF", "image/jpeg"),
        (b".snd", "audio/basic"),
        (b"OggS\x00", "application/ogg"),
        (b"MThd\x00\x00\x00\x06", "audio/midi"),
        (b"ID3", "audio/mpeg"),
        (b"\x1A\x45\xDF\xA3", "video/webm"),
        (b"\x52\x61\x72\x20\x1A\x07\x00", "application/x-rar-compressed"),
        (b"\x52\x61\x72\x21\x1A\x07\x01\x00", "application/x-rar-compressed"),
        (b"\x00\x61\x73\x6D", "application/wasm"),
        (b"\x1F\x8B\x08", "application/x-gzip"),
    ];
    let ff = [0xFFu8; 16];
    let checks: [(&[u8], &[u8], &str); 5] = [
        (b"RIFF\x00\x00\x00\x00WEBPVP", &[0xFF, 0xFF, 0xFF, 0xFF, 0, 0, 0, 0, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF], "image/webp"),
        (b"FORM\x00\x00\x00\x00AIFF", &[0xFF, 0xFF, 0xFF, 0xFF, 0, 0, 0, 0, 0xFF, 0xFF, 0xFF, 0xFF], "audio/aiff"),
        (b"RIFF\x00\x00\x00\x00WAVE", &[0xFF, 0xFF, 0xFF, 0xFF, 0, 0, 0, 0, 0xFF, 0xFF, 0xFF, 0xFF], "audio/wave"),
        (b"RIFF\x00\x00\x00\x00AVI ", &[0xFF, 0xFF, 0xFF, 0xFF, 0, 0, 0, 0, 0xFF, 0xFF, 0xFF, 0xFF], "video/avi"),
        (b"PK\x03\x04", &ff[..4], "application/zip"),
    ];
    // Go evaluates its signature list in a fixed order; this follows it closely enough for
    // the media this app serves (exact prefixes before masked RIFF/FORM, then mp4, then text).
    for (sig, ct) in exact.iter().take(13) {
        if data.starts_with(sig) {
            return ct;
        }
    }
    for (pat, mask, ct) in checks.iter().take(4) {
        if masked(data, mask, pat) {
            return ct;
        }
    }
    for (sig, ct) in exact.iter().skip(13) {
        if data.starts_with(sig) {
            return ct;
        }
    }
    if mp4_sig(data) {
        return "video/mp4";
    }
    if masked(data, checks[4].1, checks[4].0) {
        return checks[4].2;
    }
    let binary = data[first_non_ws..].iter().any(|&b| b <= 0x08 || b == 0x0B || (0x0E..=0x1A).contains(&b) || (0x1C..=0x1F).contains(&b));
    if binary { "application/octet-stream" } else { "text/plain; charset=utf-8" }
}
