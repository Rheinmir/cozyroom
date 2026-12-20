//! JSON responses byte-compatible with Go's `json.NewEncoder(w).Encode(v)`:
//! same escaping of `<`, `>`, `&`, U+2028 and U+2029, and a trailing newline.
use axum::http::{HeaderValue, StatusCode, header};
use axum::response::{IntoResponse, Response};
use serde::Serialize;
use serde_json::ser::{CharEscape, Formatter, Serializer};
use std::io::{self, Write};

struct GoFormatter;

/// strconv.AppendFloat(f, 'f' or 'e', -1, 64) the way encoding/json uses it:
/// shortest round-trip digits, no trailing ".0", exponent form below 1e-6 or from 1e21,
/// and "e-07" shortened to "e-7".
pub fn go_float(f: f64) -> String {
    let a = f.abs();
    if a != 0.0 && (a < 1e-6 || a >= 1e21) {
        let s = format!("{f:e}"); // e.g. "1e-7", "1.5e21"
        let (mant, exp) = s.split_once('e').unwrap();
        let exp: i32 = exp.parse().unwrap();
        let sign = if exp < 0 { '-' } else { '+' };
        let e = exp.abs();
        return if e < 10 && exp < 0 { format!("{mant}e{sign}{e}") } else { format!("{mant}e{sign}{e:02}") };
    }
    let s = format!("{f}");
    s
}

impl Formatter for GoFormatter {
    fn write_f64<W: ?Sized + Write>(&mut self, w: &mut W, value: f64) -> io::Result<()> {
        w.write_all(go_float(value).as_bytes())
    }

    fn write_f32<W: ?Sized + Write>(&mut self, w: &mut W, value: f32) -> io::Result<()> {
        w.write_all(go_float(value as f64).as_bytes())
    }

    fn write_string_fragment<W: ?Sized + Write>(&mut self, w: &mut W, fragment: &str) -> io::Result<()> {
        let mut start = 0;
        for (i, c) in fragment.char_indices() {
            let esc = match c {
                '<' => "\\u003c",
                '>' => "\\u003e",
                '&' => "\\u0026",
                '\u{2028}' => "\\u2028",
                '\u{2029}' => "\\u2029",
                _ => continue,
            };
            w.write_all(fragment[start..i].as_bytes())?;
            w.write_all(esc.as_bytes())?;
            start = i + c.len_utf8();
        }
        w.write_all(fragment[start..].as_bytes())
    }

    fn write_char_escape<W: ?Sized + Write>(&mut self, w: &mut W, e: CharEscape) -> io::Result<()> {
        // Go writes \b and \f as \u0008 / \u000c; the rest match serde_json.
        let s: &[u8] = match e {
            CharEscape::Quote => b"\\\"",
            CharEscape::ReverseSolidus => b"\\\\",
            CharEscape::Solidus => b"/",
            CharEscape::Backspace => b"\\u0008",
            CharEscape::FormFeed => b"\\u000c",
            CharEscape::LineFeed => b"\\n",
            CharEscape::CarriageReturn => b"\\r",
            CharEscape::Tab => b"\\t",
            CharEscape::AsciiControl(b) => {
                const HEX: &[u8; 16] = b"0123456789abcdef";
                return w.write_all(&[b'\\', b'u', b'0', b'0', HEX[(b >> 4) as usize], HEX[(b & 0xf) as usize]]);
            }
        };
        w.write_all(s)
    }
}

pub fn encode<T: Serialize + ?Sized>(v: &T) -> Vec<u8> {
    let mut buf = Vec::with_capacity(256);
    let mut ser = Serializer::with_formatter(&mut buf, GoFormatter);
    v.serialize(&mut ser).expect("serialize");
    buf.push(b'\n');
    buf
}

/// json.Marshal (no trailing newline), same escaping as `encode`.
pub fn encode_compact<T: Serialize + ?Sized>(v: &T) -> Vec<u8> {
    let mut b = encode(v);
    b.pop();
    b
}

/// Like `ok` but with an explicit Content-Type.
pub fn ok_typed<T: Serialize + ?Sized>(cache: Option<&'static str>, ct: &'static str, v: &T) -> Response {
    let mut r = ok(cache, v);
    r.headers_mut().insert(header::CONTENT_TYPE, HeaderValue::from_static(ct));
    r
}

/// 200 JSON response; `cache` sets Cache-Control when the Go handler did.
pub fn ok<T: Serialize + ?Sized>(cache: Option<&'static str>, v: &T) -> Response {
    let mut res = (StatusCode::OK, encode(v)).into_response();
    let h = res.headers_mut();
    if let Some(c) = cache {
        h.insert(header::CACHE_CONTROL, HeaderValue::from_static(c));
    }
    h.insert(header::CONTENT_TYPE, HeaderValue::from_static("application/json"));
    res
}

#[cfg(test)]
mod tests {
    use super::go_float;
    #[test]
    fn floats_like_go() {
        for (f, want) in [(0.0, "0"), (42.5, "42.5"), (1.0, "1"), (-3.0, "-3"), (0.1, "0.1"), (1e-7, "1e-7"),
                          (1.5e-10, "1.5e-10"), (1e21, "1e+21"), (123456789.0, "123456789"), (42.099998474121094, "42.099998474121094")] {
            assert_eq!(go_float(f), want, "{f}");
        }
    }
}
