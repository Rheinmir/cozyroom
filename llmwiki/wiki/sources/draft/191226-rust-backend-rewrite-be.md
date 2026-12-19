---
type: draft
title: "191226-rust-backend-rewrite-be"
status: approved
tags: [backend, rust, rewrite, architecture, contract-test]
timestamp: 2026-12-19
task:
---

# 191226-rust-backend-rewrite-be
**Type:** draft
**Status:** approved
**Tags:** backend, rust, rewrite, architecture, contract-test
**Proposed:** 2026-12-19

## What
Viết lại toàn bộ backend cozyroom (Go, khoảng 19.000 dòng, 142 route, đang chạy từ nhánh `kiluz/release-1128`) bằng Rust, rồi chuyển production sang bản Rust trong **một lần** (big-bang), với điều kiện người dùng không nhận ra khác biệt nào ngoài việc app chạy ổn định như cũ hoặc tốt hơn.

## Context
Wiki đã tra trước khi viết:

- [[CozyArchitecture]] — đường đi request: Cloudflare → cloudflared + nginx sidecar (`proxy_buffering off`, bắt buộc để stream không OOM) → frontend nginx → `backend:8080`. Backend mount `/data` (covers, HLS), `/youtube`, `/music` (read-only).
- [[Prod DB is Postgres, not CockroachDB]] — DB thật là **PostgreSQL 16**; file `k8s/db-adapter.yaml` gây hiểu nhầm là CockroachDB. Mọi SQL viết cho Rust phải theo Postgres.
- [[Cozyroom is single-tenant]] — không có tài khoản/session; quyền ghi chỉ gác bằng mật khẩu chủ (`COZYROOM_OWNER_PASSWORD`, `internal/api/ownerpw.go`) và token kanban.
- [[UrlPathStandard]] — `/api/v1/*` và `/media/*` là **rewrite ở nginx**; backend chỉ thấy đường dẫn cũ (`/api/*`, `/stream/*`, `/hls/*`). JSON vẫn trả `cover_url` kiểu cũ.
- [[CleanArchitecture]] — tầng domain / repository / usecase / api; scanner và enricher tự quản transaction riêng.
- [[Stream observability findings]], [[K3s infra topology]] — backend 1 replica, QoS BestEffort (không có `resources`), ghim vào node master; Prometheus + Grafana đã có.
- [[tech-stack-decisions]] — đã lỗi thời (SQLite, single Docker); chỉ dùng để hiểu lịch sử, không làm ràng buộc.

**Số đo nền đo ngày 2026-12-19 trên production (chỉ đọc):**

| Chỉ số | Go hiện tại |
|---|---|
| RAM pod backend lúc rảnh | 28 MiB |
| CPU pod backend lúc rảnh | 1m |
| Restart của pod backend hiện tại | 0 (16 lần restart của pod cũ trùng thời điểm với cloudflared 150, db-adapter 66, frontend 4–7 → do node khởi động lại, không phải backend tự crash) |
| TTFB `/stream/{id}` (file gốc) | 2 ms |
| TTFB `/stream/{id}?q=320` (ffmpeg transcode) | 14 ms |
| TTFB `GET /api/v1/tracks` (2938 bài, 669 KB) | 17 ms |
| TTFB `GET /api/v1/albums` | 8 ms |
| TTFB `GET /api/v1/search?q=binz` | 276 ms |
| Kích thước image backend | 269 MB (phần lớn là ffmpeg, tesseract, python3, yt-dlp, không phải binary Go) |

**Hệ quả với lý do business (owner chọn cả 4 lý do):**
- *Giảm RAM/CPU*: backend Go đã ở mức 28 MiB / 1m. Rust có thể giảm thêm vài MiB, không thay đổi được bức tranh tài nguyên của homelab. → Mục tiêu đổi thành **không tăng**.
- *Độ ổn định*: chưa có bằng chứng backend tự crash; restart là do node. → Mục tiêu là **không có crash do backend** sau khi chuyển, đo bằng restart count và panic log.
- *Hiệu năng stream*: stream đã 2 ms / 14 ms, bị chặn bởi đọc file và ffmpeg chứ không bởi ngôn ngữ. → Mục tiêu đổi thành **không chậm hơn**.
- *Học / thích Rust*: đây là lý do duy nhất số đo không phản bác. Owner xác nhận vẫn muốn làm (2026-12-19).

Research `/last30days` cùng ngày (file thô `~/Documents/Last30Days/frontend-design-skills-for-ai-agents-and-rust-frontend-rewrites-raw-v3.md`, ngoài wiki) không tìm thấy postmortem nào về viết lại sang Rust có số liệu; bằng chứng mạnh nhất cho việc viết lại bằng agent là **spec có máy kiểm** (paper *Rebuild Dossier*, ca chardet). Bản SPEC này dựa vào điều đó.

## Global constraints
Mọi task đều ngầm mang theo các ràng buộc sau:

1. **Không ghi vào DB production** — `CLAUDE.md`: "TUYỆT ĐỐI KHÔNG ĐƯỢC ĐỤNG VÀO DATABASE". Mọi phát triển và test đối chiếu chạy trên **bản sao Postgres 16 khôi phục từ dump**, không bao giờ trỏ Rust vào `postgres.cozyroom-k8s` trước cutover.
2. **Engine là PostgreSQL 16** — không dùng cú pháp CockroachDB ([[Prod DB is Postgres, not CockroachDB]]).
3. **Hợp đồng HTTP giữ nguyên từng byte có nghĩa**: cùng đường dẫn cũ (`/api/*`, `/stream/*`, `/stream-video/*`, `/hls/*`, `/mcp`, `/metrics`), cùng method, cùng status code, cùng tên trường JSON, cùng `cover_url` kiểu `/api/covers/...`, cùng header `Range`/`Content-Range`/`Accept-Ranges`/`Content-Type`. Frontend **không được sửa** để chiều backend mới.
4. **Xác thực giữ y hệt**: mật khẩu chủ đọc từ env `COZYROOM_OWNER_PASSWORD`, header `X-Owner-Password`, giới hạn số lần thử sai (`tooMany` → 429 + `Retry-After: 60`), token kanban. Không thêm, không bớt cơ chế.
5. **Biến môi trường giữ tên cũ**: `COZYROOM_OWNER_PASSWORD`, `AMBIENT_SOUNDS_DIR`, `CLOAK_PROXY_URL`, `DISCORD_BOT_TOKEN`, `DISCORD_ALLOWED_USER_ID`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_ALLOWED_USER_ID`, `TEAMS_APP_ID`, `TEAMS_APP_PASSWORD`, `GITHUB_TOKEN`, `TRANSCODE_CACHE_MAX_MB`, cùng DSN Postgres và các đường dẫn mount trong `k8s/backend.yaml`. Secret `cozyroom-secret` không đổi.
6. **Triển khai**: image `100.88.197.64:5000/cozyroom-backend:<tag>`, Deployment `backend` namespace `cozyroom-k8s`, port 8080, cùng volume mount. Trước khi đổi image phải giữ tag Go hiện tại làm rollback (quy ước đã dùng: `:k8s-pre-<tên>`).
7. **Streaming không buffer**: phản hồi audio/video/HLS phải stream theo chunk; nginx đã tắt buffering, backend không được đọc cả file vào RAM.
8. **Prometheus**: giữ endpoint `/metrics` và tên metric hiện có để dashboard Grafana `cozyroom-infra-v2` không gãy.

## Non-goals
- Không sửa frontend, không đổi URL, không đổi format JSON.
- Không đổi schema Postgres trong suốt quá trình viết lại và 2 tuần sau cutover.
- Không thêm tính năng mới; tính năng nào đang hỏng ở Go thì Rust tái hiện y hệt rồi sửa sau, ghi thành issue riêng.
- Không hứa cải thiện RAM / CPU / độ trễ — chỉ cam kết **không tệ hơn** số đo nền.
- Không làm multi-tenant hay tài khoản người dùng.
- Không chuyển Postgres sang engine khác.

## Approaches

**A. Viết lại toàn bộ rồi chuyển một lần (big-bang) — ĐƯỢC CHỌN theo quyết định của owner (2026-12-19).**
Dựng backend Rust đầy đủ ở thư mục `backend-rs/`, đối chiếu toàn bộ 142 route với Go trên bản sao DB, chạy đọc song song (shadow) trước khi đổi image.
- Được: một lần chuyển, không phải vận hành hai backend song song lâu dài, kiến trúc Rust sạch từ đầu.
- Mất: rất lâu mới có giá trị trên production; mọi lỗi dồn vào một ngày cutover; khối lượng lớn (AI providers, scraper headless Chrome, bot Discord/Telegram/Teams, MCP server) phải xong hết mới chuyển được.
- Giảm rủi ro bằng: cổng đối chiếu tự động (T1–T2), shadow traffic (T12), rollback một lệnh về image Go.

**B. Thay dần từng mảng (strangler).**
Rust chạy song song với Go, nginx chuyển từng nhóm route sang Rust khi nhóm đó qua đối chiếu.
- Được: có giá trị sớm, lỗi chỉ ảnh hưởng một mảng, dừng giữa chừng vẫn an toàn.
- Mất: hai backend cùng chạy và cùng ghi một DB trong thời gian dài; phải quản lý route nginx theo từng mảng.
- Không chọn vì owner muốn chuyển một lần.

**C. Chỉ viết lại phần đường nóng (stream / HLS / transcode).**
- Được: nhỏ nhất, đúng chỗ duy nhất có thể có ích về hiệu năng.
- Mất: số đo cho thấy đường nóng đã nhanh (2 ms / 14 ms), nên lợi ích gần như bằng không; không đáp ứng mục tiêu học Rust ở quy mô toàn hệ thống.
- Không chọn.

Cơ chế kiểm tra dùng chung cho mọi phương án: **bộ đối chiếu (contract corpus)** ghi lại request/response thật của Go trên bản sao DB. Đây là "spec có máy kiểm" — Rust được viết mù từ spec + corpus, không chép code Go.

## Plan
- [ ] **T1 — Bộ đối chiếu hợp đồng (contract corpus).** Kiểm kê 142 route từ `internal/api/routes.go` thành bảng (method, path, auth, loại phản hồi). Ghi lại response thật của Go cho từng route GET với nhiều input (id có, id không tồn tại, query rỗng, query tiếng Việt có dấu, Range đầu/giữa/cuối file). Với route ghi, ghi lại trạng thái DB trước/sau. Lưu thành file trong `backend-rs/contract/`.
- [ ] **T2 — Môi trường test cô lập.** Một Postgres 16 container khôi phục từ dump, một container Go (image hiện tại) và một container Rust trỏ vào hai bản sao DB giống hệt nhau, cùng mount một thư mục nhạc mẫu. Script chạy corpus vào cả hai và so khác biệt (bỏ qua trường thời gian / id sinh ngẫu nhiên đã khai báo).
- [ ] **T3 — Khung Rust.** `backend-rs/` với axum + tokio + sqlx (Postgres) + tracing + metrics Prometheus; đọc env giống Go; middleware panic-recovery, đo metric, log request; Dockerfile multi-stage cùng runtime alpine (ffmpeg, poppler, tesseract, python3, yt-dlp).
- [ ] **T4 — Lát 1: thư viện nhạc.** `tracks`, `albums`, `artists`, `genres`, `search`, `stats`, `smart-queue`, `playback`, `covers`, `track-covers`, `artist-images`, `scan`. Qua 100% corpus của nhóm này.
- [ ] **T5 — Stream & video.** `/stream/{id}` (Range, transcode ffmpeg `?q=320` có cache giới hạn `TRANSCODE_CACHE_MAX_MB`), `/stream-video/{id}`, `/hls/{id}`, `trickplay`, `video-posters`, `videos`.
- [ ] **T6 — Lyrics và nội dung ngoài.** `lyrics` (sidecar / embedded / online, dịch theo nguồn — hành vi sau fix `161963a`), `lastfm`, `youtube`, `trending`, `ambient-sounds`.
- [ ] **T7 — Dữ liệu ghi của chủ.** `playlists`, `notes`, `boards`, `kanban` (token), xác thực mật khẩu chủ + giới hạn thử sai.
- [ ] **T8 — AI và MCP.** `ai` (16 route, các provider, phiên chat, thống kê), MCP server `/mcp` và binary `mcp-server`.
- [ ] **T9 — Đọc sách / truyện.** `ebooks` (trang, bìa), `scraper` (17 route; headless Chrome qua `chromiumoxide` thay `chromedp`), bộ tải truyện, cache.
- [ ] **T10 — Tác vụ nền.** Scanner thư viện, enricher Deezer, cron manager, bot Telegram, bot Discord, Teams, debug request log, `/metrics`.
- [ ] **T11 — Migration schema.** Rust chạy đúng bộ lệnh tạo bảng idempotent hiện có trong `internal/db/db.go` (36 `CREATE TABLE`), kiểm trên DB khôi phục rằng chạy xong schema không đổi một dòng nào.
- [ ] **T12 — Shadow và cutover.** Nhân bản (mirror) request GET từ nginx sang Rust trong N ngày, so phản hồi, không trả kết quả Rust cho người dùng. Khi tỷ lệ khác biệt = 0 ở các route có lưu lượng: tag image Go thành `:k8s-pre-rust`, đổi Deployment sang image Rust, chạy checklist UAT, giữ lệnh rollback sẵn.

## Requirements (FR)
- **FR-001**: Backend Rust PHẢI phục vụ đủ 142 route hiện có với cùng method, path, status code và cấu trúc JSON như Go.
- **FR-002**: Backend Rust PHẢI stream audio/video theo `Range` đúng chuẩn HTTP và không nạp cả file vào RAM.
- **FR-003**: Backend Rust PHẢI transcode `?q=320` bằng ffmpeg và tôn trọng giới hạn cache `TRANSCODE_CACHE_MAX_MB`.
- **FR-004**: Backend Rust PHẢI xác thực thao tác ghi bằng mật khẩu chủ và token kanban đúng như Go, kể cả giới hạn thử sai.
- **FR-005**: Backend Rust PHẢI chạy trên schema Postgres hiện tại mà không thay đổi nó.
- **FR-006**: Backend Rust PHẢI chạy các tác vụ nền tương đương: scanner, enricher, cron, bot Telegram/Discord/Teams khi có env tương ứng.
- **FR-007**: Backend Rust PHẢI giữ endpoint `/metrics` với tên metric hiện có.
- **FR-008**: Backend Rust PHẢI cung cấp MCP server tương đương (`/mcp` và binary riêng).
- **FR-009**: Hệ thống PHẢI có bộ đối chiếu tự động chạy được trên bản sao DB, chứng minh Rust trả kết quả giống Go trước khi cutover.
- **FR-010**: Hệ thống PHẢI có đường quay về backend Go trong một lệnh.

## Success criteria (SC)
- **SC-001**: Sau cutover, chủ nhà dùng app một tuần (nghe nhạc, xem lời và bản dịch, playlist, ghi chú, kanban, AI, đọc sách/truyện, xem video) mà **không gặp chức năng nào khác hay hỏng so với trước**. Bằng chứng: checklist UAT theo từng màn hình đạt 100%, bộ đối chiếu khác biệt = 0.
- **SC-002**: Bấm play một bài, nhạc bắt đầu **không chậm hơn trước** — TTFB stream ≤ 2 ms (file gốc) và ≤ 14 ms (320k) cộng sai số 20%, đo cùng cách như số nền.
- **SC-003**: Danh sách bài/album và tìm kiếm mở **không chậm hơn** — `tracks` ≤ 17 ms, `albums` ≤ 8 ms, `search` ≤ 276 ms (sai số 20%).
- **SC-004**: Homelab không tốn thêm tài nguyên — RAM pod backend lúc rảnh ≤ 28 MiB, CPU lúc rảnh ≤ 1m.
- **SC-005**: Không mất dữ liệu — số dòng của mọi bảng trước và sau cutover bằng nhau, và mọi thao tác ghi trong tuần đầu đọc lại đúng.
- **SC-006**: Không có lần restart nào do backend tự crash trong 2 tuần đầu (restart do node khởi động lại không tính, đối chiếu với các pod khác).
- **SC-007**: Nếu có sự cố, app quay về bản Go **trong vòng 5 phút**.

## Assumptions
- Framework: axum + tokio + sqlx (Postgres) + tracing. `(default)`
- Headless Chrome cho scraper dùng `chromiumoxide` thay `chromedp`. `(default)`
- Image runtime giữ alpine cùng các gói hệ thống như Dockerfile Go (ffmpeg, poppler-utils, tesseract, python3, yt-dlp); kích thước image sẽ gần như không đổi vì các gói này chiếm phần lớn. `(default)`
- Port **tất cả** hệ thống con, kể cả bot Discord / Telegram / Teams và scraper, vì big-bang không cho phép để lại phần nào chạy bằng Go. Nếu owner muốn bỏ hẳn hệ thống con nào ít dùng, khối lượng giảm tương ứng. `(default)`
- Thư mục code Rust nằm trong cùng repo ở `backend-rs/`, nhánh riêng tách từ `kiluz/release-1128`. `(default)`
- Mật khẩu chủ, giới hạn thử sai và token kanban giữ y hệt thuật toán hiện tại trong `ownerpw.go` / `auth_kanban.go` — đây là tái hiện hành vi có sẵn, không phải thiết kế mới. `(default)`
- Trường không tất định khi so khác biệt (thời gian, id ngẫu nhiên, thứ tự kết quả random của smart-queue) được khai báo tường minh trong corpus và so theo luật riêng (định dạng, độ dài, tập hợp). `(default)`
- Dữ liệu cho môi trường test: chạy `pg_dump` **chỉ đọc** từ `postgres-standby` (nếu standby chưa sẵn sàng thì từ `postgres`, vẫn chỉ đọc) để lấy bản mới; dump cũ ngày 22/09 chỉ dùng dự phòng. Owner duyệt 2026-12-19.
- Migration schema sau cutover: backend Rust chạy đúng các lệnh tạo bảng idempotent hiện có trong `internal/db/db.go`; đóng băng schema 2 tuần sau cutover. Owner duyệt 2026-12-19.
- Shadow traffic ở T12: nhân bản request **GET** thật sang Rust trỏ vào bản sao DB, chỉ để so phản hồi, không trả kết quả Rust cho người dùng. Owner duyệt 2026-12-19.

## Agent Task Assignment
| Task | Agent (CLI) | Lý do chọn | Status |
|---|---|---|---|
| T1 Contract corpus | Claude Code (Opus) | Cần đọc 11.000 dòng handler để kiểm kê hành vi biên; sai ở đây là sai toàn bộ cổng | pending |
| T2 Môi trường test | Claude Code (Opus) | Đụng dump DB và ràng buộc "không chạm prod" — cần phán đoán an toàn | pending |
| T3 Khung Rust | Claude Code (Opus) | Quyết định kiến trúc nền cho mọi task sau | pending |
| T4 Thư viện nhạc | Claude Code (Opus) | Lát đầu tiên chứng minh quy trình; cần chỉnh corpus khi lộ khác biệt | pending |
| T5 Stream & video | Claude Code (Opus) | Range, ffmpeg subprocess, streaming không buffer — rủi ro cao nhất về người dùng | pending |
| T6 Lyrics & nội dung ngoài | Claude Code (Sonnet) | Đã có hành vi rõ và corpus; phần lớn là gọi HTTP ngoài | pending |
| T7 Dữ liệu ghi của chủ | Claude Code (Opus) | Đụng xác thực và ghi DB | pending |
| T8 AI & MCP | Claude Code (Sonnet) | Khối lượng lớn nhưng theo mẫu provider có sẵn | pending |
| T9 Đọc sách / truyện | Claude Code (Sonnet) | Theo mẫu; headless Chrome cần thử thực tế | pending |
| T10 Tác vụ nền | Claude Code (Sonnet) | Bot và cron đơn giản, kiểm bằng env thật trong môi trường test | pending |
| T11 Migration schema | Claude Code (Opus) | Dữ liệu — sai là mất dữ liệu | pending |
| T12 Shadow & cutover | Claude Code (Opus) + owner | Thao tác production, cần owner duyệt từng bước | pending |

Lý do không giao CLI rẻ hơn (OpenCode / agy): mọi task đều phụ thuộc corpus và ràng buộc DB; agent headless không hỏi lại được, theo bài học 250626 giao hàng chỉ khoảng 1/5 khi brief mỏng.

**Sequence diagram:** [`llmwiki/html/191226-rust-backend-rewrite-seq.html`](../../../html/191226-rust-backend-rewrite-seq.html) — 12 sơ đồ archify (`191226-rust-backend-rewrite-t1..t12.html`), mỗi task một sơ đồ kèm giải thích.
- archify `deliver`: 12/12 đạt sau 2 vòng sửa spec.
- archify `visual-check` (Chrome thật): 5/12 đạt (T2, T3, T10, T11, T12); 7/12 báo sơ đồ cao hơn khung 1440×900 nên phải cuộn — đã dừng ở trần 2 vòng sửa theo luật skill, nội dung vẫn đúng.
- Trang chứa: `frontend-antipattern.py` sạch; Playwright audit PASS (0 lỗi console, round-trip sidebar, nút gạt theme trong `.theme-row`); `html-visual-gate.mjs` BỎ QUA (không có trên máy). Các viewer archify tự tải font Google Fonts — trang chứa thì không.

## Self-review
1. **Phủ yêu cầu** — viết lại toàn bộ (T3–T10), chuyển một lần (T12), lát đầu thư viện nhạc (T4), RE mù có máy kiểm (T1–T2), lý do business gắn số đo (Context + SC-002…SC-006), không chạm DB production (Global constraints 1, T2). Đủ.
2. **Quét placeholder** — không còn `TBD`/`TODO`/"xử lý phù hợp". Ba mục `[CẦN LÀM RÕ]` đã được owner trả lời ngày 2026-12-19 và thay bằng giá trị thật. `task:` để trống vì `harness/scripts/code-logger.py` không có trong repo (fail-open, bỏ qua).
3. **Nhất quán tên** — "bộ đối chiếu (contract corpus)", "bản sao DB", "cutover", "mật khẩu chủ" dùng thống nhất; thư mục Rust luôn là `backend-rs/`.
4. **Phát hiện khi tự soát**: số đo nền phản bác 3/4 lý do business ban đầu; đã đổi các mục tiêu đó thành "không tệ hơn" thay vì để SC hứa cải thiện không có cơ sở.

## Origin
- **Draft:** `wiki/sources/draft/191226-rust-backend-rewrite-be.md`
- **Commit:** _(filled by `verify-before-commit`)_
- **Date promoted:** _(filled by `verify-before-commit`)_
