---
type: draft
title: 191226-rust-backend-rewrite-be-PLAN-2
status: done
timestamp: 2026-12-20
task:
---

# Rust backend rewrite — PLAN 2 (T5: stream, video, ảnh bìa, tiến độ phát)

**Goal:** Backend Rust phục vụ toàn bộ nhóm media với hành vi giống Go: ảnh bìa (kèm resize), stream nhạc (Range, transcode 320k và lossless-clean có cache), video (danh sách, stream, chuyển hướng thông minh, poster, trickplay, HLS) và tiến độ phát.
**Architecture:** Một module `serve_file` tái hiện `http.ServeFile`/`http.ServeContent` của Go (Range một đoạn, 304 theo `If-Modified-Since`, `Last-Modified`, `Accept-Ranges`, Content-Type theo đuôi file hoặc dò nội dung) và stream file theo khúc (không nạp cả file vào RAM). ffmpeg chạy làm tiến trình con, đầu ra vừa gửi cho client vừa ghi `.tmp` rồi đổi tên thành cache; mỗi khoá cache chỉ một lần encode (singleflight).
**Tech stack:** như PLAN 1 + `tokio::process`, `tokio-util` (ReaderStream), `image` (JPEG decode/resize/encode), `httpdate`.
**SPEC nguồn:** `wiki/sources/draft/191226-rust-backend-rewrite-be.md` (duyệt 2026-12-19); PLAN 1 xong ở `d3f9eb3`.

## Origin
- **SPEC:** `wiki/sources/draft/191226-rust-backend-rewrite-be.md`
- **PLAN trước:** `wiki/sources/draft/191226-rust-backend-rewrite-be-PLAN.md`
- **Commit:** _(verify-before-commit điền)_

## Global constraints
Chép nguyên văn từ SPEC (xem PLAN 1, mục Global constraints, mục 1–8). Nhấn mạnh cho PLAN này:
- mục 1: không ghi DB production; mục 3: hợp đồng HTTP giữ nguyên (đặc biệt `Range`/`Content-Range`/`Accept-Ranges`/`Content-Type`); mục 7: **streaming không buffer** — không đọc cả file vào RAM.
- Không ghi vào bất kỳ file media nào của production: trong testenv mọi thư mục nguồn mount chỉ đọc, thư mục cache/sinh ra là thư mục tạm riêng của từng container.

## Phạm vi
15 route: `GET /api/covers/{id}`, `GET /api/track-covers/{id}`, `GET /api/artist-images/{id}`, `GET /stream/{id}`, `GET /api/videos`, `GET /stream-video/{id}`, `GET /api/videos/{id}/stream`, `GET /api/video-posters/{id}`, `GET /api/trickplay/{id}`, `GET /api/trickplay/{id}/sprite`, `GET /hls/{id}/{file}`, `GET /api/playback/progress/{type}/{id}`, `POST /api/playback/progress`, `POST /api/playback/error`; cộng tác vụ nền dọn cache transcode (`TRANSCODE_CACHE_MAX_MB`) và watcher HLS (giết ffmpeg kẹt > 3 giờ).
Chuyển sang PLAN khác: `POST /api/scan` → PLAN 7 (cùng scanner), `GET /api/ebook-covers/{id}` → PLAN 6, `GET /api/youtube/stream/{id}` → PLAN 3. Nhánh `yt:` của `/api/covers/{id}` (tải ảnh YouTube) làm ở đây nhưng không đối chiếu được trong testenv không Internet — kiểm bằng unit test.

## File structure
- Sửa `backend-rs/testenv/up.sh` — mount `/music`, `/films` chỉ đọc; thư mục tạm ghi được cho `covers/resized`, `transcode-cache`, `hls`, `trickplay`, `video-posters`.
- Sửa `backend-rs/testenv/build-dev.sh` + `dev.Dockerfile` — image dev = image Go (cùng ffmpeg) + binary Rust musl.
- Sửa `backend-rs/contract/harness.py` — luật `bin` (status + header + độ dài + sha256 thân), header so thêm `last-modified`, `x-quality`, `x-cache`, `location`, `content-length`; gửi header request (`Range`, `If-Modified-Since`, `User-Agent`).
- Tạo `backend-rs/contract/cases/media.json`.
- Tạo `backend-rs/src/serve_file.rs` — tái hiện ServeFile/ServeContent.
- Tạo `backend-rs/src/media/{mod.rs,images.rs,stream.rs,transcode.rs,video.rs,hls.rs,playback.rs}`.
- Sửa `backend-rs/src/main.rs` — cấu hình thư mục từ env (`COVERS_DIR`, `ARTIST_IMG_DIR`, `TRANSCODE_CACHE_DIR`, `HLS_DIR`, `TRICKPLAY_DIR`, `VIDEO_POSTER_DIR`, `TRANSCODE_CACHE_MAX_MB`), tác vụ nền.

### Task 1: testenv + corpus media
**Thoả:** FR-009 **Depends:** — **Verify:** `./run.sh compare go media` → `0 diff`
### Task 2: `serve_file` + ảnh bìa/ảnh nghệ sĩ/ảnh theo bài (resize 80/200/300/400/512, cache `resized/`)
**Thoả:** FR-001, FR-002 **Depends:** Task 1 **Verify:** `./run.sh diff media --only <cases ảnh>`
### Task 3: `/stream/{id}` — passthrough Range, `q=320`, `q=lossless-clean`, cache + singleflight + dọn cache
**Thoả:** FR-002, FR-003 **Depends:** Task 2 **Verify:** `./run.sh diff media --only <cases stream>`
### Task 4: video — danh sách, stream, smart redirect, poster, trickplay, HLS + watcher
**Thoả:** FR-001, FR-002 **Depends:** Task 2 **Verify:** `./run.sh diff media --only <cases video>`
### Task 5: tiến độ phát (get/set/error)
**Thoả:** FR-001, FR-005 **Depends:** Task 1 **Verify:** `./run.sh diff media` → `0 diff`

## Self-review
1. Phủ SPEC: T5 → Task 2–4; ảnh bìa (chuyển từ T4) → Task 2; FR-002/003 có task nhận.
2. Placeholder: không có; các luật so nhị phân và thư mục tạm khai rõ.
3. Tên: `serve_file`, `media::*`, `cases/media.json` thống nhất.

## Kết quả thi hành (2026-12-20)
- [x] **Task 1** — testenv: `/music`, `/films`, `covers`, `artist-images` mount chỉ đọc; thư mục tạm riêng mỗi container cho `covers/resized`, `artist-images/resized`, `transcode-cache`, `hls`, `trickplay`, `video-posters`; video mẫu 30 giây sinh bằng chính ffmpeg của image Go (`/testmedia`, dòng `videos` thêm qua `seed.sql` vào **hai bản sao**). `reset` dừng app trước khi khôi phục DB (goroutine trickplay của lượt trước từng ghi vào DB vừa khôi phục). Phát hiện: thư mục phim trên production (`/mnt/f/Films`) đang rỗng → 15 video trong DB đều trả "File not found" ở cả Go lẫn Rust.
- [x] **Task 2** — `serve_file.rs` (ServeFile/ServeContent: Range một đoạn, 416 `invalid range: failed to overlap` + `Content-Range: bytes */N`, 304 theo `If-Modified-Since`, `If-Range`, bỏ `Cache-Control` trên lỗi), `mime_go.rs` (bảng mime builtin của Go 1.27 — image Go không có `/etc/mime.types` — và port `http.DetectContentType`). Ảnh resize so bằng kích thước (encoder JPEG khác byte).
- [x] **Task 3** — `/stream`: passthrough, `q=320`, `q=lossless-clean`, cache `.tmp` → rename, singleflight theo khoá, ngắt client thì giết ffmpeg và xoá `.tmp`, dọn cache mỗi giờ.
- [x] **Task 4** — video: danh sách, stream (modtime 0 như Go), redirect thông minh (thân HTML như `http.Redirect`), poster, trickplay (nền), HLS (manager + watcher 3 giờ, chờ segment).
- [x] **Task 5** — tiến độ phát get/set/error (decode như `json.Decoder`: chỉ đọc giá trị JSON đầu). Sửa chung: số thực JSON theo định dạng Go (`0` thay vì `0.0`, `1e-7`, `1e+21`) — có unit test.
- **Đối chiếu**: `diff media` 62 case = **0 khác biệt 5/5 lượt**; `diff library` vẫn 0.
- **Hành vi động (chạy y hệt trên Go và Rust, kết quả giống nhau)**: 2 request `q=320` đồng thời khi cache trống → cả hai đủ 9.558.771 byte cùng hash, 1 file cache; client ngắt giữa chừng → không còn ffmpeg, không `.tmp`; trickplay nền xong, sprite PNG; `HEAD` không thân.
- **Không buffer (Global constraint 7)**: tải trọn file 556 MB, RSS Rust 3,7–4,0 MiB (Go ~10 MiB); thông lượng Rust 3,38 s vs Go 4,32 s.
- **SC-002 (TTFB, testenv, bản musl)**: `/stream` 2,38 ms vs Go 2,04 ms; `q=320` có cache 2,69 vs 2,28 — trong ngưỡng +20%.
- **Lệch đã ghi nhận**: Range nhiều đoạn (`multipart/byteranges`) trả cả file thay vì multipart (không client nào của app dùng); ảnh resize khác byte (cùng kích thước); khi chuyển runtime sang debian (PLAN 8) phải kiểm lại bảng mime và phiên bản ffmpeg.
- **Build**: `ring` (TLS của reqwest) cần C compiler cho musl — dùng `CC_x86_64_unknown_linux_musl=gcc`.
