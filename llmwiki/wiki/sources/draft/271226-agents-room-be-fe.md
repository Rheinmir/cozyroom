---
type: draft
title: Phòng Agents: mở và điều khiển phiên AGs từ cozyroom, khám và vào từng khối từ xa
status: approved
tags: [agents, ai, system, diagrams, auth, fe]
timestamp: 2026-12-27
task:
---

# 271226-agents-room-be-fe
**Type:** draft
**Status:** approved (chủ nhà duyệt 27/12/2026)
**Tags:** agents, ai, system, diagrams, auth, fe
**Proposed:** 2026-12-27
**Nhánh:** `kiluz/fe-bia`
**Sequence diagram:** [271226-agents-room-seq.html](../../../html/271226-agents-room-seq.html)

## What
Trang Chat AI thành trang **Agents**: thấy mọi phiên agent trên các máy, mở phiên mới, nói chuyện, duyệt việc và gõ dòng lệnh. Trong trang Sơ đồ, bấm một khối thì **khám** được nó khoẻ hay không, và **vào** được máy đang chạy nó.

Yêu cầu của chủ nhà ngày 27/12/2026:
- "AGs này đổi thành Agents, phần chat AI thì design lại để mở phiên từ AGs và điều khiển qua cli"
- "mấy block này thì cho phép remote shell để check tình trạng sức khoẻ từ xa luôn" (kèm ảnh sơ đồ Triển khai)

Đã làm ngay, không chờ duyệt: thẻ AGs trong góc bàn đổi tên thành Agents.

## Context
- [[AIChatSessions]], [[AIAgentRuntime]], [[MCPServer]]: Chat AI hiện nay gọi một model qua máy chủ nhạc, có công cụ mở nhạc và tìm bài. Nó không biết gì về AGs.
- [[261226-trace-room-be-fe]]: dịch vụ theo dấu đã có quyền đọc trạng thái và nhật ký trong nhóm `cozyroom-k8s`, không có quyền sửa. Phần khám dùng lại đúng quyền đó.
- [[241226-form-builder-be-fe]]: mẫu mật khẩu chủ nhà cho việc riêng của chủ nhà.
- Thử ngày 27/12/2026 trên một bản AGs riêng, không đụng bản thật: đăng nhập, liệt kê máy, mở phiên shell và đường tin trực tiếp đều chạy khi đi qua một địa chỉ khác địa chỉ của AGs. Đường tin từ trang lạ bị từ chối. Không phải sửa AGs.
- Dòng lệnh `agentdock` có sẵn `ls` và `send`, chưa có lệnh mở phiên hay đọc câu trả lời.

## Ảnh hưởng tới code đang có
- Sửa: `frontend/src/pages/AIAssistantPage.tsx` (chuyển thành một phiên trong trang mới), `frontend/src/shell/rooms.ts`, `frontend/src/AppRoutes.tsx`, `frontend/src/diagrams/DiagramsPage.tsx`, `frontend/src/diagrams/model.ts`, `nginx.conf`, `trace/web.go`, tệp chữ Việt và Anh, `frontend/RULES.md`, `frontend/scripts/fe-ui-check.mjs`.
- Thêm: `frontend/src/agents/`.
- Có thể bị ảnh hưởng: `nginx.conf` sai một dòng thì cả app không mở được; Chat AI đang mở nhạc bằng lời phải giữ nguyên; lịch sử trò chuyện cũ phải còn.
- Không đụng: máy chủ nhạc, database, mã nguồn AGs.

## Global constraints
- CLAUDE.md: "TUYỆT ĐỐI KHÔNG ĐƯỢC ĐỤNG VÀO DATABASE". Không khởi động lại máy chủ nhạc. Không đổi mount của container đang chạy.
- Trang cozyroom mở ra internet. Không ai mở được shell hay ra lệnh cho agent nếu chưa đăng nhập AGs.
- cozyroom không cất mật khẩu hay khoá của AGs ở bất cứ đâu. Địa chỉ trong nhà và tên máy không vào repo, vì repo công khai.
- Phần khám chỉ đọc. Nó chạy các lượt khám viết sẵn, không nhận chữ gõ vào.
- Bộ theo dấu không ghi nội dung trò chuyện với agent hay dòng lệnh.
- Chuỗi hiển thị đi qua `t()` (FE-I04). Không thứ gì cử động mãi (FE-P10). Không sọc màu dọc một cạnh (FE-S06). Nút trên điện thoại cao ít nhất 44 px.
- `gate.sh` phải PASS trước khi đưa lên. Giữ bản cũ ở `:rollback`.

## Non-goals
- Không thay trang AGs. Tệp, git, cài đặt, chia sẻ, plugin vẫn ở AGs.
- Không cho khách của cozyroom thấy phiên agent.
- Không tự sửa lỗi hay tự khởi động lại khối nào sau khi khám.
- Không thêm lệnh mới vào `agentdock`.

## Approaches
- **A. Đặt nguyên trang AGs vào trong một khung.** Làm nhanh nhất và kín nhất, vì hai trang vẫn tách nhau. Nhược điểm: vẫn là AGs nằm trong khung, có hai thanh đầu, không phải thiết kế lại như chủ nhà muốn.
- **B. Trang của cozyroom, nối sang AGs qua một cửa hẹp, dùng đăng nhập của chính AGs** (CHỌN). Giao diện đúng kiểu cozyroom, không cất khoá nào, không sửa AGs. Nhược điểm: khi chủ nhà đang đăng nhập, một lỗ hổng của trang cozyroom có thể bị lợi dụng để ra lệnh lên máy. Giảm bớt bằng cách chỉ mở đúng những đường cần, chỉ chạy mã của chính trang, và đăng nhập hết hạn sau 12 giờ.
- **C. Một dịch vụ giữ khoá AGs, mở bằng mật khẩu chủ nhà.** Chủ nhà khỏi nhớ thêm mật khẩu. Nhược điểm: ai biết mật khẩu chủ nhà của cozyroom là điều khiển được mọi máy, và một khoá toàn quyền nằm sẵn trên máy chủ.

## Plan
- [ ] **T1. Cửa sang AGs.** Đường riêng trên cozyroom, chỉ cho qua việc cần dùng, chặn khi sai mật khẩu nhiều lần, đăng nhập hết hạn sau 12 giờ.
- [ ] **T2. Trang Agents.** Danh sách phiên theo máy, mở phiên mới, trò chuyện, duyệt việc, dòng lệnh. Trợ lý nhạc cũ là phiên ghim đầu.
- [ ] **T3. Khám một khối.** Bấm khối trong Sơ đồ thì thấy khoẻ hay không, vì sao, và vài dòng nhật ký cuối.
- [ ] **T4. Vào một khối.** Nút Mở shell mở phiên dòng lệnh trên đúng máy, đứng sẵn ở đúng khối.

## Requirements (FR)
- **FR-001**: Cửa sang AGs PHẢI chỉ cho qua: đăng nhập, danh sách máy, danh sách và mở phiên, gửi chữ, đóng phiên, tin trực tiếp, dòng lệnh. Mọi đường khác PHẢI bị từ chối.
- **FR-002**: Sai mật khẩu 5 lần trong 10 phút từ một nơi PHẢI bị chặn 10 phút.
- **FR-003**: Đăng nhập AGs trên cozyroom PHẢI hết hạn sau 12 giờ và thoát được bằng một nút.
- **FR-004**: Trang Agents PHẢI liệt kê phiên theo máy, nói phiên nào đang làm, đang chờ bạn, đã xong.
- **FR-005**: Mở phiên mới PHẢI chọn được máy, thư mục và loại agent, và nhớ lần chọn trước.
- **FR-006**: Trong một phiên PHẢI đọc được câu trả lời khi đang viết, gửi được lời nhắn, cho phép hoặc từ chối việc agent xin làm, và dừng được.
- **FR-007**: Mỗi phiên PHẢI chuyển được giữa trò chuyện và dòng lệnh của cùng một phiên, không mất gì.
- **FR-008**: Trợ lý nhạc hiện nay PHẢI còn nguyên việc và lịch sử, là phiên ghim đầu. Người chưa đăng nhập AGs chỉ thấy nó.
- **FR-009**: Bấm một khối trong Sơ đồ PHẢI khám được bằng một nút, trả lời bằng một câu, kèm số bản đang chạy, lần khởi động lại gần nhất, bộ nhớ đang dùng và vài dòng nhật ký cuối đã bỏ phần riêng tư.
- **FR-010**: Khám PHẢI cần mật khẩu chủ nhà và PHẢI không đổi được gì trên máy.
- **FR-011**: Mở shell PHẢI cần đăng nhập AGs, mở trên đúng máy và đứng sẵn trong đúng khối.
- **FR-012**: Shell mở từ một khối PHẢI tự đóng sau 30 phút không gõ, và hiện trong danh sách phiên của Agents.
- **FR-013**: Khối không phải máy của nhà (Bạn, Trang bên ngoài) PHẢI không có nút khám hay shell.
- **FR-014**: AGs tắt thì trang Agents PHẢI nói rõ, còn trợ lý nhạc và phần khám vẫn chạy.

## Success criteria (SC)
- **SC-001**: Từ Trang chủ tới lúc nói được với một agent mới mất không quá 4 lần chạm, sau khi đã đăng nhập.
- **SC-002**: Nhìn trang Agents 5 giây thì biết phiên nào đang chờ mình.
- **SC-003**: Từ sơ đồ, biết một khối khoẻ hay hỏng trong một lần bấm và dưới 5 giây.
- **SC-004**: Từ một khối hỏng tới dòng lệnh đứng sẵn trong khối đó mất không quá 2 lần chạm.
- **SC-005**: Người lạ mở trang không thấy tên máy, tên phiên hay thư mục nào.
- **SC-006**: Người trong nhà đang nhờ trợ lý mở nhạc không phải học lại gì.

Bằng chứng ở tầng máy: luật mới trong `RULES.md` cùng kiểm tra trong `fe-ui-check.mjs` có tự thử; lượt gọi thử mọi đường không cho phép; lượt sai mật khẩu liên tiếp; lượt khám khi một khối bị tắt trên bản thử.

## Assumptions
- Chủ nhà chốt ngày 27/12/2026: mở shell và điều khiển agent bằng mật khẩu AGs, mỗi lần đăng nhập giữ 12 giờ. Mật khẩu chủ nhà của cozyroom chỉ đủ để khám.
- (default) Cửa sang AGs là một dịch vụ nhỏ riêng (`agents/`) sau nginx, không phải vài dòng nginx: nginx không đếm được lượt sai mật khẩu và không tự hết hạn đăng nhập được.
- (default) "Điều khiển qua cli" hiểu là: mỗi phiên là một CLI thật đang chạy trên máy (Claude, Codex, agy, shell), trang trò chuyện với nó và xem được dòng lệnh của nó. Phiên mở từ cozyroom cũng hiện trong `agentdock ls`.
- (default) "AGs này" hiểu là thẻ trong cozyroom. Tên trong chính trang AGs chưa đổi.
- (default) Phòng AI ở Trang chủ giữ chỗ cũ, chữ trên cửa đổi thành Agents.
- (default) Khung trang: danh sách bên trái, một phiên bên phải; điện thoại thì một lần một thứ. Ăn theo giao diện đang chọn, không thêm giao diện mới.
- (default) Shell vào bằng quyền của tài khoản trên máy đó, như khi mở shell từ AGs hôm nay.

## Agent Task Assignment
| Task | Agent (CLI) | Lý do chọn | Status |
|---|---|---|---|
| T1 | Claude | Ranh giới tin cậy: sai là lộ máy nhà | pending |
| T2 | Claude | Phải nhìn bằng mắt trên nhiều giao diện | pending |
| T3 | Claude | Đụng dịch vụ theo dấu đang chạy và phần riêng tư | pending |
| T4 | Claude | Nối T1 với Sơ đồ, đụng dòng lệnh trên máy thật | pending |

Giao cả cho một agent vì bốn việc dùng chung một cửa và đều đụng bản đang chạy.

## Self-review
- Phủ yêu cầu: "đổi thành Agents" đã làm với thẻ, phần tên phòng ở T2; "design lại để mở phiên từ AGs" về T2; "điều khiển qua cli" về FR-006, FR-007; "remote shell" về T4; "check tình trạng sức khoẻ từ xa" về T3.
- Placeholder: không còn chỗ bỏ trống nào.
- Tên gọi: trang Agents, cửa sang AGs, khám, mở shell dùng thống nhất.
- Đã sửa khi soát: ý đầu là cất một khoá AGs trên máy chủ cho tiện. Bỏ, vì khi đó mật khẩu chủ nhà của cozyroom thành chìa khoá của mọi máy.

## Origin
- **Draft:** `wiki/sources/draft/271226-agents-room-be-fe.md`
- **Commit:** _(filled by verify-before-commit)_
- **Date promoted:** _(filled by verify-before-commit)_
