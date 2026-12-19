---
type: draft
title: 191226-rust-backend-rewrite-be-PLAN
status: in-progress
timestamp: 2026-12-19
task:
---

# Rust backend rewrite — PLAN 1 (T1–T4: đối chiếu, môi trường test, khung Rust, thư viện nhạc)

**Goal:** Dựng được bộ máy "viết mù có máy kiểm": một môi trường test cô lập chạy song song backend Go (golden) và backend Rust trên hai bản sao DB, một bộ corpus ghi lại phản hồi thật của Go, và backend Rust đầu tiên qua 100% corpus của nhóm thư viện nhạc.
**Architecture:** Python 3 stdlib (không thêm dependency) ghi và so corpus qua HTTP; Docker chạy hai Postgres 16 khôi phục từ một `pg_dump` chỉ đọc của production, một container Go dùng đúng image đang chạy, một container Rust build từ `backend-rs/`. Rust: axum + tokio + sqlx, mỗi nhóm route một module.
**Tech stack:** Rust 1.100.1 (cargo 1.100.1), axum 0.8, tokio 1, sqlx 0.8 (postgres, runtime-tokio, không TLS), serde/serde_json 1, tracing 0.1; Python 3.10 stdlib; Docker 29; image `postgres:16-alpine` (đã có trên máy).
**SPEC nguồn:** `wiki/sources/draft/191226-rust-backend-rewrite-be.md` (owner duyệt 2026-12-19)

## Origin
- **SPEC:** `wiki/sources/draft/191226-rust-backend-rewrite-be.md`
- **Commit:** _(verify-before-commit điền)_

## Scope check (B03)
SPEC gồm nhiều hệ con độc lập (thư viện, stream/media, lyrics, dữ liệu ghi, AI/MCP, sách/truyện, tác vụ nền, migration, cutover). PLAN này chỉ gánh **T1, T2, T3, T4** — lát cắt tự chạy và tự chứng minh được quy trình. Mỗi nhóm còn lại sẽ có PLAN riêng, viết sau khi PLAN này xong vì chúng dùng lại `contract/` và `testenv/` sinh ra ở đây:
PLAN 2 = T5 + ảnh bìa (`covers`, `track-covers`, `artist-images`, chuyển từ T4 sang vì cùng bản chất phục vụ file), PLAN 3 = T6, PLAN 4 = T7, PLAN 5 = T8, PLAN 6 = T9, PLAN 7 = T10, PLAN 8 = T11 + T12.

## Global constraints
(chép nguyên văn từ SPEC)
1. **Không ghi vào DB production** — `CLAUDE.md`: "TUYỆT ĐỐI KHÔNG ĐƯỢC ĐỤNG VÀO DATABASE". Mọi phát triển và test đối chiếu chạy trên **bản sao Postgres 16 khôi phục từ dump**, không bao giờ trỏ Rust vào `postgres.cozyroom-k8s` trước cutover.
2. **Engine là PostgreSQL 16** — không dùng cú pháp CockroachDB ([[Prod DB is Postgres, not CockroachDB]]).
3. **Hợp đồng HTTP giữ nguyên từng byte có nghĩa**: cùng đường dẫn cũ (`/api/*`, `/stream/*`, `/stream-video/*`, `/hls/*`, `/mcp`, `/metrics`), cùng method, cùng status code, cùng tên trường JSON, cùng `cover_url` kiểu `/api/covers/...`, cùng header `Range`/`Content-Range`/`Accept-Ranges`/`Content-Type`. Frontend **không được sửa** để chiều backend mới.
4. **Xác thực giữ y hệt**: mật khẩu chủ đọc từ env `COZYROOM_OWNER_PASSWORD`, header `X-Owner-Password`, giới hạn số lần thử sai (`tooMany` → 429 + `Retry-After: 60`), token kanban. Không thêm, không bớt cơ chế.
5. **Biến môi trường giữ tên cũ**: `COZYROOM_OWNER_PASSWORD`, `AMBIENT_SOUNDS_DIR`, `CLOAK_PROXY_URL`, `DISCORD_BOT_TOKEN`, `DISCORD_ALLOWED_USER_ID`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_ALLOWED_USER_ID`, `TEAMS_APP_ID`, `TEAMS_APP_PASSWORD`, `GITHUB_TOKEN`, `TRANSCODE_CACHE_MAX_MB`, cùng DSN Postgres và các đường dẫn mount trong `k8s/backend.yaml`. Secret `cozyroom-secret` không đổi.
6. **Triển khai**: image `100.88.197.64:5000/cozyroom-backend:<tag>`, Deployment `backend` namespace `cozyroom-k8s`, port 8080, cùng volume mount. Trước khi đổi image phải giữ tag Go hiện tại làm rollback (quy ước đã dùng: `:k8s-pre-<tên>`).
7. **Streaming không buffer**: phản hồi audio/video/HLS phải stream theo chunk; nginx đã tắt buffering, backend không được đọc cả file vào RAM.
8. **Prometheus**: giữ endpoint `/metrics` và tên metric hiện có để dashboard Grafana `cozyroom-infra-v2` không gãy.

Bổ sung từ codebase (fact, đã tra): DSN đọc từ env `DATABASE_URL` (mặc định Go: `postgres://cozyroom:cozyroom@localhost:5432/cozyroom?sslmode=disable`); lỗi HTTP của Go dùng `http.Error` → body `"<msg>\n"`, `Content-Type: text/plain; charset=utf-8`, `X-Content-Type-Options: nosniff`; JSON qua `json.NewEncoder(w).Encode(v)` → body kết thúc bằng `\n`.

## File structure
- Tạo `backend-rs/testenv/up.sh` — lấy dump chỉ đọc, khởi động 2 Postgres + container Go + container Rust trong network `cozy-testenv`; từ chối chạy nếu `DATABASE_URL` trỏ ra ngoài container cục bộ.
- Tạo `backend-rs/testenv/down.sh` — gỡ toàn bộ container/network của testenv.
- Tạo `backend-rs/contract/inventory.py` — đọc `backend/internal/api/routes.go`, xuất `contract/routes.json` (142 route: method, path, handler).
- Tạo `backend-rs/contract/cases/library.json` — danh sách request của nhóm thư viện (input biên).
- Tạo `backend-rs/contract/record.py` — phát `cases/*.json` vào một base URL, ghi `golden/<nhóm>/<id>.json` (status, header quan trọng, body).
- Tạo `backend-rs/contract/compare.py` — phát cùng cases vào Rust, so với golden theo luật từng case, in khác biệt, rc 1 nếu có khác biệt.
- Tạo `backend-rs/Cargo.toml`, `backend-rs/src/main.rs` (config + pool + router + serve), `backend-rs/src/error.rs` (lỗi kiểu `http.Error`), `backend-rs/src/json.rs` (JSON kiểu `json.Encoder`), `backend-rs/src/library/mod.rs`, `backend-rs/src/library/models.rs`, `backend-rs/src/library/handlers.rs`.
- Tạo `backend-rs/Dockerfile` — multi-stage, runtime alpine cùng gói hệ thống như `Dockerfile` Go.
- Không sửa file Go nào.

### Task 1: Môi trường test cô lập (SPEC T2)

**Thoả:** FR-009 (phần hạ tầng)

**Files:**
- Tạo: `backend-rs/testenv/up.sh`, `backend-rs/testenv/down.sh`

**Interfaces:**
- Produces: Go golden ở `http://localhost:18081`, Rust ở `http://localhost:18082`; Postgres bản sao `cozy-pg-go` và `cozy-pg-rs` (port nội bộ 5432, user/pass/db `cozyroom`); dump ở `backend-rs/testenv/data/cozyroom.dump` (không commit).

**Depends:** —
**Verify:** `bash backend-rs/testenv/up.sh go && curl -sf http://localhost:18081/api/stats`

- [ ] **Step 1:** `up.sh` lấy dump bằng `kubectl -n cozyroom-k8s exec postgres-0 -- pg_dump -U cozyroom -d cozyroom -Fc` (chỉ đọc), khôi phục vào hai container `postgres:16-alpine`, chạy image Go hiện tại (`100.88.197.64:5000/cozyroom-backend:k8s-pre-trfix` là bản Go đang chạy đã gắn tag) với `DATABASE_URL=postgres://cozyroom:cozyroom@cozy-pg-go:5432/cozyroom?sslmode=disable`, mount `/music` chỉ đọc, `/data` là thư mục tạm.
- [ ] **Step 2:** chạy, mong đợi `curl /api/stats` trả `{"artists":N,"albums":N,"tracks":N}` khớp số trên production (trừ chênh do dump).

### Task 2: Kiểm kê route và corpus nhóm thư viện (SPEC T1)

**Thoả:** FR-001 (hợp đồng), FR-009

**Files:**
- Tạo: `backend-rs/contract/inventory.py`, `backend-rs/contract/routes.json`, `backend-rs/contract/cases/library.json`, `backend-rs/contract/record.py`, `backend-rs/contract/compare.py`, `backend-rs/contract/golden/library/*.json`

**Interfaces:**
- Consumes: Go golden ở `http://localhost:18081` (Task 1).
- Produces: định dạng case `{"id","method","path","body"?,"rule"}` với `rule` ∈ `exact` (so status + content-type + body), `json-set` (so JSON không quan tâm thứ tự mảng ngoài cùng), `shape` (so status + tập khoá JSON + kiểu, dùng cho dữ liệu ngẫu nhiên như smart-queue); CLI `python3 contract/compare.py <base_url> <group>` rc 0 khi không khác biệt.

**Depends:** Task 1
**Verify:** `python3 backend-rs/contract/compare.py http://localhost:18081 library` (Go so với chính golden của nó) in `0 diff` và rc 0.

- [ ] **Step 1:** `inventory.py` parse các dòng `mux.HandleFunc("<METHOD> <path>", <handler>)` → `routes.json`; kiểm đếm đúng 142.
- [ ] **Step 2:** `cases/library.json` gồm: `/api/stats`, `/api/stats/plays` (không tham số, `days=7`, `days=400` ngoài biên), `/api/artists`, `/api/artists/{id}` (id có thật lấy từ DB, id không tồn tại), `/api/albums` (không lọc, `artist_id` có thật), `/api/albums/{id}` (có thật, không tồn tại), `/api/tracks` (không lọc, `album_id` có thật), `/api/genres`, `/api/genres/{genre}` (genre có thật, genre không dấu), `/api/search` (`q` rỗng, `binz`, `yeu 5`, `Yêu 5`, chuỗi không khớp), `/api/smart-queue` (`track_id` có thật + `limit=5`, `track_id` sai → 400) với rule `shape`.
- [ ] **Step 3:** `record.py http://localhost:18081 library` ghi golden; `compare.py` trên chính Go phải 0 khác biệt (chứng minh luật so tất định).

### Task 3: Khung Rust + tracer bullet `/api/stats` (SPEC T3)

**Thoả:** FR-001 (khởi đầu), FR-005 (đọc schema có sẵn, không migrate)

**Files:**
- Tạo: `backend-rs/Cargo.toml`, `backend-rs/src/main.rs`, `backend-rs/src/error.rs`, `backend-rs/src/json.rs`, `backend-rs/src/library/mod.rs`, `backend-rs/src/library/models.rs`, `backend-rs/src/library/handlers.rs`, `backend-rs/Dockerfile`

**Interfaces:**
- Produces: `library::router() -> axum::Router<AppState>`; `AppState { db: sqlx::PgPool }`; `json::ok(cache: Option<&'static str>, v: &impl Serialize) -> Response` (body = JSON + `\n`, `Content-Type: application/json`); `error::http_error(status, msg) -> Response` (giống `http.Error`).

**Depends:** Task 1
**Verify:** `cd backend-rs && cargo build --release && bash testenv/up.sh rs && python3 contract/compare.py http://localhost:18082 library --only stats` → `0 diff`.

- [ ] **Step 1:** `cargo new backend-rs`, thêm dependency theo Tech stack.
- [ ] **Step 2:** `main.rs` đọc `DATABASE_URL`, tạo pool, mount `library::router()`, nghe `0.0.0.0:8080`; panic trong handler trả 500 thay vì sập tiến trình (`tower_http::catch_panic`).
- [ ] **Step 3:** `/api/stats` đếm `artists`, `albums`, `tracks`, header `Cache-Control: public, max-age=60`.
- [ ] **Step 4:** chạy compare cho case `stats` → 0 diff.

### Task 4: Toàn bộ nhóm thư viện nhạc (SPEC T4)

**Thoả:** FR-001 (nhóm thư viện), FR-005

**Files:**
- Sửa: `backend-rs/src/library/models.rs`, `backend-rs/src/library/handlers.rs`

**Interfaces:**
- Consumes: `json::ok`, `error::http_error`, `AppState` (Task 3); kiểu JSON theo `backend/internal/domain/entity.go` (`Artist`, `Album`, `Track`, `ArtistDetail`, `Stats`, `SearchResult`, `SearchAlbum`, `SearchTrack`, `Genre`, `GenreDetail`) — tên trường và `omitempty` giữ y hệt.
- Produces: handler cho mọi case trong `cases/library.json`; `POST /api/tracks/{id}/play` trả 204.

**Depends:** Task 2, Task 3
**Verify:** `python3 backend-rs/contract/compare.py http://localhost:18082 library` → `0 diff`, rc 0.

- [ ] **Step 1:** viết từng handler từ corpus (không chép code Go), chạy compare sau mỗi handler, sửa tới khi case của handler đó 0 diff.
- [ ] **Step 2:** search dùng hàm SQL có sẵn `f_unaccent` và index trigram đã có trong DB (không tạo hàm mới — FR-005).
- [ ] **Step 3:** đo TTFB `tracks`, `albums`, `search` trên Rust so với Go trong cùng testenv; ghi số vào báo cáo PLAN (SC-003).
- [ ] **Step 4:** commit trên nhánh `kiluz/rust-backend` tách từ `kiluz/release-1128`.

## Self-review
1. **Phủ SPEC (phần PLAN này nhận):** T1 → Task 2, T2 → Task 1, T3 → Task 3, T4 → Task 4. FR-001/005/009 có task nhận; FR-002/003/004/006/007/008/010 thuộc PLAN 2–8 như mục Scope check.
2. **Placeholder:** không còn `TBD`/`TODO`; các bước Task 4 được dẫn bằng corpus thay vì chép code Go, vì đó chính là yêu cầu "viết mù" của SPEC.
3. **Tên nhất quán:** `testenv/`, `contract/`, `golden/library/`, `compare.py <base_url> <group>`, cổng `18081` (Go) / `18082` (Rust) dùng thống nhất.
4. **Thay đổi so với SPEC:** ảnh bìa (`covers`, `track-covers`, `artist-images`) chuyển từ T4 sang PLAN 2 vì cần mount file media và bản Go ghi cache thumbnail vào `/data`; không đổi FR/SC nào.

## Kết quả thi hành (2026-12-19)
- [x] **Task 1** — `testenv/up.sh` (+ `reset`, `down.sh`): dump 80 MB lấy chỉ đọc từ `postgres-0`; hai bản sao 2938 bài; network `cozy-testenv` `--internal`. Phát hiện khi chạy: (a) production dùng `DATABASE_URL` có `default_query_exec_mode=simple_protocol` — thiếu tham số này Go trả 500 ở `/api/stats/plays`, nên testenv dùng đúng như production; (b) thiếu file ảnh thì Go xoá `artists.image_path` lúc khởi động — testenv mount `artist-images` và `covers` của PV `k8s-data` ở chế độ chỉ đọc.
- [x] **Task 2** — `inventory.py` đếm đủ 142 route; `harness.py` có `record`/`compare`/`diff`; luật `exact`, `json-set`, `deep-set` (+`ignore`), `shape`. Golden chỉ để tài liệu (không commit, chứa dữ liệu thư viện); chuẩn là **diff trực tiếp Go↔Rust** trên hai bản sao giống nhau, vì `play-stats` phụ thuộc thời gian và `record-play` ghi DB.
- [x] **Task 3** — khung axum + sqlx; JSON và lỗi giống byte với Go (`\n` cuối, escape `<>&`, `404 page not found`).
- [x] **Task 4** — 12 route thư viện: `diff library` = **0 khác biệt** qua nhiều lượt `reset`.
  - **Lệch so với "viết mù"**: ảnh bìa thể loại và thứ tự khi trùng tiêu đề không suy ra được từ dữ liệu (thử 8 giả thuyết, tốt nhất 54/63) → đọc SQL của Go làm đặc tả. Lý do thật: Go để Postgres tự phá thế hoà (`DISTINCT ON … cnt DESC`, `ORDER BY title`), và **chính Go không tất định** ở `/api/genres`, `/api/genres/{genre}` (lệch golden của chính nó 3/5 lượt, do quét song song). Rust thêm tiêu chí phụ `id` để tất định; harness so các case này bằng `deep-set`.
  - **Hiệu năng (SC-003, testenv, trung vị)**: `/api/tracks` Go 11,7 ms / Rust 10,5 ms; `/api/albums` 6,5 / 6,0; search 108–112 / 107–110; các endpoint khác chênh ≤ 1 ms. Hai điều chỉnh cần thiết: `plan_cache_mode = force_custom_plan` (giống simple_protocol của Go; generic plan làm search chậm ~10%) và **runtime glibc thay musl** (malloc của musl làm endpoint danh sách chậm 15–30%). → Image production của Rust dùng `debian:bookworm-slim`, không phải alpine (PLAN 8).
  - **RAM lúc rảnh (SC-004)**: Rust 3,8 MiB, Go 9,8 MiB (testenv, không bot).
- **Sơ đồ archify** không commit (12 viewer ~15 nghìn dòng mỗi file, 8,4 MB, sinh lại được): `cd llmwiki/html && for s in 191226-rust-backend-rewrite-t*.sequence.json; do node ~/.agents/skills/archify/bin/archify.mjs deliver sequence "$s" "${s%.sequence.json}.html"; done`. Chỉ commit spec `.sequence.json` và trang `191226-rust-backend-rewrite-seq.html`.
