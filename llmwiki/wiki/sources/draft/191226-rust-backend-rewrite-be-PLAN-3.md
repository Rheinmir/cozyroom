---
type: draft
title: 191226-rust-backend-rewrite-be-PLAN-3
status: done
timestamp: 2026-12-21
task:
---

# Rust backend rewrite — PLAN 3 (T6: lyrics, dịch, Last.fm, YouTube, trending, âm thanh nền)

**Goal:** Nhóm nội dung từ dịch vụ ngoài chạy bằng Rust, hành vi giống Go.
**Architecture:** module `content::{lyrics, lastfm, youtube, trending, ambient}`; module dùng chung `owner` (mật khẩu chủ + giới hạn thử sai) và `gosort` (port `sort.Slice` của Go).
**SPEC nguồn:** `wiki/sources/draft/191226-rust-backend-rewrite-be.md` (duyệt 2026-12-19).

## Origin
- **SPEC:** `wiki/sources/draft/191226-rust-backend-rewrite-be.md`
- **PLAN trước:** `wiki/sources/draft/191226-rust-backend-rewrite-be-PLAN-2.md`
- **Commit:** _(verify-before-commit điền)_

## Global constraints
Như PLAN 1 (mục 1–8, chép nguyên văn từ SPEC). Thêm: testenv không có Internet → đường gọi dịch vụ ngoài chỉ đối chiếu được nhánh lỗi; chuỗi lỗi mạng (`err`) khác chữ giữa Go và Rust nên bị bỏ qua khi so.

## Phạm vi
19 route: lyrics GET/POST/DELETE, translate, detect-language; Last.fm status/login/disconnect/now-playing/scrobble/backfill (GET+POST); YouTube search/channel/stream/update-tools; trending list/dates/history; ambient list/serve.
Chuyển sang PLAN 7: `POST /api/youtube/download` (dùng chung code index của scanner), `POST /api/trending/refresh` và `/enrich` (cùng việc với cron 12 giờ + làm giàu bằng AI).

## Kết quả thi hành (2026-12-21)
- [x] `owner.rs` — port `ownerpw.go`: so sánh hằng thời gian, khoá theo client (CF-Connecting-IP / X-Real-IP / địa chỉ kết nối) 10 lần/phút, 60 lần toàn cục, trễ 500 ms. Kiểm chạy thật song song Go/Rust: chuỗi 401×10 → 429 `Retry-After: 60`, client bị khoá nhập đúng vẫn 429, client khác vẫn vào được — **giống hệt**.
- [x] `gosort.rs` — port pdqsort của `sort.Slice` (không ổn định; thứ tự các dòng lời cùng mốc thời gian là hành vi quan sát được). Fixture 300 mảng do Go 1.27 sinh: **khớp 100%**.
- [x] lyrics — đọc lời nhúng theo đúng `dhowden/tag`: chỉ Vorbis comment (FLAC/Ogg), khoá `lyrics` không phân biệt hoa thường, giá trị cuối thắng; mp3/m4a không có lời nhúng (USLT là struct trong dhowden, khoá `©lyr` không khớp). LRC, thẻ từng chữ, sidecar, cache online, 4 nguồn online song song, lưu/xoá có mật khẩu, dịch theo nguồn (hành vi sau fix `161963a`), nhận diện ngôn ngữ.
- [x] Last.fm, YouTube (trừ download), trending (đọc), âm thanh nền.
- **Đối chiếu**: nhóm `content` 44 case **0 khác biệt 2/2 lượt**; library + media vẫn 0.
- **Toàn thư viện**: `GET /api/lyrics/{id}` cho **2938/2938 bài** (FLAC 2097, WAV 357, Opus 341, MP3 92, M4A 51) — **0 khác biệt** sau khi bật `serde_json` `float_roundtrip` (lần đầu 61 khác biệt, đều do đọc số thực từ cache JSON lệch 1 ulp, ví dụ `0.11599999999999999` → `0.116`).

## Phát hiện bảo mật có sẵn ở bản Go (Rust giữ nguyên để đối chiếu; đề xuất sửa riêng sau cutover)
1. Last.fm login/disconnect/scrobble/now-playing/backfill **không cần mật khẩu chủ** — ai vào được app cũng ngắt được Last.fm hoặc chạy backfill.
2. `POST /api/youtube/update-tools` (chạy `yt-dlp -U`) và `POST /api/youtube/download` **không cần mật khẩu chủ**.
3. Giới hạn thử mật khẩu khoá theo header `CF-Connecting-IP` / `X-Real-IP` — sau Cloudflare thì an toàn (CF ghi đè), nhưng gọi thẳng NodePort `:30080` có thể giả header để né khoá.
