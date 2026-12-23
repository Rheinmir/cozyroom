---
type: draft
title: Nhật Báo thêm tab arXiv và tab Top 10 của DAIR.AI
status: proposed
tags: [paper, arxiv, dair, nginx, fe]
timestamp: 2026-12-23
task:
---

# 231226-papers-arxiv-dair-fe
**Type:** draft
**Status:** proposed
**Tags:** paper, arxiv, dair, nginx, fe
**Proposed:** 2026-12-23
**Nhánh:** `kiluz/fe-bia`
**Tiến độ:** chủ nhà đồng ý 23/12/2026, đã lên app 24/12/2026
**Sequence diagram:** [231226-papers-arxiv-dair-seq.html](../../../html/231226-papers-arxiv-dair-seq.html)

## What
Nhật Báo có thêm hai tab. **arXiv** liệt kê bài nghiên cứu AI mới nhất, luôn tươi. **Top 10** là danh sách 10 bài của tuần do DAIR.AI chọn, kèm các tuần trước.

Yêu cầu của chủ nhà ngày 23/12/2026: "thêm 1 tab riêng cho các bài mới trên arxiv nữa và riêng mục top 10 của dair.ai". Khi trả lời bản đề xuất, chủ nhà thêm: "có arxiv thì tổng hợp bài thiên về công nghệ".

## Khác với bản đề xuất đầu
- arXiv mở rộng từ 4 nhóm AI ra 10 mục công nghệ: Có mã nguồn (mở đầu), Tất cả, AI, Ngôn ngữ, Hình ảnh, Phần mềm, Robot, Bảo mật, Hệ thống, Phần cứng. Bài mà nhóm chính là toán, vật lý, sinh học hoặc lý thuyết thuần thì bỏ.
- Mở đầu ở "Có mã nguồn" vì đó là những bài dùng được ngay, và chỉ vài bài mỗi ngày thay vì vài trăm. Mỗi bài có nút lấy mã nguồn.
- arXiv có lúc trả lời chậm hơn 20 giây, nên máy chủ web tự lấy sẵn trang đầu của mọi mục (`feeds-warm.sh`, 20 phút một vòng, chỉ hỏi lại khi bản đọc quá 45 phút). Người đọc không phải chờ; bài cũ nhất khoảng 1 giờ. Chỉ "Xem thêm bài cũ hơn" mới có thể phải chờ. Nguồn hỏng thì dùng bản cũ, kể cả khi mất hẳn mạng ra ngoài (đã thử bằng cách cắt mạng của một bản thử).

## Context
- [[UrlPathStandard]]: mọi địa chỉ trang khai ở `frontend/src/routes.ts`, tab của phòng khai ở `frontend/src/shell/rooms.ts`. Không đặt tiền tố trùng `/mcp`, `/api`, `/stream`, `/hls`, `/metrics`. `/explore/*` là Nhật Báo, `/bao/*` là tệp số báo.
- [[231226-trend-reports-be-fe]]: Điểm tin và Báo cáo là tệp có sẵn trong bản frontend, nên mỗi số mới cần một lần đưa lên. Máy chủ nhận bài vẫn chờ duyệt. Đề xuất này không phụ thuộc vào việc đó.
- [[231226-home-hub-no-sidebar-fe]]: Trang chủ là nơi chọn phòng, trong phòng chỉ có tab của phòng đó (FE-A14).
- `nginx.conf` ở gốc repo được chép vào image frontend, chạy trên 3 bản. Đã thử 23/12/2026 từ trong một bản đang chạy: đọc được cả hai nguồn.
- arXiv: `https://export.arxiv.org/api/query` trả 100 bài mới nhất trong khoảng 4 giây, 248 KB, nén còn 71 KB. Không cho trình duyệt đọc thẳng (thiếu `Access-Control-Allow-Origin`), nên máy chủ web phải đọc hộ. 100 bài mới nhất của 4 nhóm AI chỉ trải khoảng 3 giờ rưỡi, nên cần nút xem thêm.
- DAIR.AI: tệp `years/2026.md` trong repo công khai [AI-Papers-of-the-Week](https://github.com/dair-ai/AI-Papers-of-the-Week), 705 KB, nén còn 242 KB. Đã đếm: đủ 50 tuần, tuần nào cũng đúng 10 bài, tuần mới nhất là 14 đến 20/12. Mỗi bài có tên, tóm tắt, các ý chính và link. Repo không ghi giấy phép.

## Ảnh hưởng tới code đang có
- Sửa: `nginx.conf`, `frontend/src/routes.ts`, `frontend/src/shell/rooms.ts`, `frontend/src/App.tsx` (chỗ khai trang), tệp chữ Việt và Anh, `frontend/src/paper/paper.css`, `frontend/scripts/fe-ui-check.mjs`, `frontend/scripts/gate.sh`, `frontend/RULES.md`, [[UrlPathStandard]].
- Thêm: hai trang `PaperArxivPage` và `PaperTopPage`, một tệp đọc dữ liệu `feeds.ts` có kiểm đi kèm.
- Có thể bị ảnh hưởng: hàng tab của Nhật Báo dài thêm (3 lên 5) trên điện thoại; `nginx.conf` sai một dòng thì cả app không mở được.

## Global constraints
- CLAUDE.md: "TUYỆT ĐỐI KHÔNG ĐƯỢC ĐỤNG VÀO DATABASE". Tính năng này không đọc và không ghi database.
- Không khởi động lại backend, không đổi mount, không thêm thư viện, không thêm phông chữ.
- Chuỗi hiển thị đi qua `t()` (FE-I04). Trang mới phải có trong `rooms.ts` (FE-A14). Không thứ gì cử động mãi (FE-P10). Nút trên điện thoại cao ít nhất 44 px.
- `gate.sh` phải PASS trước khi đưa lên. Giữ bản cũ ở `:rollback`.
- Yêu cầu gửi ra ngoài không mang tên chủ nhà, tên dự án, cookie hay địa chỉ người xem.
- Chữ lấy từ hai nguồn chỉ hiện dạng chữ thường, không chạy như HTML. Link chỉ nhận `https`.

## Non-goals
- Không dịch sang tiếng Việt. Bộ dịch hiện tại đang bị Google giới hạn số lần (lỗi 429), nên dịch là việc riêng.
- Không lưu bài, không đánh dấu đã đọc, không ô tìm kiếm trong arXiv.
- Không đọc PDF trong app. Bấm vào bài thì mở trang gốc.
- Không đụng tới Điểm tin, Báo cáo, GitHub và phần máy chủ nhận bài đang chờ duyệt.

## Approaches
- **A. Máy chủ web đọc hộ hai nguồn và giữ bản đọc 1 giờ** (CHỌN). Luôn tươi, không khởi động lại backend, không đụng database, không phải đưa bản mới lên mỗi ngày. Nguồn hỏng thì vẫn hiện bản đọc gần nhất. Nhược điểm: không có kho lưu lâu dài, và trình duyệt phải tự tách dữ liệu.
- **B. Backend đọc và lưu vào database.** Giữ được lịch sử và sau này dịch được. Phải thêm bảng, khởi động lại backend, cả hai đều cần chủ nhà cho phép riêng.
- **C. Script ghi tệp vào `/bao` như Điểm tin.** Ít code nhất, nhưng mỗi ngày phải đưa một bản lên; quên một hôm là cũ.

**Hai tab hay một tab gộp**
- **Hai tab** (CHỌN). arXiv là dòng chảy dài, Top 10 là danh sách ngắn mỗi tuần; để chung thì trên điện thoại một bên bị đẩy xuống rất sâu.
- Một tab "Nghiên cứu" chứa cả hai: hàng tab ngắn hơn nhưng khó tìm.

## Plan
- [x] **T1. Máy chủ web đọc hộ hai nguồn.** Thêm vào `nginx.conf` các địa chỉ cố định `/feeds/arxiv/<nhóm>/<trang>` và `/feeds/dair/<năm>`, giữ 1 giờ, dùng bản cũ khi nguồn hỏng. `gate.sh` thêm bước mở thử `nginx.conf` thật trước khi cho qua.
- [x] **T2. Tab arXiv** ở `/explore/arxiv`: danh sách mới nhất theo ngày, mười mục công nghệ, nút xem thêm.
- [x] **T3. Tab Top 10** ở `/explore/top`: 10 bài của tuần mới nhất, chọn được tuần cũ. Sau đó chạy `gate.sh`, đưa lên, kiểm trên app thật.

- [x] **T4. Agent tóm tắt** (24/12/2026, chủ nhà nhắc là thiếu). `frontend/scripts/papers-digest.py` cho agy, rồi codex, rồi Claude Sonnet đọc tóm tắt gốc và viết tiếng Việt: có gì mới, dùng vào việc gì. Kết quả ở `frontend/public/bao/papers.json`. 
- [x] **T5. Lịch mỗi sáng** (chủ nhà đồng ý 24/12/2026). `frontend/scripts/papers-schedule.sh` đặt lịch 9 giờ trên máy này (arXiv ra bài khoảng 8 giờ); máy tắt thì chạy bù khi bật lại. Tóm tắt mới ghi vào ConfigMap `paper-digests`, app đọc ngay, không dựng lại và không khởi động lại. Giữ 600 bài mới nhất.

## Requirements (FR)
- **FR-001**: Hệ thống PHẢI có hai tab riêng "arXiv" và "Top 10" trong Nhật Báo, mở được trên máy tính và điện thoại.
- **FR-002**: Tab arXiv PHẢI xếp bài mới nhất lên đầu và chia theo ngày. Mỗi bài có tên, tác giả (3 người đầu, còn lại ghi số), chủ đề, giờ gửi và phần tóm tắt thu gọn.
- **FR-003**: Tab arXiv PHẢI chỉ lấy bài công nghệ và lọc được theo 10 mục ở trên. Mỗi lần xem thêm nạp 100 bài, tối đa 1.000.
- **FR-004**: Tab Top 10 PHẢI hiện đúng 10 bài theo thứ tự của DAIR.AI, có tên, tóm tắt và các ý chính mở ra khi bấm.
- **FR-005**: Tab Top 10 PHẢI cho mở lại các tuần trước trong năm. Đầu năm mới, khi chưa có tệp của năm mới, trang tự dùng năm trước.
- **FR-006**: Mỗi bài PHẢI có link tới bản gốc. Mỗi trang PHẢI ghi nguồn: arXiv, hoặc DAIR.AI kèm link repo.
- **FR-007**: Khi nguồn hỏng, trang PHẢI hiện bản đọc gần nhất. Khi chưa từng đọc được, trang PHẢI nói rõ và có nút thử lại.
- **FR-008**: Địa chỉ `/feeds/` PHẢI chỉ nhận đúng các nhóm, số trang và năm đã khai; mọi thứ khác trả 404.
- **FR-009**: Bài agent đã đọc PHẢI hiện tóm tắt tiếng Việt, dùng vào việc gì và tên agent; bản gốc cách một lần bấm. Con số không có trong bản gốc thì bỏ mục đó.

## Success criteria (SC)
- **SC-001**: Từ Trang chủ, người đọc tới danh sách arXiv hoặc Top 10 sau 2 lần bấm.
- **SC-002**: Bài mới trên arXiv xuất hiện trong app chậm nhất khoảng 1 giờ sau khi arXiv công bố, không cần ai làm gì.
- **SC-003**: Khi có sẵn bản đọc, danh sách hiện ra trong 1 giây trên mạng trong nhà.
- **SC-004**: Mất mạng tới arXiv hoặc GitHub thì người đọc vẫn thấy danh sách gần nhất, không thấy trang trắng.
- **SC-005**: Người đọc biết 10 bài của tuần nói gì mà không phải rời trang.

Bằng chứng ở tầng máy: `feeds.check.ts` chạy trên mẫu thật của hai nguồn, một luật mới trong `RULES.md` cùng kiểm tra mở trang ở `fe-ui-check.mjs` có tự thử (`--self-test`), và bước mở thử `nginx.conf` trong `gate.sh`.

## Assumptions
- (default) Hai tab riêng, tên "arXiv" và "Top 10".
- (default) Mở đầu ở mục "Có mã nguồn".
- (default) Tên bài giữ nguyên tiếng Anh, tóm tắt có bản tiếng Việt do agent viết, nút và nhãn theo ngôn ngữ của app.
- (default) Giữ bản đọc 1 giờ. Tuần của DAIR.AI cũng 1 giờ.
- (default) Kiểu dáng theo tờ Nhật Báo đang có và 17 giao diện hiện tại: phông, nét kẻ, đầu báo dùng lại. arXiv là một cột danh sách có mốc ngày; Top 10 là bảng xếp hạng đánh số lớn, bài số 1 rộng nhất.
- (default) DAIR.AI không ghi giấy phép nên app hiện chữ kèm nguồn và link, không chép ảnh và không lưu thành bản riêng lâu dài.

## Agent Task Assignment
| Task | Agent (CLI) | Lý do chọn | Status |
|---|---|---|---|
| T1 | Claude | Sửa tệp mà cả app phụ thuộc để mở được | done |
| T2 | Claude | Dùng chung kiểu dáng Nhật Báo, phải nhìn bằng mắt trên 17 giao diện | done |
| T3 | Claude | Nối tiếp T2, dùng chung tệp đọc dữ liệu | done |
| T4 | agy, codex, Claude Sonnet | Thứ tự chủ nhà chọn cho việc tóm tắt | done |
| T5 | Claude | Đụng cấu hình app đang chạy | done |

Giao cả cho một agent vì ba việc nối nhau và cùng sửa vài tệp chung, tách ra dễ đụng nhau.

## Self-review
- Phủ yêu cầu: "tab riêng cho arXiv" về T2, "riêng mục top 10" về T3, T1 là nền cho cả hai. FR-001 đến FR-008 đều có việc nhận.
- Placeholder: không còn chỗ bỏ trống.
- Tên gọi: `/feeds/arxiv/<nhóm>/<trang>`, `/feeds/dair/<năm>`, `PaperArxivPage`, `PaperTopPage`, `feeds.ts` dùng thống nhất.

## Origin
- **Draft:** `wiki/sources/draft/231226-papers-arxiv-dair-fe.md`
- **Commit:** _(filled by verify-before-commit)_
- **Date promoted:** _(filled by verify-before-commit)_
