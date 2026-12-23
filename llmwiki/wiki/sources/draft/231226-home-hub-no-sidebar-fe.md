---
type: draft
title: Trang chủ là nơi chọn chức năng, bỏ thanh bên dùng chung
status: approved
tags: [shell, navigation, home, fe]
timestamp: 2026-12-23
task:
---

# 231226-home-hub-no-sidebar-fe
**Type:** draft
**Status:** approved (chủ nhà: "deploy luôn", 23/12/2026)
**Tags:** shell, navigation, home, fe
**Proposed:** 2026-12-23
**Nhánh:** `kiluz/fe-bia`
**Bản xem thử:** `frontend/prototypes/home-hub-2312/1-cac-phong.html` (chọn), `2-muc-luc.html`, `3-luoi-icon.html`. Bìa album lấy từ `prototypes/redesign-2212/data`, chỉ có trên máy vì repo công khai.
**Sequence diagram:** chưa render. Luồng nằm ở `## Render brief`.

## What
Bỏ thanh bên dùng chung trên máy tính. Trang chủ hiện tám phòng. Vào một phòng thì phòng đó dùng cả bề ngang màn hình và chỉ có menu của riêng nó. Nút Trang chủ đưa về chỗ chọn phòng.

Yêu cầu của chủ nhà ngày 23/12/2026: "cozyroom gốc giờ ấn vào home để redirect về các chức năng thay vì dùng chung 1 sidebar".

## Context
- `llmwiki/wiki/concepts/UrlPathStandard.md`: `/` là trang chọn chức năng. Mọi địa chỉ giữ nguyên trong đề xuất này.
- `llmwiki/wiki/concepts/MobileUI.md`: điện thoại dùng thanh tab dưới, máy tính dùng thanh bên. Trang này sẽ cần sửa sau khi làm xong.
- `frontend/src/shell/modules.ts`: 16 mục, dùng chung cho thanh bên và Trang chủ. Hai chỗ đang lặp lại nhau.
- [[231226-trend-reports-be-fe]]: phòng Nhật Báo. Ba trang mẫu của nó đã bỏ thanh bên và có nút Trang chủ.
- Chủ nhà đã chọn bố cục "Một tay" và kiểu "Bìa" ngày 22–23/12/2026.

## Global constraints
- "⚠️ TUYỆT ĐỐI KHÔNG ĐƯỢC ĐỤNG VÀO DATABASE ⚠️". Việc này chỉ sửa frontend.
- Mọi địa chỉ trong `frontend/src/routes.ts` giữ nguyên.
- `frontend/RULES.md`: đích chạm ≥ 44 px, chữ ≥ 4,5:1 ở cả ba giao diện, dùng hết bề ngang (FE-A12), thứ hiếm khi đổi thì gập lại (FE-A13).
- Chạy skill `frontend-index` trước khi sửa `frontend/src/`.
- Đưa lên bằng `gate.sh`, gắn `:rollback` trước, sau đó chạy `frontend/scripts/check-pods.sh`.

## Non-goals
- Không đổi nội dung bên trong từng phòng, trừ phần đầu trang.
- Không đổi máy chủ, API hay dữ liệu.
- Không đổi trình phát nhạc và màn hình đang phát.

## Tám phòng
| Phòng | Trang con | Mục cũ |
|---|---|---|
| Nhạc | Thư viện, Bài hát, Album, Nghệ sĩ, Playlists, Khám phá, Thống kê nghe | library, tracks, albums, artists, playlists, discover, music_stats |
| Nhật Báo | Điểm tin, Báo cáo, Phân tích | trending |
| Phim | không | films |
| Sách | không | books |
| Truyện tranh | không | comics |
| Ghi chú | không | notes |
| Trợ lý AI | Trò chuyện, Thống kê AI | ai, ai_stats |
| Hệ thống | Công cụ, Nhật ký | tools, request_log |

## Approaches
| | Ưu | Nhược |
|---|---|---|
| **1. Các phòng (chọn)** | Mỗi ô cho thấy thứ bên trong: bìa album, tít báo hôm nay, số tập phim. Nhìn là biết, không cần đọc. | Nhiều màu, phải nuôi hình cho từng ô. |
| 2. Mục lục chữ lớn | Đọc nhanh nhất, nhẹ nhất. | Khô, ít cảm giác nhà mình. |
| 3. Lưới biểu tượng | Quen như màn hình điện thoại. | Không cho biết bên trong có gì mới. |

Cả ba hiện đủ tám phòng trên màn hình đầu ở 1366×768, 1920×1080 và 390×844 (`measure.json`).

**Cái giá chung:** đang ở phòng này muốn sang phòng khác phải bấm hai lần thay vì một. Đổi lại, trang nào cũng rộng thêm 256 px trên máy tính.

## Plan
- [x] T1. Khung app: bỏ thanh bên, thêm thanh đầu phòng (nút Trang chủ, tên phòng, trang con, ô tìm nhạc trong phòng Nhạc).
- [x] T2. Trang chủ mới theo bố cục 1, dữ liệu thật; "Tùy chỉnh" chứa giao diện, ngôn ngữ, Last.fm, âm thanh nền, cài app.
- [x] T3. Điện thoại: thanh bốn tab chỉ còn ở phòng Nhạc; phòng khác có nút Trang chủ ở góc dưới bên trái, cạnh trình phát nhỏ.
- [x] T4. Sửa bài kiểm tra và luật: `fe-ui-check.mjs`, FE-A13, `MobileUI.md`.

## Requirements (FR)
- **FR-001**: Trên máy tính, hệ thống PHẢI không còn thanh bên dùng chung ở bất kỳ trang nào.
- **FR-002**: Trang chủ PHẢI dẫn tới đủ tám phòng, và cả 16 mục cũ PHẢI vào được từ Trang chủ hoặc menu của phòng.
- **FR-003**: Mọi phòng PHẢI có nút Trang chủ ở một chỗ cố định: góc trên bên trái trên máy tính, góc dưới bên trái trên điện thoại. Phòng Nhật Báo đặt nút này ở đầu bên trái của dòng chọn phần. Ngoại lệ: lúc đang đọc sách, truyện hay xem phim toàn màn hình thì nút ẩn như thanh bên bây giờ.
- **FR-004**: Menu trong phòng PHẢI chỉ chứa trang con của phòng đó.
- **FR-005**: Chuyển phòng PHẢI không làm nhạc đang phát dừng lại.
- **FR-006**: Số bài, số tập, tít báo trên Trang chủ PHẢI là dữ liệu thật; tải không được thì ô vẫn bấm được và không hiện số.
- **FR-007**: Nút lùi của trình duyệt PHẢI đưa về trang trước, và địa chỉ cũ PHẢI vẫn mở đúng.
- **FR-008**: Ô Sách và Truyện tranh PHẢI không hiện tên hay bìa của mục bị đánh dấu nhạy cảm.

## Success criteria (SC)
- **SC-001**: Người trong nhà mở app là thấy đủ mọi chức năng mà không phải cuộn, trên laptop 13 inch và iPhone.
- **SC-002**: Từ bất kỳ phòng nào về Trang chủ chỉ mất một lần bấm; sang phòng khác mất hai.
- **SC-003**: Trên iPhone, về Trang chủ bằng ngón cái mà không phải đổi tay.
- **SC-004**: Danh sách album trên laptop hiện thêm ít nhất một cột so với bây giờ.

## Assumptions
- Tám phòng như bảng trên, 16 mục gộp lại. (default)
- "Xu hướng" đổi tên thành "Nhật Báo" ở Trang chủ. (default)
- Bố cục Trang chủ: các ô to nhỏ khác nhau, kiểu "Bìa" đang chạy. (default)
- "Nghe tiếp" bỏ khỏi Trang chủ vì trình phát ở cạnh dưới đã hiện đúng bài đó. (default)
- Phòng Nhạc trên điện thoại giữ thanh bốn tab đang có. (default)
- Kích thước ô cố định, không xếp lại theo thói quen, để tay nhớ chỗ. (default)

## Agent Task Assignment
| Task | Agent (CLI) | Lý do chọn | Status |
|---|---|---|---|
| T1 | Claude | Đụng khung app, mọi trang đều chịu ảnh hưởng | done |
| T2 | Claude | Cùng mã giao diện với T1 | done |
| T3 | Claude | Cùng file khung app với T1 | done |
| T4 | Claude | Bài kiểm tra phải đi cùng thay đổi | done |

## Affected
- `frontend/src/shell/AppShell.tsx`, `AppShell.css`: bỏ cột thanh bên.
- `frontend/src/shell/DesktopSidebar.tsx`, `DesktopSidebar.css`: xóa, thay bằng thanh đầu phòng.
- `frontend/src/shell/modules.ts`: nhóm theo phòng thay cho `music` và `other`.
- `frontend/src/shell/TabBar.tsx`, `MiniPlayer`: chỉ hiện tab ở phòng Nhạc.
- `frontend/src/pages/HomePage.tsx`, `HomePage.css`.
- `frontend/src/styles/tokens.css`: bỏ `--side-w`, tính lại `--gutter`.
- `frontend/src/DialogContext.css`, `frontend/src/ui/Sheet.css`: đang canh giữa theo `--side-w`.
- `frontend/scripts/fe-ui-check.mjs` dòng 281, 646–666, 719–721; `frontend/RULES.md` FE-A13.

## Risks
- Hộp thoại và bảng kéo lệch giữa màn hình nếu sót chỗ dùng `--side-w`. Kiểm bằng ảnh chụp ở cả hai cỡ màn hình.
- Phòng Nhạc có bảy trang con: ở cửa sổ hẹp hàng menu phải kéo ngang.
- Người quen thanh bên sẽ thấy lạ. Bản cũ giữ ở `:rollback` để lùi lại.

## Render brief
1. (có sẵn) Mở `/`. (thêm) Trang chủ vẽ tám phòng ngay, rồi điền số và hình khi tải xong.
2. (thêm) Bấm một phòng: ô phóng to thành phòng. Địa chỉ đổi như trước.
3. (có sẵn) Trình phát nằm ngoài phần chuyển trang nên nhạc không ngắt.
4. (thêm) Bấm Trang chủ: về `/`, đúng chỗ cũ.
5. (chặn) Tải số liệu lỗi: ô chỉ hiện tên phòng.

## Khác với bản mẫu
- Ô Nhật Báo hiện dự án GitHub nổi trong ngày, vì tờ báo mỗi sáng chưa có. Trang bên trong vẫn là "Xu hướng trên GitHub".
- Bìa ở ô Nhạc là các album được nghe nhiều nhất 90 ngày.
- Phim, Sách không hiện lại tên phòng trên thanh đầu, vì tiêu đề trang ngay dưới đã nói.
- Không có hiệu ứng ô phóng to thành phòng.
- Lề trang tính lại: nội dung rộng tối đa 2.464 px thay cho 2.304 px.

## Self-review
- Phủ yêu cầu: bỏ thanh bên ở T1; Trang chủ dẫn tới chức năng ở T2; điện thoại ở T3.
- Đã thử bản mẫu: mở và về từ cả tám phòng, đổi giao diện, nút lùi, đi vòng qua Nhật Báo rồi về, ở hai cỡ màn hình và cả ba bố cục: 0 lỗi.
- Mã thật: `gate.sh` có thêm hai bài kiểm (FE-A14 và tám ô vừa màn hình). Chưa thử: iPhone thật.

## Origin
- **Draft:** `wiki/sources/draft/231226-home-hub-no-sidebar-fe.md`
- **Commit:** _(filled by verify-before-commit)_
- **Date promoted:** _(filled by verify-before-commit)_
