---
type: draft
title: Trang tạo biểu mẫu, link trả lời và tệp PDF để in
status: proposed
tags: [forms, pdf, theme, be, fe]
timestamp: 2026-12-24
task:
---

# 241226-form-builder-be-fe
**Type:** draft
**Status:** proposed
**Tags:** forms, pdf, theme, be, fe
**Proposed:** 2026-12-24
**Nhánh:** `kiluz/fe-bia`
**Tiến độ:** chủ nhà đồng ý 24/12/2026, gồm cả bốn điều ở mục Assumptions và việc cài Chromium; T1 xong; chủ nhà chọn "cả 3 dạng" ngày 24/12/2026; đang làm T2 đến T6 theo [[241226-form-builder-be-fe-PLAN]]
**Sequence diagram:** [241226-form-builder-seq.html](../../../html/241226-form-builder-seq.html)

## What
Cozyroom có thêm trang **Biểu mẫu**: soạn form như Google Forms, gửi link cho người khác trả lời, xem câu trả lời, và tải form thành tệp PDF để in. Form mặc giao diện nào của cozyroom cũng được.

Yêu cầu của chủ nhà ngày 24/12/2026: "Thêm trang tạo form giống google form gồm đủ thành phần nhập và view mode để tạo link online và tải file in pdf, ăn theo các theme khác nhau của cozyroom".

## Context
- [[UrlPathStandard]]: địa chỉ trang khai ở `frontend/src/routes.ts`, tab của phòng khai ở `frontend/src/shell/rooms.ts`. Không đặt tiền tố trùng `/mcp`, `/api`, `/stream`, `/hls`, `/metrics`. `/f/` chưa ai dùng.
- [[231226-home-hub-no-sidebar-fe]]: Trang chủ có đúng tám cửa vừa một màn hình, trong phòng chỉ có tab của phòng đó (FE-A14, FE-A21).
- [[231226-theme-worlds-fe]]: 19 giao diện, màu và khung lấy từ biến chung, nên trang mới tự ăn theo nếu chỉ dùng biến.
- [[230726-kanban-quick-note-be-fe]]: kéo thả bằng tính năng sẵn của trình duyệt, kèm nút lên xuống cho điện thoại.
- Khóa của chủ nhà: `backend/internal/api/ownerpw.go`. Mật khẩu nằm trong Secret `cozyroom-owner`, gửi ở header `X-Owner-Password`, thiếu mật khẩu thì khóa hết, gõ sai 10 lần một phút thì chặn. Phòng Ghi chú đang dùng khóa này cho cả việc xem.
- Database thật là Postgres 16. Chưa thấy lịch sao lưu tự động nào cho nó. Khởi động lại backend thì nhạc đang phát bị ngắt, và nhánh này còn mã backend chưa đưa lên.
- Image backend không có trình duyệt để dựng PDF. Repo cũng chưa có thư viện tạo PDF; `react-pdf` chỉ để xem.
- App đã mở ra internet, không có cổng đăng nhập phía trước. Vì vậy ai có link cũng tới được trang trả lời.

## Ảnh hưởng tới code đang có
- Sửa: `nginx.conf`, `frontend/src/routes.ts`, `frontend/src/shell/rooms.ts`, `frontend/src/App.tsx`, `frontend/src/theme.ts`, tệp chữ Việt và Anh, `frontend/scripts/fe-ui-check.mjs`, `frontend/scripts/gate.sh`, `frontend/RULES.md`, [[UrlPathStandard]].
- Thêm: thư mục `frontend/src/forms/`, thư mục `forms/` (dịch vụ riêng), `k8s/forms.yaml`.
- Có thể bị ảnh hưởng: phòng Ghi chú có thêm hàng tab; `nginx.conf` sai một dòng thì cả app không mở được; trình duyệt dựng PDF ăn bộ nhớ của máy chủ, hiện đã dùng 67%.
- Không đụng: backend nhạc, database, kho nhạc.

## Global constraints
- CLAUDE.md: "TUYỆT ĐỐI KHÔNG ĐƯỢC ĐỤNG VÀO DATABASE". Biểu mẫu không đọc và không ghi database này.
- Không khởi động lại backend, không đổi mount của container đang chạy.
- Không đưa câu trả lời, mật khẩu hay tệp người ta gửi vào repo, vì repo công khai.
- Chuỗi hiển thị đi qua `t()` (FE-I04). Trang mới phải có trong `rooms.ts` (FE-A14). Không thứ gì cử động mãi (FE-P10). Nút trên điện thoại cao ít nhất 44 px.
- `gate.sh` phải PASS trước khi đưa lên. Giữ bản cũ ở `:rollback`.
- Không gửi nội dung form hay câu trả lời ra dịch vụ ngoài.

## Non-goals
- Không rẽ nhánh theo câu trả lời, không chấm điểm, không mã QR trong bản đầu.
- Không nhiều người cùng soạn một form.
- Không gửi email báo có câu trả lời, không nối Google Sheets.
- Không nhập form có sẵn từ Google Forms.

## Approaches
**Giữ dữ liệu ở đâu**
- **A. Dịch vụ nhỏ riêng cho biểu mẫu** (CHỌN). Có thư mục dữ liệu riêng trên máy nhà. Không đụng database, không ngắt nhạc, hỏng thì chỉ hỏng biểu mẫu. Nhược điểm: thêm một thứ phải chạy và phải sao lưu.
- **B. Làm trong backend nhạc, thêm bảng vào database.** Ít thứ phải chạy hơn. Phải đụng database, khởi động lại backend và kéo theo mã backend chưa đưa lên.
- **C. Không có máy chủ, form nằm gọn trong link.** Nhanh nhất, nhưng không thu được câu trả lời, nên không giống Google Forms.

**Tạo PDF bằng cách nào**
- **P1. Máy chủ mở đúng trang form rồi lưu thành PDF** (CHỌN). Bấm một lần là có tệp, giống hệt trên mọi máy, giữ khung và phông của giao diện. Cần cài trình duyệt Chromium vào image của dịch vụ mới (gói có sẵn của Alpine). Chỉ bật khi có người tải, mỗi lần một tệp, xong thì tắt.
- **P2. Mở hộp thoại in của trình duyệt.** Không tốn gì của máy chủ. Người dùng phải tự chọn "Lưu thành PDF", và mỗi trình duyệt ra một kiểu.
- **P3. Thư viện vẽ PDF trong trang.** Không cần máy chủ, nhưng phải vẽ lại từng giao diện bằng tay và khó giống.

## Plan
- [x] **T1. Ba bản mẫu bấm được.** Ba cách bố trí trang soạn form và trang trả lời, xem trên máy tính và điện thoại. Chủ nhà chọn một bản rồi mới làm tiếp.
- [ ] **T2. Dịch vụ giữ biểu mẫu.** Lưu form, câu trả lời và tệp đính kèm; khóa phần của chủ nhà; giới hạn số lần gửi; chép dự phòng mỗi ngày.
- [ ] **T3. Trang soạn form.** Tab "Biểu mẫu" trong phòng Ghi chú: danh sách form, thêm, sửa, xếp lại câu hỏi, chọn giao diện, xem thử, mở và đóng link.
- [ ] **T4. Trang trả lời theo link** `/f/<mã>`: mặc giao diện của form, kiểm câu bắt buộc, gửi và báo đã nhận.
- [ ] **T5. Xem câu trả lời.** Bảng từng người, biểu đồ tổng hợp từng câu, tải tệp bảng tính.
- [ ] **T6. Tải PDF.** Form trống để điền tay và bản đã điền; chọn giữ màu hoặc tiết kiệm mực.

## Requirements (FR)
- **FR-001**: Trang soạn PHẢI có đủ các loại câu: chữ ngắn, đoạn văn, email, số điện thoại, số, link; chọn một, chọn nhiều, danh sách thả xuống, có hoặc không; thang điểm, sao; lưới chọn một, lưới chọn nhiều; ngày, giờ, ngày và giờ; tệp đính kèm; chữ ký.
- **FR-002**: Trang soạn PHẢI có các khối trình bày: tiêu đề phần, đoạn chữ, ảnh, ngắt trang.
- **FR-003**: Mỗi câu PHẢI đặt được mô tả, bắt buộc hay không, và giới hạn phù hợp (độ dài, khoảng số, số lựa chọn). Chọn một và chọn nhiều có thêm ô "Khác".
- **FR-004**: Câu hỏi PHẢI xếp lại, nhân đôi và xóa được, trên máy tính lẫn điện thoại. Xóa thì hoàn tác được.
- **FR-005**: Bản đang soạn PHẢI tự lưu. Chế độ xem thử PHẢI cho thấy đúng thứ người trả lời sẽ thấy.
- **FR-006**: Chủ nhà PHẢI tạo được link `/f/<mã>`, đóng, mở lại và đặt ngày hết hạn. Mã đủ dài để không đoán được.
- **FR-007**: Form PHẢI giữ giao diện đã chọn cho mọi người mở link, và không làm đổi giao diện riêng của người đó.
- **FR-008**: Trang trả lời PHẢI chỉ ra câu thiếu hoặc sai ngay tại câu đó, và giữ phần đã điền khi mất mạng.
- **FR-009**: Dịch vụ PHẢI tự kiểm lại mọi câu trả lời, giới hạn số lần gửi, và không cho người ngoài đọc câu trả lời.
- **FR-010**: Tệp đính kèm PHẢI bị giới hạn loại và 10 MB mỗi tệp, chỉ chủ nhà tải được, và chỉ tải về chứ không mở chạy trong app.
- **FR-011**: Chủ nhà PHẢI xem được từng câu trả lời, tổng hợp theo câu, xóa từng câu trả lời và tải tệp CSV.
- **FR-012**: Nút PDF PHẢI tải về một tệp khổ A4 đúng giao diện của form, có ô trống để điền tay; câu hỏi không bị cắt đôi giữa hai trang.
- **FR-013**: Bản PDF PHẢI có hai kiểu: "Tiết kiệm mực" (nền trắng, giữ khung và phông) và "Giữ màu". Giao diện tối mở sẵn ở "Tiết kiệm mực".
- **FR-014**: Dữ liệu biểu mẫu PHẢI được chép dự phòng mỗi ngày, giữ 14 bản, và có cách khôi phục đã thử.
- **FR-015**: Khi dịch vụ biểu mẫu hỏng, nhạc và các phòng khác PHẢI vẫn chạy bình thường.

## Success criteria (SC)
- **SC-001**: Người mới soạn xong một form 5 câu và có link gửi đi trong 3 phút.
- **SC-002**: Người nhận link trả lời xong trên điện thoại mà không cần đăng nhập hay phóng to.
- **SC-003**: Bấm một lần là có tệp PDF, chờ không quá 10 giây với form 20 câu.
- **SC-004**: Tờ in ra điền được bằng bút: mọi câu đều có chỗ viết hoặc ô đánh dấu.
- **SC-005**: Đổi giao diện thì cả trang soạn, trang trả lời và PDF đổi theo, ở cả 19 giao diện.
- **SC-006**: Người có link không xem được câu trả lời của người khác.

Bằng chứng ở tầng máy: kiểm thử của dịch vụ `forms/` (khóa, giới hạn, dữ liệu sai, khôi phục bản chép); luật mới trong `RULES.md` cùng kiểm tra soạn, gửi và tải PDF trong `fe-ui-check.mjs` có tự thử; đo cỡ trang và chữ của PDF cho 19 giao diện.

## Assumptions
- **Ai mở và trả lời được link?** Chủ nhà chốt 24/12/2026: ai có link cũng trả lời được, không cần đăng nhập; chủ nhà đóng link lúc nào cũng được.
- **Ai được tạo form và xem câu trả lời?** Chủ nhà chốt 24/12/2026: chỉ người có mật khẩu chủ nhà, giống phòng Ghi chú.
- **Câu trả lời giữ ở đâu, bao lâu?** Chủ nhà chốt 24/12/2026: thư mục riêng trên máy nhà, giữ tới khi chủ nhà xóa. Bản chép dự phòng giữ 14 ngày, nên thứ đã xóa mất hẳn sau 14 ngày.
- **Có nhận tệp do người lạ gửi không?** Chủ nhà chốt 24/12/2026: có, nhưng chỉ khi chủ nhà thêm câu "Tệp đính kèm" vào form. Nhận ảnh, PDF và tệp văn phòng, 10 MB mỗi tệp, tổng cộng 2 GB.
- (default) Đặt ở tab "Biểu mẫu" trong phòng Ghi chú, giữ tám cửa ở Trang chủ.
- (default) Form mới mặc giao diện đang dùng của chủ nhà; đổi được trong trang soạn.
- (default) Dịch vụ viết bằng Go như backend, lưu bằng tệp, chạy một bản, trần bộ nhớ 512 MB.
- (default) Chữ trên trang trả lời theo ngôn ngữ của form, tiếng Việt hoặc tiếng Anh.
- (default) Khung trang: trang soạn là một cột câu hỏi kèm bảng thuộc tính; trang trả lời là một cột giấy. T1 đưa ra ba cách khác nhau để chọn.

## Sửa sau khi duyệt
- 24/12/2026, chủ nhà trả lời "cả 3 dạng": trang soạn có cả ba kiểu Tờ giấy, Bàn làm việc, Từng câu trên cùng một form, đổi qua lại lúc nào cũng được. Trang trả lời cũng có ba cách tương ứng: cả tờ, từng phần, từng câu; chủ nhà chọn cho từng form.
- Thêm loại câu "Bảng nhập" (nhiều dòng, nhiều cột như Excel), theo bài về bảng sửa trực tiếp mà chủ nhà gửi. Đây là cách hiểu của người làm, đã nói với chủ nhà.
- Trang chủ nay là bốn khung ([[241226-home-corners-fe]]), nên Biểu mẫu là một cửa trong khung Desk, và là một tab của phòng Ghi chú.
- App có 119 giao diện, nên SC-005 tính trên cả 119.

## Agent Task Assignment
| Task | Agent (CLI) | Lý do chọn | Status |
|---|---|---|---|
| T1 | Claude | Phải nhìn bằng mắt trên nhiều giao diện | pending |
| T2 | Claude | Giữ dữ liệu của người khác và có phần khóa | pending |
| T3 | Claude | Trang lớn nhất, dùng chung kiểu với app | pending |
| T4 | Claude | Mở ra internet, dùng chung khối câu hỏi với T3 | pending |
| T5 | Claude | Đọc cùng dữ liệu với T2 và T4 | pending |
| T6 | Claude | Phải soi từng trang in của 19 giao diện | pending |

Giao cả cho một agent vì các việc nối nhau và dùng chung một bộ câu hỏi; tách ra dễ lệch giữa trang soạn, trang trả lời và bản in.

## Self-review
- Phủ yêu cầu: "trang tạo form" về T3, "đủ thành phần nhập" về T3 (FR-001 đến FR-003), "view mode" về T3 (FR-005), "tạo link online" về T4, "tải file in pdf" về T6, "ăn theo các theme" về T4 và T6 (FR-007, FR-013). T1 để chọn kiểu, T2 là nền, T5 là phần xem câu trả lời của Google Forms.
- Placeholder: không còn chỗ bỏ trống; bốn câu hỏi đã được chủ nhà chốt.
- Tên gọi: `forms/`, `frontend/src/forms/`, `/f/<mã>`, `k8s/forms.yaml` dùng thống nhất.

## Origin
- **Draft:** `wiki/sources/draft/241226-form-builder-be-fe.md`
- **Commit:** _(filled by verify-before-commit)_
- **Date promoted:** _(filled by verify-before-commit)_
