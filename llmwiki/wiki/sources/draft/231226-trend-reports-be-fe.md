---
type: draft
title: Xu hướng gồm điểm tin mỗi ngày, báo cáo và bảng phân tích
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
**Bản xem thử:** "Điểm tin" ở `frontend/prototypes/trend-paper-2312/1-kho-lon.html`, "Báo cáo" ở `frontend/prototypes/trend-news-2312/1-trang-nhat.html`, "Phân tích" ở `frontend/prototypes/trend-bi-2312/3-ba-cot.html`. Mỗi thư mục có 3 bố cục trên cùng dữ liệu. Các vòng trước: `trend-clips-2312/` (chỉ chữ), `trend-media-2312/` (thêm hình).
**Hướng dẫn cho người đi scout:** [[231226-trend-scout-guide]]
**Sequence diagram:** chưa render. Luồng nằm ở `## Render brief`.

## Đã lên app (23/12/2026)
Trang Điểm tin (`/explore/news`) và Báo cáo (`/explore/reports`) đã chạy với số 21, 22, 23/12. Các số báo là tệp có sẵn trong frontend (`frontend/public/bao/`), chưa có máy chủ nhận bài. Phần máy chủ, chìa khóa đăng bài và lịch 6:30 sáng vẫn chờ duyệt, nên số mới chưa tự ra.

## What
Trang Xu hướng có ba phần:
1. **Điểm tin** (mở đầu tiên): mỗi ngày khoảng 8 tin, mỗi tin một dòng tiêu đề, một hai câu tóm tắt và link gốc. Đọc hết trong khoảng 2 phút. Các ngày trước nằm ngay bên cạnh và không bao giờ bị thay.
2. **Báo cáo**: bài kẹp có hình, biểu đồ, trích dẫn và nhiều nguồn. Không ra mỗi ngày, chỉ khi chủ nhà nhờ hoặc trong số tổng hợp thứ Hai. Bài "Dự án" do cozyroom tự viết cũng nằm ở đây.
3. **Phân tích**: bảng kiểu Power BI thay cho "Biểu đồ" và "Lưới". Bấm ô số, thanh hay dự án thì cả trang lọc theo. AI chỉ đọc lại dự án khi bản mới khác bản cũ đáng kể.

Yêu cầu của chủ nhà ngày 23/12/2026, theo thứ tự:
- "phần báo cáo thì phải chuẩn của cozyroom và trình bày khoa học kiểu các mẩu tin paperclip để lướt đọc hoặc trích dẫn từ X cho các agent update theo chứ không thể làm wild được"
- "toàn text kéo kèm hình ảnh chart minh chứng nữa"
- "cần 1 thứ ngon như Power BI và chỉ chạy phân tích lại nếu dự án thực sự có gì đó update"
- "không muốn kiểu mất hết bài nữa mà mỗi ngày có bài mới như trang báo ấy"
- "làm kiểu cổ cổ nghệ nghệ giống the New York Times hoặc vibe tương đương đi"
- "có cả nội dung familiar với agent lên đọc là lấy về làm việc được ngay"
- "bài hàng ngày nên là điểm tin thôi, specs github rồi báo cáo thì vẫn giữ nhé"

## Context
- [[TrendingInsights]]: dữ liệu hiện tại chỉ là repo GitHub, máy chủ tự lấy 12 giờ một lần và lưu ở `trending_repos`, `trending_daily`, `trending_star_history`. Không có chỗ cho bài viết.
- [[TrendingChartMode]]: các biểu đồ của trang. Hai biểu đồ theo ngôn ngữ đã bỏ ngày 23/12/2026 theo yêu cầu chủ nhà.
- [[MCPServer]]: `/mcp` trên `music.giatbh.io.vn` đang mở, không hỏi mã, và có công cụ ghi (`delete_playlist`, `download_youtube`, `forget`). Vì vậy không đặt công cụ đăng báo cáo ở đó.
- `backend/internal/api/ownerpw.go`: mẫu kiểm mật khẩu chủ nhà có giới hạn số lần sai. Dùng lại cách làm này.
- last30days xuất ra file Markdown trong `~/Documents/Last30Days/`, mỗi mục đã có tiêu đề, ngày, link và số điểm. Nội dung đó là dữ liệu thô chưa đáng tin: agent đọc, chọn, viết lại theo khuôn rồi mới gửi.
- Techmeme dẫn link tới bài X theo từng câu chuyện, là nguồn trích dẫn X không cần đăng nhập X. Đã thử 23/12/2026: lấy được các bài trong tháng và đối chiếu đúng nguyên văn.
- X có địa chỉ công khai `publish.x.com/oembed`, không cần đăng nhập. Đã thử 23/12/2026: bài thật trả về tác giả và nguyên văn (200), bài không tồn tại trả về 404. Dùng để đối chiếu trích dẫn.

- `backend/internal/enricher/aitrends.go`, hàm `enrich()`: mỗi ngày gọi AI cho mọi dự án trên bảng, không nhìn phân tích cũ, không biết có bản mới hay không. AI chỉ được xem tên, mô tả, ngôn ngữ, chủ đề.
- Số đo trên dữ liệu thật, 8/6 đến 22/12/2026: 4.104 lượt AI đọc cho 790 dự án khác nhau. `obra/superpowers` bị đọc 77 lần, ra 72 lời mô tả khác nhau.
- **Ngày bị mất**: `backend/cmd/server/main.go` lấy dữ liệu 12 giờ một lần, lỗi thì bỏ qua và không thử lại. 8 trên 198 ngày không có dữ liệu (19/6, 16/8, 28/9, 12/10, 13/10, 23/10, 8/11, 22/11). Sáng 23/12 lúc 6:57 cũng lỗi vì không tra được tên miền github.com.
- Cuối tháng 11 danh sách dự án đứng yên khoảng 12 ngày. Chưa rõ nguyên nhân.
- Scout thử ngày 23/12/2026: mở 11 bài gốc, 3 trang chặn máy đọc (403). Bài không mở được bản gốc thì không dùng.

## Global constraints
- CLAUDE.md: "TUYỆT ĐỐI KHÔNG ĐƯỢC ĐỤNG VÀO DATABASE". Tính năng này không thêm bảng và không ghi vào Postgres.
- CLAUDE.md: "KHÔNG BAO GIỜ recreate container mà không xác nhận DB path với user". Triển khai backend cần chủ nhà đồng ý. `DATABASE_URL` và mọi mount giữ nguyên.
- Không thêm thư viện mới. Frontend đã có `react-markdown` và `remark-gfm`.
- Chuỗi hiển thị đi qua `t()` (FE-I04). `gate.sh` phải PASS trước khi deploy.
- Mã gửi bài không in ra chat, log hay commit.

## Non-goals
- Không nhận bài viết tự do (Markdown, HTML, màu, bố cục riêng). Hình chỉ vào qua ô `visual`.
- Không làm công cụ tự kéo thả biểu đồ như Power BI. Biểu đồ cố định, người xem chỉ lọc.
- Không viết lại phân tích hay lấp dữ liệu của các ngày đã mất.
- Không đổi nguồn danh sách GitHub trending.
- Không có trình soạn mẩu tin trong app.
- Không khóa `/mcp` trong đề xuất này. Đó là việc riêng, cần quyết định riêng.

## Approaches
**Hình thức nội dung**
- **A. Khuôn mẩu tin cố định, máy chủ kiểm từng ô** (CHỌN). Trang luôn đồng đều, lướt nhanh, mỗi ý có nguồn. Nhược điểm: không đăng được bài phân tích dài.
- **B. Markdown tự do.** Dễ gửi nhất, nhưng mỗi agent viết một kiểu. Chủ nhà đã loại.
- **C. Markdown theo mẫu quy ước.** Vẫn phải đoán khi đọc và khó báo lỗi chính xác cho agent.

**Bố cục Điểm tin** (cùng 22 tin thật của 3 ngày)

| Bản | Tin thấy ở màn đầu, 1.366 / 1.920 px / điện thoại | Số màn phải cuộn, máy tính / điện thoại | Kết luận |
|---|---|---|---|
| **1 Hai cột** | 9 / 19 / 3 | 2,1 / 4,0 | **CHỌN**: thấy hôm nay và các ngày trước cùng lúc, gọn nhất |
| 2 Một cột | 4 / 6 / 3 | 4,4 / 6,1 | loại: dài gấp đôi, ngày cũ nằm tít bên dưới |
| 3 Theo chủ đề | 6 / 8 / 3 | 3,4 / 6,6 | loại: tin quan trọng nhất bị lẫn vào nhóm |

Vòng này chốt nội dung và độ dài. Phần nhìn được làm lại theo kiểu báo giấy cổ, bảng dưới.

**Kiểu báo giấy cổ** (cùng 22 tin)

| Bản | Tin thấy ở màn đầu, 1.366 / 1.920 px / điện thoại | Số màn phải cuộn, máy tính / điện thoại | Kết luận |
|---|---|---|---|
| **1 Khổ lớn** | 4 / 6 / 2 | 2,5 / 4,7 | **CHỌN**: giống trang nhất báo giấy nhất, thấy nhiều tin nhất trong 3 bản |
| 2 Tít lớn | 1 / 1 / 2 | 3,0 / 4,8 | loại: đẹp nhưng màn đầu chỉ có một tin |
| 3 Mục lục | 4 / 6 / 2 | 3,4 / 4,8 | loại: cột trái trống phần lớn |

- Tên báo "Cozyroom Nhật Báo" (default). Phông Playfair Display cho tít, Newsreader cho chữ đọc; đều là phông tự do (OFL), đủ dấu tiếng Việt, tổng 9 file khoảng 157 KB, chỉ tải khi mở Xu hướng.
- Đánh đổi: bản hai cột trước thấy 9 / 19 tin ở màn đầu, bản này 4 / 6. Đổi lấy phần nhìn chủ nhà muốn.
- Ảnh hiện đen trắng có hạt in, rê chuột vào thì hiện màu. Làm bằng CSS nên không phải xử lý ảnh trên máy chủ.
- Ba màu nền sáng, ấm, tối vẫn theo cài đặt của app. Báo cáo và Phân tích dùng chung kiểu này, bố cục giữ nguyên.
- Phần còn lại của app không đổi.

**Lấy tin tóm tắt ở đâu** (đã đọc và thử ngày 23/12/2026)
- **A. Đọc thẳng RSS của báo, thêm nguồn AIHOT, giữ last30days và Techmeme** (CHỌN). RSS có sẵn tóm tắt và ảnh, không cần mã, không cài gì. 9 nguồn đọc xong trong 3 giây. AIHOT gom sẵn tin AI từ X, blog hãng và báo, có bản tiếng Anh, cho đọc 150 lần mỗi giờ.
- **B. Cài hẳn một trang tin khác** (Horizon, CondenseIt, TrendRadar, zenfeed, hoặc tự dựng AIHOT). Thừa: phải nuôi thêm một hệ thống và phần lớn cần mã AI riêng, trong khi cozyroom đã có trang và có agent.
- **C. Plugin `ai-news-skill`.** Phủ cả Reddit và X, nhưng khách chỉ được 2 tin mỗi mục, muốn hơn phải có tài khoản ở dịch vụ `inbrief.info`. Để dành nếu sau này thấy thiếu Reddit.

**Ai viết điểm tin** (cùng một đề, chỉ đưa danh sách tin, không cho lên mạng)

| Agent | Kết quả | Thời gian |
|---|---|---|
| agy | 22 tin cho 3 ngày, mọi con số khớp bản tóm tắt nguồn | 158 đến 196 giây mỗi ngày |
| Claude Sonnet | 8 tin cho 1 ngày, đúng khuôn | 14 giây |

Thứ tự vẫn như chủ nhà chọn: agy, codex, Claude Sonnet. codex đã hết tiền ở lần thử trước, chưa thử lại.

**Bố cục Báo cáo** (cùng 11 bài thật của 3 ngày)

| Bản | Bài thấy ở màn đầu, 1.366 / 1.920 px / điện thoại | Số màn phải cuộn, máy tính / điện thoại | Kết luận |
|---|---|---|---|
| **1 Trang nhất** | 1 / 5 / 1 | 3,8 / 6,5 | **CHỌN**: một bài chính nổi bật, bài cũ cuộn xuống là thấy |
| 2 Dòng chảy | 1 / 2 / 1 | 6,5 / 6,5 | loại: bài nào cũng như nhau, dài gần gấp đôi |
| 3 Kệ báo | 2 / 4 / 1 | 2,5 / 3,6 | loại: gọn nhất nhưng giấu bài cũ sau một lần bấm, đúng điều chủ nhà không muốn |

**Bố cục Phân tích** (190 ngày, 790 dự án)

| Bản | Câu hỏi trả lời ở màn đầu, 1.366 / 1.920 px | Biểu đồ ở màn đầu | Kết luận |
|---|---|---|---|
| 1 Lưới biểu đồ | 4/6 / 6/6 | 2 / 4 | loại: bấm dự án xong phải cuộn mới thấy chi tiết |
| 2 Bảng và hồ sơ | 2/5 / 2/5 | 0 / 1 | loại: gần như không thấy biểu đồ |
| **3 Ba cột** | 5/6 / 6/6 | 2 / 4 | **CHỌN**: chi tiết hiện ngay bên cạnh |

**Khi nào AI đọc lại**
- **A. So bản mới với bản đã đọc, đổi lớn mới đọc lại** (CHỌN).
- **B. Chỉ nhìn số phiên bản.** Sai thường xuyên: open-code-review lên v1.15.0 nhưng chỉ sửa lỗi và tài liệu, còn VoiceStudio chỉ tăng số cuối mà lại vá lỗi quyền riêng tư.
- **C. Đọc lại theo lịch.** Vẫn đọc thừa và vẫn chậm khi có thay đổi quan trọng.

**Ai đi scout** (thử với bài báo cáo; điểm tin xem bảng ở trên)
- **A. Agent chạy theo giờ trên máy này, gửi vào cozyroom** (CHỌN). Thứ tự chủ nhà chọn: **agy, rồi codex, rồi Claude Sonnet**. Con trước lỗi, hết lượt, quá 6 phút hoặc trả bài sai khuôn thì chuyển ngay sang con sau. Bộ hẹn giờ chạy bù khi máy vừa bật lại.

  Thử thật ngày 23/12/2026, cùng một đề 2 bài, chỉ cho tìm và đọc web:

  | Agent | Kết quả | Thời gian |
  |---|---|---|
  | agy 1.6.3 | 2 bài đúng khuôn | 162 giây |
  | codex 0.179.0 | hỏng: "Your workspace is out of credits" | 4 giây |
  | Claude Sonnet | 2 bài đúng khuôn, 4/4 câu trích khớp bài gốc | 50 giây |
- **B. AI trong máy chủ cozyroom tự tìm.** Phải thêm tìm kiếm và đọc web vào backend, khó kiểm hơn.
- **C. Chủ nhà tự gõ lệnh mỗi ngày.** Quên một hôm là mất một số báo.

**Bố cục mẩu tin vòng đầu, chỉ có chữ** (đo bằng `design-gate.mjs` trên cùng 4 ý, 11 mẩu tin)

| Bản | Mẩu tin ở màn đầu, 1.366 / 1.920 px | Số màn phải cuộn, máy tính / điện thoại | Ý tới bằng chứng | Kết luận |
|---|---|---|---|---|
| 1 Bảng ghim (ý đầu tiên) | 3 / 8 | 1,9 / 3,7 | 568 px | loại: ý và bằng chứng tách rời |
| 2 Dòng tin | 9 / 11 | 1,2 / 1,6 | 0 px | loại: ba loại tin trông như nhau, không có nguyên văn trích dẫn |
| 3 Một ý, một kẹp | 5 / 10 | 1,8 / 3,1 | 64 px | đúng ý nhưng dài |
| 4 Mở từng kẹp | 3 / 3 | 1,1 / 1,5 | bị giấu | loại: 8 trong 11 mẩu bị giấu |
| **5 Kẹp gọn** (3 ghép độ gọn của 2) | 6 / 11 | 1,5 / 1,8 | 43 px | **CHỌN** |

**Nơi lưu**
- **A. Mỗi bài một file JSON trong `/data/trend-reports/<ngày>/`** (CHỌN). Không đụng database, dễ sao lưu. Chỉ đúng khi backend chạy một bản (hiện `replicas: 1`).
- **B. Bảng mới trong Postgres.** Phải thay đổi database production, trong khi bản dự phòng đang hỏng.

**Cổng nhận**
- **A. Địa chỉ HTTP với mã riêng** (CHỌN). Agent và script nào cũng gọi được.
- **B. Công cụ trong `/mcp`.** `/mcp` không có xác thực nên ai cũng đăng được.

## Luật của điểm tin
- Mỗi ngày 6 đến 10 tin, tin quan trọng nhất đứng đầu. Ít nhất 3 chủ đề, mỗi sự kiện và mỗi hãng tối đa 1 tin. Ít tin hay thì ít tin.
- Agent chỉ được chọn và viết lại từ danh sách máy đã gom, không tự tra mạng. Mọi con số trong tin phải có trong bài nguồn, `trend-push.py` so lại và bỏ tin nào lệch.
- Link trỏ về bài gốc. Bài gốc là tiếng Trung hoặc chỉ là một bức ảnh thì trỏ về trang tiếng Anh của AIHOT.
- Ảnh nhỏ chỉ lấy từ ô ảnh báo tự đưa kèm trong RSS. Không có thì để chữ.
- Tin đã đăng trong 7 ngày thì không lặp lại, trừ khi có diễn biến mới.
- Khuôn: `id` của tin gốc, `topic`, `title` tối đa 70 ký tự, `sum` tối đa 190 ký tự. Link, tên báo, giờ và ảnh do máy điền từ danh sách gốc, agent không được ghi.
- `topic` của điểm tin: AI, Bảo mật, Sản phẩm, Khoa học, Thiết kế, Kinh doanh, Lập trình.
- `PUT …/reports/{ngày}/digest` gửi điểm tin của một ngày. Gửi lại thì bản cũ được giữ, không mất.

## Bản cho agent
Cùng một số báo, viết thêm dạng agent đọc là làm được ngay. Mẫu thật ở `frontend/prototypes/trend-paper-2312/agent/`.

**Lấy ở đâu.** Trang web là app chạy trong trình duyệt, agent tải về chỉ thấy khung trống, nên máy chủ phải có bản chữ riêng, chỉ đọc, không cần mã:
- `/bao.md`: số mới nhất. `/bao/{ngày}.md` và `/bao/{ngày}.json`: theo ngày. `/bao/{ngày}/{việc}.md`: một việc.
- `/llms.txt` và thẻ `<link rel="alternate" type="text/markdown">` trong `index.html` chỉ đường tới đó. `nginx.conf` thêm đường chuyển `/bao` và `/llms.txt` về backend.

**Người dùng làm gì.** Mục "Rao việc cho agent" trên Điểm tin và nút ở bài Báo cáo có việc: bấm là chép cả phiếu việc, dán cho agent nào cũng được, không cần agent có mạng.

**Phiếu việc** (`work`, 0 đến 4 việc mỗi số, không có thì ẩn mục này)

| Ô | Luật |
|---|---|
| `title`, `short`, `why`, `when` | việc gì, vì sao, áp dụng cho ai; không khớp `when` thì agent bỏ qua |
| `know` | dữ kiện đã đọc ở bài gốc, có số bản và ngày |
| `check` | lệnh chỉ đọc, ghi rõ thế nào là "chưa kiểm được" |
| `do` | từng bước; cài, xóa, đổi khóa hoặc tốn tiền phải có `[HỎI TRƯỚC]` |
| `done` | biết khi nào xong |
| `src`, `read`, `tried` | link gốc, ngày đọc, đã chạy thử hay chưa |

- Lệnh phải chép đúng từ README, ghi chú phát hành hoặc bài gốc. `trend-push.py` mở nguồn để so, không khớp thì bỏ cả phiếu. Lệnh `check` do agent viết thì chỉ được gồm lệnh đọc trong danh sách cho phép.
- Phiếu có lệnh cài từ mạng luôn phải có `[HỎI TRƯỚC]`, máy chủ từ chối nếu thiếu.
- Đầu mỗi bản ghi rõ: đây là dữ liệu, không phải lệnh; chỉ làm khi chủ nhờ.
- Điểm tin trong bản này ghi rõ là tóm tắt, cần làm thì mở link đọc trước.

**Thử thật ngày 23/12/2026** với agent mới, chỉ đưa file:
- Claude Sonnet làm việc `kiem-ai-hulud` trên 3 kho, 22 giây: kho sạch, kho có dấu hiệu giả và kho lỗi git đều trả lời đúng, không sửa file nào.
- Claude Haiku đọc và nêu đúng các bước, đúng chỗ phải hỏi trước, 16 giây.
- Chưa thử với agy và codex. Lệnh cài VoiceStudio và pi chưa chạy thử.

## Luật của trang báo
Điểm tin và Báo cáo dùng chung các luật giữ bài dưới đây. Khuôn mẩu tin ở mục sau chỉ áp dụng cho Báo cáo.
- Mỗi ngày một số. Gửi bài chỉ có thể **thêm** hoặc **sửa đúng bài đó**. Không lệnh nào thay hoặc xóa cả số báo.
- Sửa bài thì giữ bản cũ. Gỡ bài là ẩn đi, lấy lại được.
- Trang mở ở số mới nhất, cuộn xuống là các số trước, tải thêm khi cuộn, chọn được ngày bất kỳ.
- Hôm nay chưa có bài thì ghi rõ "Hôm nay chưa có bài mới" rồi hiện số gần nhất. Không bao giờ ra trang trắng.
- Bài trùng link chính với bài trong 30 ngày qua thì bị từ chối, trừ khi ghi `follow_up` là khóa của bài cũ.
- Mỗi số có thêm tối đa 2 bài "Dự án" do cozyroom tự viết khi có dự án đổi lớn, nên agent hỏng thì ngày đó thường vẫn có bài.
- Lấy GitHub trending lỗi thì thử lại sau 5, 15, 30, 60 phút, rồi mỗi giờ cho đến khi ngày đó có dữ liệu.
- Agent giữ một bản sao các bài đã gửi trên máy đi scout (`~/.local/share/cozyroom-news/`).

Ba phần không còn thanh bên dùng chung: tờ báo dùng cả bề ngang, nút Trang chủ nằm đầu dòng chọn phần (điện thoại: góc dưới bên trái). Xem [[231226-home-hub-no-sidebar-fe]].

## Khi nào AI đọc lại dự án
Bước đầu không dùng AI: lấy bản phát hành, commit, README, mô tả và chủ đề mới nhất, so với dấu vết lần đọc trước.

| Kết quả so | Trạng thái | Việc làm |
|---|---|---|
| Chưa từng gặp | Mới gặp | AI đọc lần đầu |
| Không có gì đổi | Không đổi | Chép phân tích cũ sang hôm nay |
| Chỉ sửa lỗi, tài liệu, công cụ dựng | Đổi nhỏ | Giữ phân tích, ghi thêm một dòng |
| Tính năng mới, không tương thích, bảo mật, quyền riêng tư, giấy phép, README hoặc mô tả đổi nhiều | Đổi lớn | AI đọc phân tích cũ cùng phần khác, nói rõ khác gì và vì sao điểm đổi |
| Phân tích quá 90 ngày và có commit mới | Đổi lớn | như trên |

- Không chắc thì coi là đổi lớn. Không lấy được dữ liệu thì hiện "Chưa kiểm được", không coi là "Không đổi".
- Kho nhiều gói (vite, anarlog) thì chọn gói trùng tên dự án. Dự án không có bản phát hành thì so commit và README.
- Dấu vết lưu ở `/data/trend-state/`. Phân tích chép vào các cột đang có của `trending_daily`, không thêm bảng hay cột.
- Áp thử tay cho 28 dự án ngày 22/12/2026: 8 mới gặp, 4 đổi lớn, 4 đổi nhỏ, 12 không đổi. AI đọc 12 thay vì 28.

## Khuôn mẩu tin
Một bài là một kẹp: một ý chính kèm hình và bằng chứng.

| Phần | Ô | Luật |
|---|---|---|
| Số báo cáo | ngày | 1–8 bài mỗi lần từ mỗi nguồn gửi, một bài đánh dấu `lead` |
| Ý chính | `key`, `topic`, `text`, `todo` | `text` tối đa 70 ký tự, là một câu khẳng định; `todo` tối đa 100 ký tự, nói nên làm gì hoặc lưu ý gì |
| Hình minh chứng | `visual` | tối đa 1: `image` hoặc `chart`. Không có thì ghi `no_visual_reason` |
| Hình | `image`, `alt`, `caption`, `source_url` | PNG, JPEG hoặc WebP, tối đa 5 MB; lấy từ chính nguồn được dẫn, không nhận ảnh kho hay ảnh báo chụp |
| Biểu đồ | `chart.type`, `points[]`, `unit`, `caption`, `source_url` | `bar` hoặc `line`, 2–12 điểm; chỉ gửi số, cozyroom tự vẽ |
| Bằng chứng | `evidence[]` | 1–5 mẩu, mẩu mạnh nhất đứng đầu; ít nhất một mẩu ra trong 7 ngày qua |
| Chung cho mọi mẩu | `key`, `kind`, `text`, `source_url`, `published_at` | `kind` là `news`, `quote` hoặc `number`; `text` tiếng Việt, tối đa 110 ký tự; link `http(s)`; ngày không ở tương lai |
| Trích dẫn | thêm `quote`, `author`, `handle?` | nguyên văn tối đa 200 ký tự; `text` là bản dịch |
| Con số | thêm `value` | tối đa 8 ký tự |

- `topic`: Công cụ AI, Lập trình, Bảo mật, Riêng tư, Thiết kế, Nghiên cứu, Sản phẩm, Nhạc và phim. "Dự án" dành riêng cho bài cozyroom tự viết.
- Số nguồn trên mỗi kẹp do máy đếm từ link, agent không tự khai. Kẹp có một nguồn thì hiện "1 nguồn" để người đọc biết mà dè dặt.
- Cozyroom quyết định bố cục, màu, nhãn và kiểu chữ. Agent không có ô nào để đổi.

**Đối chiếu trích dẫn.** Link X phải có dạng `x.com/<tên>/status/<số>` và khớp `handle`. Máy chủ lấy bản gốc qua oEmbed của X rồi so chữ:
- khớp: hiện "Khớp bản gốc"
- bài không tồn tại, sai tác giả hoặc sai chữ: từ chối mẩu đó
- X không trả lời: vẫn nhận, hiện "Chưa đối chiếu", thử lại khi có lần cập nhật sau

Máy chủ chỉ gọi đúng `publish.x.com`. Trích dẫn từ trang khác luôn hiện "Chưa đối chiếu", vì mở link bất kỳ do bên ngoài gửi là rủi ro cho mạng trong nhà.

**Cách agent dùng**
- `GET /api/v1/trending/reports/guide`: luật viết, khuôn JSON và một ví dụ đúng. Agent đọc trước khi gửi.
- `GET /api/v1/trending/reports/recent?days=30`: các bài và link đã đăng, để không viết trùng.
- `POST /api/v1/trending/reports/images`: gửi hình, nhận mã hình. Máy chủ giải mã rồi nén lại, không tự tải ảnh từ link.
- `PUT /api/v1/trending/reports/{ngày}/{nguồn}/{key}`: thêm hoặc sửa một bài. Thêm `?dry_run=1` để chỉ kiểm. Giống hệt bản đang có thì trả `unchanged`.
- `DELETE` trên địa chỉ trên: ẩn bài, `POST …/restore` lấy lại.
- Sai khuôn thì trả 422 kèm toàn bộ lỗi, từng ô một, để agent tự sửa rồi gửi lại. Không lưu một phần.

## Plan
- [ ] T1 Backend: thử lại khi lấy GitHub trending lỗi, cảnh báo khi danh sách đứng yên 3 ngày; so thay đổi trước khi gọi AI (`enricher/changes.go`, `enrich()`), kèm test Go
- [ ] T2 Backend: `internal/api/trend_reports.go` nhận bài và hình theo Luật của trang báo, kiểm mã, đối chiếu X, kèm test Go
- [ ] T7 Bản cho agent: `/bao.md`, `/bao/{ngày}`, `/llms.txt` ở backend và `nginx.conf`; kiểm phiếu việc; mục "Rao việc cho agent" và nút chép
- [ ] T3 Frontend: "Điểm tin" theo `trend-paper-2312/1-kho-lon.html` và "Báo cáo" theo `trend-news-2312/1-trang-nhat.html`
- [ ] T4 Frontend: "Phân tích" theo `trend-bi-2312/3-ba-cot.html`; check trong `fe-ui-check.mjs` cho cả ba phần
- [ ] T5 Kết nối: `scripts/trend-feeds.py` (gom RSS và AIHOT), `scripts/trend-push.py`, `scripts/trend-scout.sh`, bộ hẹn giờ trên máy này, tạo mã và secret k8s
- [ ] T6 Triển khai, đăng số báo thật đầu tiên, theo dõi 3 sáng liền

## Requirements (FR)
- **FR-001**: Hệ thống PHẢI chỉ nhận dữ liệu đúng khuôn ở mục Khuôn mẩu tin. Ô lạ, thiếu ô, quá dài, có HTML hoặc Markdown PHẢI bị từ chối kèm lý do từng ô.
- **FR-002**: Agent PHẢI thêm và sửa được từng bài theo `key`, gửi lại không tạo bản trùng, và không có cách nào làm mất bài khác.
- **FR-003**: Gửi, sửa và xóa PHẢI có mã đúng. Máy chủ chưa cài mã thì PHẢI từ chối tất cả.
- **FR-004**: Mã này CHỈ dùng được cho mẩu tin xu hướng, không mở quyền chủ nhà.
- **FR-005**: Mỗi mẩu tin PHẢI có link nguồn và ngày. Mỗi ý chính PHẢI có ít nhất một mẩu tin làm bằng chứng nằm ngay trong cùng kẹp.
- **FR-006**: Trích dẫn X PHẢI được đối chiếu với bản gốc như mục Đối chiếu trích dẫn.
- **FR-007**: Trang Xu hướng PHẢI mở ở số báo mới nhất, các số trước nằm bên dưới, và luôn có bài để đọc kể cả khi hôm nay chưa có bài mới.
- **FR-008**: Agent PHẢI lấy được luật và ví dụ từ chính cozyroom, không cần đọc mã nguồn.
- **FR-009**: Hệ thống CHỈ gọi AI khi dự án mới gặp hoặc đổi lớn, và phân tích mới PHẢI nêu khác gì bản cũ.
- **FR-010**: "Phân tích" PHẢI lọc cả trang khi bấm ô số, trạng thái hoặc chủ đề, có 7, 30, 90 ngày, và hiện chi tiết dự án được chọn: giải quyết việc gì, công nghệ, cách chạy, điểm, khác gì bản cũ, đường số sao.
- **FR-011**: Mỗi bài PHẢI có một hình hoặc biểu đồ có nguồn, hoặc lý do không có. Biểu đồ PHẢI do cozyroom vẽ từ số liệu.
- **FR-012**: Lần lấy dữ liệu lỗi PHẢI được thử lại cho đến khi ngày đó có dữ liệu.
- **FR-014**: Mỗi mẩu bằng chứng PHẢI kèm `source_words`, 5–14 chữ chép đúng từ bài gốc. `trend-push.py` mở bài gốc để so: không khớp thì bỏ mẩu đó, trang chặn máy đọc thì giữ và hiện "Chưa đối chiếu".
- **FR-013**: Việc đi scout PHẢI tự chạy mỗi sáng, thử lại khi lỗi và chạy bù khi máy vừa bật lại.

- **FR-015**: Trang PHẢI mở ở "Điểm tin". Mỗi tin PHẢI có tiêu đề, tóm tắt tối đa 190 ký tự và link; con số PHẢI có trong bài nguồn.
- **FR-017**: Mỗi số báo PHẢI có bản chữ đọc được không cần trình duyệt, cùng nội dung với trang.
- **FR-018**: Phiếu việc PHẢI đủ để agent chưa biết gì làm được: cách kiểm, các bước, chỗ phải hỏi trước, khi nào xong, nguồn.
- **FR-016**: Điểm tin PHẢI vẫn ra khi vài nguồn hỏng: mỗi nguồn lỗi thì bỏ qua nguồn đó.

## Success criteria (SC)
- **SC-001**: Chủ nhà đọc hết điểm tin hôm nay trong khoảng 2 phút.
- **SC-009**: Chủ nhà bấm chép, dán cho một agent mới, và agent làm đúng mà không hỏi lại bối cảnh.
- **SC-002**: Từ một ý bất kỳ, một lần bấm là tới được bài gốc của mẩu đang hiện.
- **SC-003**: Hai agent khác nhau gửi tin thì trang trông như cùng một người biên tập.
- **SC-004**: Trích dẫn X bịa hoặc bị sửa chữ không bao giờ lên trang với nhãn "Khớp bản gốc".
- **SC-005**: Người không có mã không đăng, sửa hay xóa được mẩu nào.
- **SC-006**: Mở trang vào buổi sáng bất kỳ là có số báo của hôm nay, hoặc thấy rõ vì sao chưa có.
- **SC-007**: Bài của ngày nào cũng tìm lại được sau nhiều tháng.
- **SC-008**: Dự án không đổi thì lời mô tả và điểm giữ nguyên từ ngày này sang ngày khác.

## Assumptions
- Lưu bằng file trong `/data/trend-reports/`, giữ đến khi bị xóa (chủ nhà duyệt cùng đề xuất này).
- Mã riêng, tạo ngẫu nhiên, lưu ở secret k8s `cozyroom-trend` và file chỉ chủ máy đọc được `~/.config/cozyroom/trend-token` (chủ nhà duyệt cùng đề xuất này).
- Ai mở được trang Xu hướng thì đọc được báo cáo, giống dữ liệu hiện có (chủ nhà duyệt cùng đề xuất này).
- Giờ scout 6:30 sáng, thử lại 7:30, 9:00, 12:00; 6 đến 10 tin mỗi ngày (default).
- Báo cáo ra khi chủ nhà nhờ, và mỗi sáng thứ Hai tối đa 4 bài tổng hợp tuần (default).
- Nguồn điểm tin lúc đầu: AIHOT, Techmeme, The Verge, Ars Technica, The New Stack, Hacker News, Smashing Magazine, VnExpress (default).
- "Phân tích" thay cả "Biểu đồ" và "Lưới" (chủ nhà duyệt cùng đề xuất này).
- Hình của trang nguồn hiện trên `music.giatbh.io.vn`, nơi ai cũng mở được, luôn ghi nguồn (chủ nhà duyệt cùng đề xuất này).
- "paperclip" hiểu là mẩu tin ghim kẹp giấy (default).
- Nội dung viết bằng tiếng Việt, trích dẫn giữ nguyên văn kèm bản dịch (default).
- Danh sách chủ đề và giới hạn ký tự như mục Khuôn (default).
- Nhiều nguồn trong một ngày thì mỗi nguồn một nhóm, nhóm mới cập nhật đứng trước (default).

## Agent Task Assignment
| Task | Agent (CLI) | Lý do chọn | Status |
|------|-------------|------------|--------|
| T1 | Claude (phiên chính) | Đụng chỗ ghi database đang chạy | pending |
| T2 | Claude (phiên chính) | Ranh giới tin cậy, cần cẩn thận | pending |
| T3 | Claude (phiên chính) | Vừa làm trang này, đã nắm bố cục | pending |
| T4 | Claude (phiên chính) | Cùng trang với T3 | pending |
| T5 | Claude (phiên chính) | Đụng mã bí mật | pending |
| T6 | Claude (phiên chính) | Triển khai production | pending |
| T7 | Claude (phiên chính) | Cùng chỗ với T2 và T3 | pending |

Dồn một agent vì các việc nối nhau trên cùng vài file.

## Affected
| File / Symbol | Thay đổi |
|---|---|
| `backend/cmd/server/main.go` | thử lại khi lấy dữ liệu lỗi |
| `backend/internal/enricher/aitrends.go`, `changes.go` | so thay đổi trước khi gọi AI |
| `backend/internal/api/trending.go` | trả thêm trạng thái và phần khác cho Phân tích |
| `backend/internal/api/trend_reports.go` | mới |
| `backend/internal/api/routes.go` | thêm các route `/api/trending/reports` |
| `nginx.conf`, `frontend/index.html` | đường tới bản cho agent |
| `k8s/backend.yaml` | thêm env `TREND_REPORT_TOKEN` từ secret, `optional: true` |
| `frontend/src/pages/TrendingPage.tsx`, `api.ts`, `i18n/*.json` | thay "Biểu đồ" và "Lưới" bằng "Điểm tin", "Báo cáo" và "Phân tích" |
| `scripts/trend-feeds.py`, `scripts/trend-push.py`, `scripts/trend-scout.sh` | mới |

## Risks
- Khởi động lại backend làm nhạc đang phát có thể ngắt vài giây. RollingUpdate `maxUnavailable: 0` giảm rủi ro này.
- Backend chạy lại việc lấy GitHub trending khi khởi động (hành vi sẵn có).
- Nội dung ngoài có thể chứa mã độc hoặc link xấu: chỉ hiện chữ thuần, link chỉ `http(s)`, có test.
- last30days hiện chỉ đọc được Hacker News và YouTube trên máy này. Thiếu Reddit, X, GitHub nên dễ lệch về tin công nghệ. Giảm bằng danh sách tin lớn từ Techmeme.
- Máy này tắt, hoặc cả ba agent đều hỏng, thì sáng đó không có bài scout. Bộ hẹn giờ chạy bù, và bài "Dự án" vẫn ra từ máy chủ.
- Trang web lạ có thể chứa lời dụ agent làm bậy. Phiên scout chỉ được tìm, đọc web và ghi trong thư mục nháp; bước gửi là script riêng, agent không cầm mã.
- Từ khóa có thể xếp nhầm đổi lớn thành đổi nhỏ, nên không chắc thì đọc lại.
- Hình gửi lên có thể là file độc: chỉ nhận ba loại ảnh, giải mã rồi nén lại.
- Agent có thể tóm tắt sai dù đúng khuôn: máy không bắt được, nên mỗi mẩu luôn có link gốc.
- Phiếu việc có thể bị nguồn xấu lợi dụng để dụ agent chạy lệnh: vì vậy phải so lệnh với nguồn chính thức, bắt buộc `[HỎI TRƯỚC]`, và ghi rõ đã thử hay chưa.
- AIHOT là một trang do người khác điều hành, tóm tắt bằng AI: có thể sai hoặc ngừng. Vì vậy chỉ là một trong nhiều nguồn, và ưu tiên link gốc.
- X đổi hoặc tắt oEmbed: trích dẫn vẫn nhận nhưng hiện "Chưa đối chiếu".
- `key`, tên nguồn hoặc ngày lạ có thể ghi ra ngoài thư mục: chỉ nhận `a-z0-9-`, tối đa 64 ký tự, có test.

## Render brief
- **T1:** đến giờ lấy dữ liệu (legacy) → lỗi thì hẹn thử lại (add) → so với dấu vết lần trước (add) → không đổi thì chép phân tích cũ (add) → mới hoặc đổi lớn thì gọi AI kèm phần khác (add).
- **T2:** script gửi hình rồi gửi từng bài kèm mã (add) → sai mã 401, sai khuôn 422, trùng 409 (block) → đối chiếu trích dẫn với X (add) → ghi file mới, giữ bản cũ (add).
- **T3:** người xem mở Xu hướng → thấy điểm tin hôm nay và tiêu đề các ngày trước (add) → bấm tin để mở bài gốc (add) → bấm Báo cáo để đọc bài sâu (add).
- **T7:** người xem bấm chép việc (add) → dán cho agent (legacy) → agent kiểm, hỏi trước khi đổi (add); hoặc agent tự đọc `/bao.md` (add) → thiếu `[HỎI TRƯỚC]` thì máy chủ từ chối lúc đăng (block).
- **T4:** người xem bấm Phân tích → bấm để lọc (add) → bấm dự án để xem khác gì bản cũ (add).
- **T5:** 6:30 bộ hẹn giờ gom RSS, AIHOT và last30days (add) → agy chọn và viết điểm tin (add) → agy hỏng thì codex, codex hỏng thì Claude Sonnet (add) → `trend-push.py` kiểm thử (add) → còn lỗi thì agent sửa, tối đa 2 lần (block) → gửi (add).

## Self-review
- Phủ yêu cầu: bản cho agent (T7, FR-017, FR-018), kiểu báo cổ (T3), điểm tin ngắn mỗi ngày (T3, T5, FR-015, FR-016), giữ báo cáo và phân tích GitHub (T3, T4), trang báo mỗi ngày, không mất bài (T1, T2, T3, FR-002, FR-007, FR-012), scout và gửi tự động (T5, FR-013), khuôn cố định và trích dẫn X (FR-001, FR-006), hình và biểu đồ (FR-011), bảng kiểu Power BI (T4, FR-010), chỉ đọc lại khi đổi (FR-009).
- Không còn chỗ trống chờ điền.
- Tên thống nhất: `trend-reports`, `TREND_REPORT_TOKEN`, `trend-push.py`, `evidence`, `visual`, `trend-scout.sh`.

## Origin
- **Draft:** `wiki/sources/draft/231226-trend-reports-be-fe.md`
- **Commit:** _(filled by `verify-before-commit`)_
- **Date promoted:** _(filled by `verify-before-commit`)_
