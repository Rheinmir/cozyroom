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
**Sequence diagram:** chưa render. Luồng nằm ở `## Render brief`.

## What
Trang Xu hướng có thêm mục "Báo cáo" theo ngày. Hệ thống ngoài (last30days, một script, một agent) gửi bài vào qua một địa chỉ có mã riêng. Gửi lại cùng nguồn trong cùng ngày thì bài cũ được thay bằng bài mới.

## Context
- [[TrendingInsights]]: dữ liệu hiện tại chỉ là repo GitHub, máy chủ tự lấy 12 giờ một lần và lưu ở `trending_repos`, `trending_daily`, `trending_star_history`. Không có chỗ cho bài viết.
- [[TrendingChartMode]]: các biểu đồ của trang. Hai biểu đồ theo ngôn ngữ đã bỏ ngày 23/12/2026 theo yêu cầu chủ nhà.
- [[MCPServer]]: `/mcp` trên `music.giatbh.io.vn` đang mở, không hỏi mã, và có công cụ ghi (`delete_playlist`, `download_youtube`, `forget`). Vì vậy không đặt công cụ đăng báo cáo ở đó.
- `backend/internal/api/ownerpw.go`: mẫu kiểm mật khẩu chủ nhà có giới hạn số lần sai. Dùng lại cách làm này.
- last30days xuất ra file Markdown trong `~/Documents/Last30Days/`.

## Global constraints
- CLAUDE.md: "TUYỆT ĐỐI KHÔNG ĐƯỢC ĐỤNG VÀO DATABASE". Tính năng này không thêm bảng và không ghi vào Postgres.
- CLAUDE.md: "KHÔNG BAO GIỜ recreate container mà không xác nhận DB path với user". Triển khai backend cần chủ nhà đồng ý. `DATABASE_URL` và mọi mount giữ nguyên.
- Không thêm thư viện mới. Frontend đã có `react-markdown` và `remark-gfm`.
- Chuỗi hiển thị đi qua `t()` (FE-I04). `gate.sh` phải PASS trước khi deploy.
- Mã gửi bài không in ra chat, log hay commit.

## Non-goals
- Không tự chạy last30days theo lịch.
- Không sửa cách lấy và chấm điểm repo GitHub.
- Không có trình soạn bài trong app.
- Không khóa `/mcp` trong đề xuất này. Đó là việc riêng, cần quyết định riêng.

## Approaches
**A. Địa chỉ HTTP + mỗi báo cáo một file trong `/data/trend-reports/`** (CHỌN)
Mọi hệ thống gửi được bằng một lệnh. Không đụng database, dễ sao lưu, xóa file là gỡ được bài. Nhược điểm: không tìm kiếm toàn văn, và chỉ đúng khi backend chạy một bản (hiện `replicas: 1`).

**B. Bảng mới trong Postgres**
Truy vấn dễ hơn, chạy được nhiều bản. Nhược điểm: phải thay đổi database production, trong khi bản dự phòng đang hỏng.

**C. Công cụ MCP `publish_trend_report`**
Agent gọi thẳng được. Nhược điểm: `/mcp` không có xác thực nên ai cũng đăng bài được; script thường khó dùng.

## Plan
- [ ] T1 Backend: `internal/api/trend_reports.go` với GET, POST, DELETE `/api/trending/reports`, kiểm mã, ghi file, kèm test Go
- [ ] T2 Frontend: mục "Báo cáo" ở đầu trang Xu hướng, danh sách ngày gồm cả ngày có báo cáo, kèm check trong `fe-ui-check.mjs`
- [ ] T3 Kết nối: `scripts/trend-push.py` gửi một file Markdown, tài liệu ngắn cho hệ thống khác, tạo mã và secret k8s
- [ ] T4 Triển khai và gửi thử một báo cáo last30days thật

## Requirements (FR)
- **FR-001**: Hệ thống PHẢI nhận báo cáo gồm tiêu đề, nội dung Markdown, tên nguồn, ngày (mặc định hôm nay theo giờ Việt Nam) và danh sách link tùy chọn.
- **FR-002**: Cùng nguồn và cùng ngày PHẢI ghi đè bài cũ, trừ khi bên gửi đặt `id` riêng.
- **FR-003**: Gửi và xóa PHẢI có mã đúng. Máy chủ chưa cài mã thì PHẢI từ chối tất cả.
- **FR-004**: Mã này CHỈ dùng được cho báo cáo xu hướng, không mở quyền chủ nhà.
- **FR-005**: Nội dung PHẢI hiển thị an toàn: không chạy HTML thô, link chỉ `http` và `https`, không tải ảnh từ ngoài.
- **FR-006**: Bài quá 200 KB, sai ngày hoặc thiếu tiêu đề PHẢI bị từ chối kèm lý do đọc được.
- **FR-007**: Trang Xu hướng PHẢI hiện báo cáo của ngày đang chọn, kể cả ngày không có dữ liệu GitHub.

## Success criteria (SC)
- **SC-001**: Chủ nhà chạy một lệnh sau khi nghiên cứu xong và thấy bài trên trang trong vòng 1 phút, không cần triển khai lại app.
- **SC-002**: Gửi bản cập nhật trong ngày thì người xem chỉ thấy một bài mới nhất, không thấy bài trùng.
- **SC-003**: Người không có mã không đăng, sửa hay xóa được bài nào.
- **SC-004**: Đọc một báo cáo dài thoải mái trên cả điện thoại và màn hình 2.560 px.

## Assumptions
- Lưu bằng file trong `/data/trend-reports/`, giữ đến khi bị xóa (chủ nhà duyệt cùng đề xuất này).
- Mã riêng, tạo ngẫu nhiên, lưu ở secret k8s `cozyroom-trend` và file chỉ chủ máy đọc được `~/.config/cozyroom/trend-token` (chủ nhà duyệt cùng đề xuất này).
- Ai mở được trang Xu hướng thì đọc được báo cáo, giống dữ liệu hiện có (chủ nhà duyệt cùng đề xuất này).
- Báo cáo nằm trên biểu đồ, mục dài thu gọn còn khoảng 12 dòng và có nút đọc tiếp (default).
- Bài mới nhất đứng đầu khi một ngày có nhiều nguồn (default).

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
| `backend/internal/api/routes.go` | thêm 3 route |
| `k8s/backend.yaml` | thêm env `TREND_REPORT_TOKEN` từ secret, `optional: true` |
| `frontend/src/pages/TrendingPage.tsx`, `api.ts`, `i18n/*.json` | thêm mục Báo cáo |
| `scripts/trend-push.py` | mới |

## Risks
- Khởi động lại backend làm nhạc đang phát có thể ngắt vài giây. RollingUpdate `maxUnavailable: 0` giảm rủi ro này.
- Backend chạy lại việc lấy GitHub trending khi khởi động (hành vi sẵn có).
- Nội dung ngoài có thể chứa mã độc hoặc link xấu: FR-005 chặn, có test.
- `id` lạ có thể ghi ra ngoài thư mục: chỉ nhận `a-z0-9-`, tối đa 64 ký tự, có test.

## Render brief
- **T1:** hệ thống ngoài gửi bài kèm mã (add) → backend so mã (add) → sai thì trả 401 và đếm lần sai (block) → đúng thì kiểm ngày, kích thước (add) → ghi file tạm rồi đổi tên (add) → trả địa chỉ bài.
- **T2:** người xem chọn ngày (legacy) → trang hỏi repo GitHub (legacy) và báo cáo (add) → hiện báo cáo trên biểu đồ.
- **T3:** chủ nhà chạy `trend-push.py bao-cao.md` → script đọc mã từ file → gửi bài.

## Self-review
- Phủ yêu cầu: hệ thống ngoài gửi vào (T1, T3), cập nhật báo cáo hôm nay (FR-002, T1), hiện lên trang (T2), dùng với last30days (T3, T4). Bỏ chia ngôn ngữ đã làm riêng, không nằm trong SPEC này.
- Không còn chỗ trống chờ điền.
- Tên thống nhất: `trend-reports`, `TREND_REPORT_TOKEN`, `trend-push.py`.

## Origin
- **Draft:** `wiki/sources/draft/231226-trend-reports-be-fe.md`
- **Commit:** _(filled by `verify-before-commit`)_
- **Date promoted:** _(filled by `verify-before-commit`)_
