---
type: draft
title: Theo dấu mọi thứ trong nhà, xem ở một tab
status: approved
tags: [observability, trace, system, be, fe]
timestamp: 2026-12-26
task:
---

# 261226-trace-room-be-fe
**Type:** draft
**Status:** approved, chủ nhà duyệt 26/12/2026
**Tags:** observability, trace, system, be, fe
**Proposed:** 2026-12-26
**Nhánh:** `kiluz/fe-bia`
**Sequence diagram:** [261226-trace-room-seq.html](../../../html/261226-trace-room-seq.html)

## What
Phòng Hệ thống có tab **Theo dấu**. Tab nói bằng một câu là mọi thứ đang tốt hay đang hỏng ở đâu, và chạm vào một chỗ hỏng thì thấy từng bước của lượt đó, từ lúc ngón tay chạm tới lúc hỏng.

Yêu cầu của chủ nhà ngày 26/12/2026: "giờ tui cần 1 hệ thống tracing mọi thứ và visualize trong 1 tab ở cozyroom thiết kế với 0 lỗi".

Cách hiểu "0 lỗi", gồm hai vế: (a) bộ theo dấu không bao giờ làm hỏng hay làm chậm app; (b) không còn lỗi nào xảy ra mà không ai biết, và danh sách lỗi được dọn về 0.

## Context
- [[Stream observability findings]]: đợt tháng 7 đã nối số liệu vào Prometheus và Grafana. Hai bài học: bảng theo dõi trống rất lâu mà không ai hay, và cảnh báo Telegram chưa từng chạy vì thiếu mã bot. Người gác hỏng thì trông vẫn như mọi thứ đều tốt.
- [[180726-stream-observability-infra]]: có số đếm, chưa có dấu vết của từng lượt; `/api/debug/requests` mất sạch khi backend khởi động lại.
- [[K3s infra topology]], [[CozyArchitecture]]: ba bản frontend, một backend, một dịch vụ biểu mẫu cùng nằm trên máy nhà; bộ đọc hộ trang web và database dự phòng nằm ở máy khác.
- [[UrlPathStandard]]: đường dẫn mới đặt dưới `/api/`.
- [[241226-form-builder-be-fe]]: mẫu một dịch vụ nhỏ riêng, thư mục riêng, hỏng thì chỉ hỏng phần nó.
- Đo trực tiếp ngày 26/12/2026, chỉ đọc:
  - 24 giờ qua máy chủ nhạc trả lời hỏng 149 lần (sách 27, thống kê lượt nghe 24, nhận ngôn ngữ lời hát 22, phim 19, thống kê 16, nghe nhạc 16, playlist 8, còn lại 17). Một phần đến từ các lượt máy tự kiểm; hiện không tách ra được.
  - Lý do hỏng chỉ được gửi về trình duyệt, không được ghi lại ở đâu cả. 98 chỗ trong code trả lỗi kiểu này.
  - Sáng 23/12, trong một giờ có khoảng 7.000 lượt hỏi một bài hát không có thật (mã bài là mã giả của lượt thử). Không ai thấy.
  - Số đếm trong Prometheus vẫn chạy, giữ 30 ngày. Nhật ký của frontend mất mỗi lần lên bản mới.
  - Trình duyệt chỉ báo về khi nhạc hỏng (`/playback/error`). Trang trắng hay ảnh vỡ thì không báo. Lượt phát nhạc đã có mã riêng (`attempt_id`), dùng lại được.

## Ảnh hưởng tới code đang có
- Sửa: `nginx.conf` (dạng nhật ký, mã của lượt, đường `/api/trace`), `frontend/src/api.ts`, `frontend/src/PlayerContext.tsx`, `frontend/src/App.tsx`, `frontend/src/shell/rooms.ts`, `frontend/src/routes.ts`, tệp chữ Việt và Anh, `frontend/scripts/gate.sh`, `frontend/scripts/fe-ui-check.mjs`, `frontend/RULES.md`, `forms/main.go`, `backend/internal/api/routes.go`, `backend/internal/api/reqlog.go`, `backend/internal/db/db.go`, hai việc hằng ngày của Nhật Báo.
- Thay: `frontend/src/pages/RequestLogPage.tsx` (tab Nhật ký) được gộp vào tab mới, link cũ `/system/debug` dẫn sang.
- Thêm: thư mục `trace/` (dịch vụ riêng), `k8s/trace.yaml`, `frontend/src/trace/`.
- Có thể bị ảnh hưởng: `nginx.conf` sai một dòng thì cả app không mở được; thêm bước ghi vào lúc phát nhạc có thể làm chậm nhạc; backend phải khởi động lại một lần thì nhạc đang phát bị ngắt.
- Không đụng: dữ liệu trong database, kho nhạc, Prometheus và Grafana đang chạy.

## Global constraints
- CLAUDE.md: "TUYỆT ĐỐI KHÔNG ĐƯỢC ĐỤNG VÀO DATABASE". Dấu vết không đọc và không ghi database này. Không đổi mount của container đang chạy.
- Không phần nào của app được chờ bộ theo dấu. Gửi dấu xong là đi tiếp, không cần trả lời.
- Bộ theo dấu chỉ có quyền đọc nhật ký và trạng thái trong `cozyroom-k8s`, không có quyền sửa hay khởi động lại thứ gì.
- Không ghi: chữ người ta gõ để tìm, nội dung trò chuyện, ghi chú, câu trả lời biểu mẫu, mật khẩu, địa chỉ mạng. Không gửi dấu vết ra dịch vụ ngoài. Không đưa dấu vết thật vào repo, vì repo công khai.
- Chuỗi hiển thị đi qua `t()` (FE-I04). Trang mới phải có trong `rooms.ts` (FE-A14). Không thứ gì cử động mãi (FE-P10). Không sọc màu dọc một cạnh (FE-S06). Nút trên điện thoại cao ít nhất 44 px.
- `gate.sh` phải PASS trước khi đưa lên. Giữ bản cũ ở `:rollback`.

## Non-goals
- Không theo dấu bên trong AGs. Bản đầu chỉ biết AGs còn mở được không và nhanh hay chậm.
- Không tự sửa lỗi, không tự khởi động lại thứ gì.
- Không gửi Telegram hay email ở bản đầu, vì nhà chưa có mã bot.
- Không thay Prometheus và Grafana; tab mới đọc thêm số từ đó.
- Không đếm ai nghe gì để đánh giá thói quen. Phần đó đã có ở trang Thống kê.

## Approaches
- **A. Bộ theo dấu nhỏ của nhà** (CHỌN). Một dịch vụ riêng đọc nhật ký các phần đang ghi sẵn, nhận thêm tin từ trình duyệt, giữ trong thư mục riêng. App không biết có nó, nên nó hỏng thì app vẫn chạy và nó đọc bù sau. Tab đúng kiểu cozyroom. Nhược điểm: tự làm phần đọc và phần ghép. Giảm bớt bằng cách dùng mã lượt theo chuẩn chung (W3C Trace Context), sau này đổi sang bộ có sẵn được.
- **B. Bộ có sẵn: OpenTelemetry với Jaeger hoặc Tempo, xem bằng Grafana.** Nhiều tính năng nhất. Thêm ba tới bốn phần phải chạy và phải tải về, giao diện của kỹ sư, không hợp cozyroom, và backend phải gắn thư viện mới. Nhúng Grafana vào tab thì lại là "asset khác lạc quẻ".
- **C. Mở rộng trang Nhật ký đang có.** Nhanh nhất, chỉ sửa backend. Vẫn mất dấu khi khởi động lại, không thấy lỗi xảy ra trong trình duyệt, và chính backend hỏng thì không còn gì để xem.

## Plan
- [ ] **T1. Bộ theo dấu.** Dịch vụ `trace/`: đọc nhật ký, bỏ phần riêng tư, ghép theo mã, giữ 14 ngày, đọc bù khi vừa chạy lại.
- [ ] **T2. Mỗi lượt một mã.** Cổng vào và trình duyệt gắn mã cho từng lần chạm; trình duyệt báo trang hỏng, ảnh vỡ và thời gian chờ nhạc.
- [ ] **T3. Bên trong máy chủ nhạc.** Ghi từng bước: hỏi database, đổi định dạng nhạc, gọi dịch vụ ngoài, kèm lý do khi hỏng.
- [ ] **T4. Việc chạy ngầm và máy móc.** Báo sáng, xu hướng, truyện, biểu mẫu, database dự phòng, các phần vừa khởi động lại; và bộ theo dấu tự kiểm chính nó.
- [ ] **T5. Tab Theo dấu.** Một câu tình hình, sáu nơi, 24 giờ, danh sách chỗ hỏng, từng bước của một lượt.
- [ ] **T6. Dọn lỗi và báo.** Dấu nhỏ trên thẻ Hệ thống khi có chỗ hỏng mới; sửa hết các lỗi đang có trong danh sách.

## Requirements (FR)
- **FR-001**: Bộ theo dấu PHẢI ghi mọi lượt đi qua cổng vào: nơi hỏi, kết quả, thời gian, mã của lượt.
- **FR-002**: Khi bộ theo dấu tắt hoặc chậm, app PHẢI chạy y như không có nó; khi chạy lại PHẢI đọc bù phần đã lỡ mà nhật ký còn giữ.
- **FR-003**: Dấu vết PHẢI được làm sạch trước khi ghi xuống, theo danh sách không ghi ở Global constraints.
- **FR-004**: Dấu vết PHẢI có trần dung lượng 2 GB và tự xóa phần cũ; đầy thì bỏ phần cũ, không làm đầy ổ đĩa.
- **FR-005**: Một lần chạm PHẢI có một mã đi suốt trình duyệt, cổng vào, máy chủ nhạc và biểu mẫu.
- **FR-006**: Trình duyệt PHẢI báo trang hỏng, ảnh vỡ, yêu cầu không trả lời và thời gian từ lúc chạm tới lúc có tiếng.
- **FR-007**: Đường nhận tin từ trình duyệt PHẢI giới hạn cỡ và số lần, vì app mở ra internet.
- **FR-008**: Máy chủ nhạc PHẢI ghi từng bước lớn cùng lý do hỏng; người dùng chỉ nhận câu báo gọn, không lộ chi tiết máy.
- **FR-009**: Việc hằng ngày PHẢI để lại dấu bắt đầu và kết thúc; quá giờ mà chưa có dấu PHẢI bị tính là lỗi.
- **FR-010**: Mỗi 5 phút bộ theo dấu PHẢI tự thử một lượt; không thấy lượt thử thì tab ghi "mất dấu từ mấy giờ", không được hiện "tốt".
- **FR-011**: Lượt do máy tự kiểm PHẢI được đánh dấu và tách khỏi lượt của người.
- **FR-012**: Tab PHẢI mở đầu bằng một câu tình hình, rồi tới sáu nơi, 24 giờ và danh sách chỗ hỏng gom theo loại.
- **FR-013**: Chạm vào một chỗ hỏng PHẢI thấy từng bước của một lượt thật, bước hỏng có tên và lý do, không chỉ báo bằng màu.
- **FR-014**: Tab PHẢI chỉ mở được bằng mật khẩu chủ nhà, và dùng được trên điện thoại lẫn máy tính ở mọi giao diện.
- **FR-015**: Khi có chỗ hỏng mới, thẻ Hệ thống trong phòng PHẢI có dấu nhỏ đứng yên; xem rồi thì dấu mất.
- **FR-016**: Lỗi đã đóng mà xảy ra lại PHẢI tự mở lại.

## Success criteria (SC)
- **SC-001**: Chủ nhà mở tab và nói được "đang tốt" hay "đang hỏng ở đâu" trong 5 giây, không cần hỏi ai.
- **SC-002**: Từ một chỗ hỏng tới bước gây hỏng mất không quá hai lần chạm.
- **SC-003**: Người nghe nhạc không nhận ra có thêm bộ theo dấu: thời gian từ lúc chạm tới lúc có tiếng không tăng quá 1%.
- **SC-004**: Không còn lỗi nào người trong nhà gặp mà tab không có.
- **SC-005**: Trong bảy ngày liên tiếp sau T6, danh sách chỗ hỏng do cozyroom gây ra bằng 0.
- **SC-006**: Tắt bộ theo dấu một giờ thì không ai trong nhà nhận ra, và tab sau đó vẫn có đủ giờ đó.

Bằng chứng ở tầng máy: kiểm thử của `trace/` (làm sạch, trần dung lượng, đọc bù, dữ liệu rác); lượt kiểm "cố ý làm hỏng" cho từng nơi rồi xem tab có gọi đúng tên không; đo thời gian có tiếng trước và sau; luật mới trong `RULES.md` cùng kiểm tra trong `fe-ui-check.mjs` có tự thử.

## Assumptions
- **Ai xem được tab?** Chủ nhà chốt 26/12/2026: chỉ người có mật khẩu chủ nhà, giống trang Nhật ký.
- **Ghi gì về người trong nhà, giữ bao lâu?** Chủ nhà chốt 26/12/2026: ghi trang nào được mở, bài nào được phát, giờ, loại máy và một mã máy ngẫu nhiên; chi tiết giữ 14 ngày, tổng theo ngày giữ 1 năm, trên máy nhà. Không ghi chữ gõ tìm kiếm, trò chuyện, ghi chú, câu trả lời biểu mẫu, địa chỉ mạng.
- **Có được khởi động lại máy chủ nhạc một lần không?** Chủ nhà chốt 26/12/2026: có, một lần, lúc không ai nghe. Đoạn sửa mục GitHub đang chờ lên theo cùng lần này.
- (default) Tab tên "Theo dấu", nằm trong phòng Hệ thống, thay cho tab Nhật ký; không thêm cửa mới ở Trang chủ.
- (default) Sáu nơi: Máy của bạn, Cổng vào, Máy chủ nhạc, Kho dữ liệu, Bên ngoài, Việc chạy ngầm.
- (default) Dịch vụ viết bằng Go như `forms/`, lưu bằng tệp, một bản, trần bộ nhớ 256 MB.
- (default) Khung trang: một câu lớn rồi một cột kể chuyện, giao diện ăn theo cozyroom. Không làm kiểu bảng điều khiển đầy ô số.
- (default) Hình mẫu của tab nằm ngay trong trang đề xuất; duyệt đề xuất là duyệt luôn bố cục này.

## Agent Task Assignment
| Task | Agent (CLI) | Lý do chọn | Status |
|---|---|---|---|
| T1 | Claude | Đụng phần riêng tư và quyền đọc nhật ký | pending |
| T2 | Claude | Đụng cổng vào, sai một dòng là cả app không mở | pending |
| T3 | Claude | Đụng đường phát nhạc và database của máy chủ thật | pending |
| T4 | Claude | Dùng chung dạng dấu với T1 | pending |
| T5 | Claude | Phải nhìn bằng mắt trên nhiều giao diện | pending |
| T6 | Claude | Tìm nguyên nhân gốc của từng lỗi đang có | pending |

Giao cả cho một agent vì sáu việc dùng chung một dạng dấu vết và đều đụng bản đang chạy.

## Self-review
- Phủ yêu cầu: "hệ thống tracing" về T1 và T2; "mọi thứ" về T2 (trình duyệt, cổng vào), T3 (máy chủ nhạc), T4 (việc ngầm, máy móc); "visualize trong 1 tab" về T5; "0 lỗi" về FR-002, FR-010 (người gác không làm hỏng app, không báo tốt giả) và T6 (dọn lỗi về 0).
- Placeholder: ba câu hỏi đã được chủ nhà chốt ngày 26/12/2026; không còn chỗ bỏ trống nào khác.
- Tên gọi: `trace/`, `/api/trace`, `k8s/trace.yaml`, `frontend/src/trace/`, tab "Theo dấu" dùng thống nhất.
- Đã sửa khi soát: ý đầu là để cổng vào gửi thẳng dấu sang bộ theo dấu. Cách đó làm cổng vào không mở được nếu không tìm thấy bộ theo dấu lúc khởi động, nên đổi sang bộ theo dấu tự đọc nhật ký.

## Origin
- **Draft:** `wiki/sources/draft/261226-trace-room-be-fe.md`
- **Commit:** _(filled by verify-before-commit)_
- **Date promoted:** _(filled by verify-before-commit)_
