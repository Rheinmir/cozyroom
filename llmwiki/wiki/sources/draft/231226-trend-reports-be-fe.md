---
type: draft
title: Cổng nhận báo cáo xu hướng từ hệ thống ngoài
status: proposed
tags: [trending, api, integration, be, fe]
timestamp: 2026-12-23
task:
---

# 231226-trend-reports-be-fe
**Type:** draft
**Status:** proposed
**Tags:** trending, api, integration, be, fe
**Proposed:** 2026-12-23
**Nhánh:** `kiluz/fe-bia`
**Bản xem thử:** `frontend/prototypes/trend-clips-2312/index.html` (tin thật, chạy bằng file tĩnh).
**Sequence diagram:** chưa render. Luồng nằm ở `## Render brief`.

## What
Trang Xu hướng có thêm chế độ "Mẩu tin", đứng trước "Biểu đồ" và "Lưới". Mỗi ngày là một bảng mẩu tin ghim kẹp giấy để lướt đọc: tin, trích dẫn (chủ yếu từ X) và con số. Hệ thống ngoài (last30days, script, agent) chỉ được điền dữ liệu vào khuôn cố định của cozyroom. Agent không gửi được Markdown, HTML, màu sắc hay bố cục.

Sửa ngày 23/12/2026 theo phản hồi của chủ nhà: "phần báo cáo thì phải chuẩn của cozyroom và trình bày khoa học kiểu các mẩu tin paperclip để lướt đọc hoặc trích dẫn từ X cho các agent update theo chứ không thể làm wild được". Bản trước cho gửi bài Markdown tự do, đã bỏ.

## Context
- [[TrendingInsights]]: dữ liệu hiện tại chỉ là repo GitHub, máy chủ tự lấy 12 giờ một lần và lưu ở `trending_repos`, `trending_daily`, `trending_star_history`. Không có chỗ cho bài viết.
- [[TrendingChartMode]]: các biểu đồ của trang. Hai biểu đồ theo ngôn ngữ đã bỏ ngày 23/12/2026 theo yêu cầu chủ nhà.
- [[MCPServer]]: `/mcp` trên `music.giatbh.io.vn` đang mở, không hỏi mã, và có công cụ ghi (`delete_playlist`, `download_youtube`, `forget`). Vì vậy không đặt công cụ đăng báo cáo ở đó.
- `backend/internal/api/ownerpw.go`: mẫu kiểm mật khẩu chủ nhà có giới hạn số lần sai. Dùng lại cách làm này.
- last30days xuất ra file Markdown trong `~/Documents/Last30Days/`, mỗi mục đã có tiêu đề, ngày, link và số điểm. Nội dung đó là dữ liệu thô chưa đáng tin: agent đọc, chọn, viết lại theo khuôn rồi mới gửi.
- X có địa chỉ công khai `publish.x.com/oembed`, không cần đăng nhập. Đã thử 23/12/2026: bài thật trả về tác giả và nguyên văn (200), bài không tồn tại trả về 404. Dùng để đối chiếu trích dẫn.

## Global constraints
- CLAUDE.md: "TUYỆT ĐỐI KHÔNG ĐƯỢC ĐỤNG VÀO DATABASE". Tính năng này không thêm bảng và không ghi vào Postgres.
- CLAUDE.md: "KHÔNG BAO GIỜ recreate container mà không xác nhận DB path với user". Triển khai backend cần chủ nhà đồng ý. `DATABASE_URL` và mọi mount giữ nguyên.
- Không thêm thư viện mới. Frontend đã có `react-markdown` và `remark-gfm`.
- Chuỗi hiển thị đi qua `t()` (FE-I04). `gate.sh` phải PASS trước khi deploy.
- Mã gửi bài không in ra chat, log hay commit.

## Non-goals
- Không nhận bài viết tự do (Markdown, HTML, ảnh, màu, bố cục riêng).
- Không tự chạy last30days theo lịch.
- Không sửa cách lấy và chấm điểm repo GitHub.
- Không có trình soạn mẩu tin trong app.
- Không khóa `/mcp` trong đề xuất này. Đó là việc riêng, cần quyết định riêng.

## Approaches
**Hình thức nội dung**
- **A. Khuôn mẩu tin cố định, máy chủ kiểm từng ô** (CHỌN). Trang luôn đồng đều, lướt nhanh, mỗi ý có nguồn. Nhược điểm: không đăng được bài phân tích dài.
- **B. Markdown tự do.** Dễ gửi nhất, nhưng mỗi agent viết một kiểu. Chủ nhà đã loại.
- **C. Markdown theo mẫu quy ước.** Vẫn phải đoán khi đọc và khó báo lỗi chính xác cho agent.

**Nơi lưu**
- **A. Mỗi ngày một file JSON trong `/data/trend-reports/`** (CHỌN). Không đụng database, dễ sao lưu. Chỉ đúng khi backend chạy một bản (hiện `replicas: 1`).
- **B. Bảng mới trong Postgres.** Phải thay đổi database production, trong khi bản dự phòng đang hỏng.

**Cổng nhận**
- **A. Địa chỉ HTTP với mã riêng** (CHỌN). Agent và script nào cũng gọi được.
- **B. Công cụ trong `/mcp`.** `/mcp` không có xác thực nên ai cũng đăng được.

## Khuôn mẩu tin
Một bảng tin thuộc về một ngày và một nguồn gửi (`last30days`, `my-script`).

| Phần | Ô | Luật |
|---|---|---|
| Điểm chính | `points[]`: `text`, `refs[]` | 1–3 ý, mỗi ý tối đa 140 ký tự, bắt buộc trỏ tới ít nhất một mẩu tin có trong bảng |
| Mẩu tin | `clips[]` | 1–24 mẩu |
| Chung cho mọi mẩu | `key`, `kind`, `topic`, `source_url`, `published_at` | `kind` là `news`, `quote` hoặc `number`; `topic` lấy từ danh sách cố định; link `http(s)`; ngày không ở tương lai |
| Tin | `title`, `gist`, `why`, `metric?` | 90, 200 và 120 ký tự; `metric` gồm số và nơi đo (ví dụ 109, Hacker News) |
| Trích dẫn | `quote`, `quote_vi`, `author`, `handle?`, `gist` | nguyên văn tối đa 280 ký tự; `quote_vi` bắt buộc nếu nguyên văn không phải tiếng Việt |
| Con số | `value`, `title`, `gist` | `value` tối đa 8 ký tự |

- `topic`: Công cụ AI, Lập trình, Bảo mật, Riêng tư, Thiết kế, Nghiên cứu, Sản phẩm, Nhạc và phim.
- `lead: true` chỉ được đặt cho một mẩu, mẩu đó rộng gấp đôi trên màn lớn.
- Cozyroom quyết định thứ tự, số thứ tự, bố cục, màu và nhãn. Agent không có ô nào để đổi.

**Đối chiếu trích dẫn.** Link X phải có dạng `x.com/<tên>/status/<số>` và khớp `handle`. Máy chủ lấy bản gốc qua oEmbed của X rồi so chữ:
- khớp: hiện "Khớp bản gốc"
- bài không tồn tại, sai tác giả hoặc sai chữ: từ chối mẩu đó
- X không trả lời: vẫn nhận, hiện "Chưa đối chiếu", thử lại khi có lần cập nhật sau

Máy chủ chỉ gọi đúng `publish.x.com`. Trích dẫn từ trang khác luôn hiện "Chưa đối chiếu", vì mở link bất kỳ do bên ngoài gửi là rủi ro cho mạng trong nhà.

**Cách agent dùng**
- `GET /api/v1/trending/reports/guide`: luật viết, khuôn JSON và một ví dụ đúng. Agent đọc trước khi gửi.
- `PUT /api/v1/trending/reports/{ngày}/{nguồn}`: gửi cả bảng, thay bảng cũ. Thêm `?dry_run=1` để chỉ kiểm.
- `PUT /api/v1/trending/reports/{ngày}/{nguồn}/clips/{key}`: thêm hoặc sửa một mẩu.
- `DELETE` trên hai địa chỉ trên: gỡ bảng hoặc gỡ mẩu.
- Sai khuôn thì trả 422 kèm toàn bộ lỗi, từng ô một, để agent tự sửa rồi gửi lại. Không lưu một phần.

## Plan
- [ ] T1 Backend: `internal/api/trend_reports.go` với các địa chỉ ở mục Khuôn, kiểm khuôn, kiểm mã, đối chiếu X, ghi file, kèm test Go
- [ ] T2 Frontend: chế độ "Mẩu tin" theo bản xem thử, danh sách ngày gồm cả ngày chỉ có mẩu tin, kèm check trong `fe-ui-check.mjs`
- [ ] T3 Kết nối: `scripts/trend-push.py` (kiểm thử rồi gửi file JSON), hướng dẫn một trang cho agent, tạo mã và secret k8s
- [ ] T4 Triển khai và gửi thử một bảng thật lấy từ last30days

## Requirements (FR)
- **FR-001**: Hệ thống PHẢI chỉ nhận dữ liệu đúng khuôn ở mục Khuôn mẩu tin. Ô lạ, thiếu ô, quá dài, có HTML hoặc Markdown PHẢI bị từ chối kèm lý do từng ô.
- **FR-002**: Agent PHẢI cập nhật được cả bảng của ngày hoặc từng mẩu theo `key`, gửi lại không tạo bản trùng.
- **FR-003**: Gửi, sửa và xóa PHẢI có mã đúng. Máy chủ chưa cài mã thì PHẢI từ chối tất cả.
- **FR-004**: Mã này CHỈ dùng được cho mẩu tin xu hướng, không mở quyền chủ nhà.
- **FR-005**: Mỗi mẩu tin PHẢI có link nguồn và ngày. Mỗi điểm chính PHẢI trỏ tới mẩu tin làm bằng chứng.
- **FR-006**: Trích dẫn X PHẢI được đối chiếu với bản gốc như mục Đối chiếu trích dẫn.
- **FR-007**: Trang Xu hướng PHẢI hiện mẩu tin của ngày đang chọn, lọc được theo loại, kể cả ngày không có dữ liệu GitHub. Ngày không có mẩu tin thì mở "Biểu đồ" như hiện nay.
- **FR-008**: Agent PHẢI lấy được luật và ví dụ từ chính cozyroom, không cần đọc mã nguồn.

## Success criteria (SC)
- **SC-001**: Chủ nhà nắm được các ý chính của ngày trong 30 giây đầu mà không phải cuộn trên máy tính.
- **SC-002**: Từ một ý bất kỳ, tối đa hai lần bấm là tới được bài gốc.
- **SC-003**: Hai agent khác nhau gửi tin thì trang trông như cùng một người biên tập.
- **SC-004**: Trích dẫn X bịa hoặc bị sửa chữ không bao giờ lên trang với nhãn "Khớp bản gốc".
- **SC-005**: Người không có mã không đăng, sửa hay xóa được mẩu nào.

## Assumptions
- Lưu bằng file trong `/data/trend-reports/`, giữ đến khi bị xóa (chủ nhà duyệt cùng đề xuất này).
- Mã riêng, tạo ngẫu nhiên, lưu ở secret k8s `cozyroom-trend` và file chỉ chủ máy đọc được `~/.config/cozyroom/trend-token` (chủ nhà duyệt cùng đề xuất này).
- Ai mở được trang Xu hướng thì đọc được báo cáo, giống dữ liệu hiện có (chủ nhà duyệt cùng đề xuất này).
- "paperclip" hiểu là mẩu tin ghim kẹp giấy (default).
- Nội dung viết bằng tiếng Việt, trích dẫn giữ nguyên văn kèm bản dịch (default).
- Danh sách chủ đề và giới hạn ký tự như mục Khuôn (default).
- Nhiều nguồn trong một ngày thì mỗi nguồn một nhóm, nhóm mới cập nhật đứng trước (default).

## Agent Task Assignment
| Task | Agent (CLI) | Lý do chọn | Status |
|------|-------------|------------|--------|
| T1 | Claude (phiên chính) | Ranh giới tin cậy, cần cẩn thận | pending |
| T2 | Claude (phiên chính) | Vừa làm trang này, đã nắm bố cục | pending |
| T3 | Claude (phiên chính) | Đụng mã bí mật | pending |
| T4 | Claude (phiên chính) | Triển khai production | pending |

Dồn một agent vì khối lượng nhỏ, bàn giao tốn hơn tự làm.

## Affected
| File / Symbol | Thay đổi |
|---|---|
| `backend/internal/api/trend_reports.go` | mới |
| `backend/internal/api/routes.go` | thêm các route `/api/trending/reports` |
| `k8s/backend.yaml` | thêm env `TREND_REPORT_TOKEN` từ secret, `optional: true` |
| `frontend/src/pages/TrendingPage.tsx`, `api.ts`, `i18n/*.json` | thêm chế độ Mẩu tin |
| `scripts/trend-push.py` | mới |

## Risks
- Khởi động lại backend làm nhạc đang phát có thể ngắt vài giây. RollingUpdate `maxUnavailable: 0` giảm rủi ro này.
- Backend chạy lại việc lấy GitHub trending khi khởi động (hành vi sẵn có).
- Nội dung ngoài có thể chứa mã độc hoặc link xấu: chỉ hiện chữ thuần, link chỉ `http(s)`, có test.
- Agent có thể tóm tắt sai dù đúng khuôn: máy không bắt được, nên mỗi mẩu luôn có link gốc.
- X đổi hoặc tắt oEmbed: trích dẫn vẫn nhận nhưng hiện "Chưa đối chiếu".
- `key`, tên nguồn hoặc ngày lạ có thể ghi ra ngoài thư mục: chỉ nhận `a-z0-9-`, tối đa 64 ký tự, có test.

## Render brief
- **T1:** agent đọc hướng dẫn (add) → gửi bảng kèm mã (add) → sai mã thì 401 và đếm lần sai (block) → sai khuôn thì 422 kèm danh sách lỗi (block) → đối chiếu trích dẫn với X (add) → không khớp thì 422 (block) → ghi file tạm rồi đổi tên (add).
- **T2:** người xem chọn ngày (legacy) → trang hỏi mẩu tin (add) → hiện điểm chính và các mẩu, bấm số để nhảy tới mẩu, bấm nguồn để mở bài gốc (add).
- **T3:** agent chạy `trend-push.py bang.json` → script kiểm thử trước → gửi thật.

## Self-review
- Phủ yêu cầu: hệ thống ngoài gửi vào (T1, T3), cập nhật báo cáo hôm nay (FR-002), chuẩn cozyroom và không tự do (FR-001, FR-008), mẩu tin kẹp giấy để lướt (T2, bản xem thử), trích dẫn từ X (FR-006), dùng với last30days (T3, T4).
- Không còn chỗ trống chờ điền.
- Tên thống nhất: `trend-reports`, `TREND_REPORT_TOKEN`, `trend-push.py`, `clips`, `points`.

## Origin
- **Draft:** `wiki/sources/draft/231226-trend-reports-be-fe.md`
- **Commit:** _(filled by `verify-before-commit`)_
- **Date promoted:** _(filled by `verify-before-commit`)_
