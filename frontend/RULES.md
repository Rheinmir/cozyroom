# Luật frontend cozyroom

Phiên bản 1 · 2026-12-21 · nhánh `kiluz/fe-refactor`

Tài liệu này thay cho các luật thiết kế cũ (hallmark, DESIGN.md, .impeccable và các skill "taste") khi làm việc trên frontend cozyroom. Lý do thay và cách phân loại từng luật cũ nằm ở `frontend/audit/2026-12-20/rules-audit.md`.

## 0. Nguyên tắc

1. **Luật nào cũng phải có lý do nghiệp vụ.** Lý do phải chỉ ra được gia đình nhận được gì, hoặc cái gì hỏng với họ: ai, trên máy nào, trong tình huống nào. "Trông premium", "chống AI slop", "đẹp hơn" không phải lý do.
2. **Luật nào cũng phải có thước đo, ngưỡng và cách kiểm.** Ngưỡng là con số máy đo được. Cách kiểm là một script chạy được, hoặc một bước kiểm tay có ghi rõ vì sao chưa tự động được.
3. **AI tự chấm UI không phải là bằng chứng.** Trong nghiên cứu UICrit chỉ 13% lời phê UI của model là đúng. Điểm /10, "58/58 slop test", "Core Web Vitals plausibly hit" đều không được dùng làm cổng. AI được đề xuất, nhưng con số và người duyệt mới là cổng (FE-V02).
4. **Luật khẩu vị** (font, bảng màu, bo góc, motion trang trí) chỉ còn ở Phụ lục A, và là tuỳ chọn.
5. **Nguồn số duy nhất** của mọi ngưỡng máy kiểm là `frontend/scripts/fe-budgets.json`. Bảng dưới đây chép lại các ngưỡng để dễ đọc. Khi đổi một ngưỡng, phải sửa cả hai chỗ trong cùng một commit và ghi lý do (FE-R01).

### Cách đọc mỗi luật

| Trường | Ý nghĩa |
|---|---|
| **Luật** | điều phải đúng |
| **Vì sao** | gia đình được gì / cái gì hỏng với họ (kèm sự cố thật nếu có) |
| **Đo / ngưỡng** | metric và con số. `fail` thì exit 1. `warn` chỉ báo, không chặn. |
| **Kiểm** | `[máy]` = script đã kiểm (`fe-check.mjs` nếu không ghi tên khác). `[cần viết]` = check chưa có, mô tả cách viết. `[tay]` = phải kiểm trên máy thật, ghi lý do. |
| **Baseline** | số đo của bản đang chạy production (commit `0bd3cc5`), lấy từ `frontend/audit/2026-12-20/` |

### Cách chạy

```bash
# CỔNG TRƯỚC DEPLOY (khoảng 1 phút, dữ liệu giả, không đụng production), rồi kiểm từng pod SAU deploy
bash frontend/scripts/gate.sh
bash frontend/scripts/check-pods.sh

# đo toàn bộ (15 route × desktop 1440×900 + mobile 390×844), lưu ảnh + results.json + summary.md
node frontend/scripts/fe-check.mjs --base http://localhost:30080 --out frontend/audit/$(date +%F)

# cổng "không được tệ hơn": lỗi đã biết chỉ qua được khi số đo không tăng (ratchet)
node frontend/scripts/fe-check.mjs --ratchet frontend/scripts/fe-known-failures.json --no-screens

# chỉ vài route, theme sáng, hoặc so ảnh với một lần chụp tham chiếu
node frontend/scripts/fe-check.mjs --routes tracks,npo --theme light --compare frontend/audit/2026-12-20
```

**`localhost:30080` là production.** Mỗi lần chỉ chạy một fe-check vào đó. Đo lặp lại nhiều lượt, chạy song song hay thử tải thì dùng container riêng hoặc dữ liệu giả (`fe-ui-check.mjs`). Ngày 23/12/2026, các lượt đo tự động chạy vào đây đã làm pod frontend hết bộ nhớ và khởi động lại 22–25 lần mỗi pod.

Script chỉ đọc. Mọi request không phải GET đều bị chặn và được ghi lại. Script không đăng nhập, không bấm nút ghi. Thao tác duy nhất nó làm là mở rồi đóng overlay now-playing.

---

## 1. Hiệu năng (P)

### FE-P01 — Mỗi trang có tối đa 3.000 DOM node sau khi tải xong
- **Vì sao:** Mỗi node làm tốn thời gian tính style, layout và bộ nhớ. Tab Tracks render cả 2.900 dòng, tức 64.913 node. Mỗi lần mở tab, main thread bị chặn 0,58–0,71 s; trong lúc đó chạm vào gì cũng không phản hồi. Trên iPhone, bộ nhớ cao còn làm iOS dễ kill PWA đang chạy nền, nhạc tắt và app load lại từ đầu.
- **Đo / ngưỡng:** `domNodes` ≤ 3.000 (fail). Lighthouse cảnh báo từ 1.400; đó là mục tiêu dài hạn.
- **Kiểm:** [máy] FE-P01.
- **Baseline:** tracks 64.913 · albums 9.917 · npo 4.667 · artists 4.314 · trending 1.617 · books 1.216. Các route khác đều dưới 1.000.

### FE-P02 — Không có task nào trên main thread dài quá 200 ms khi tải trang
- **Vì sao:** 200 ms là ngưỡng "tốt" của INP (Interaction to Next Paint). Nếu một task dài hơn mức đó, người bấm Play hoặc Back trong lúc task chạy sẽ thấy app đơ.
- **Đo / ngưỡng:** `longTaskMaxMs` ≤ 200 (fail).
- **Kiểm:** [máy] FE-P02 (PerformanceObserver `longtask`).
- **Baseline (3 lần đo):** tracks 584–713 ms. trending dao động 167–979 ms (mobile). Mọi route khác ≤ 151 ms.

### FE-P03 — Total Blocking Time khi tải ≤ 300 ms
- **Vì sao:** TBT là tổng thời gian app không phản hồi trong lúc load. Lighthouse coi < 200 ms là tốt. Cổng đặt ở 300 ms vì hai lần đo liên tiếp lệch nhau khoảng ±40 ms (trending mobile đo được 162 rồi 204 ms ở hai lần đầu). Mục tiêu vẫn là 200.
- **Đo / ngưỡng:** `tbtMs` ≤ 300 (fail).
- **Kiểm:** [máy] FE-P03.
- **Baseline (3 lần đo):** tracks 801–1.253 ms. trending 162–1.907 ms. Các route khác ≤ 159 ms.

### FE-P04 — Tối đa 25 request API khi mở một trang
- **Vì sao:** Sự cố tuần này: tab Tracks mount một FavoritePill cho mỗi dòng, mỗi cái tự gọi `/api/v1/playlists`. Kết quả là 2.938 request khi mở một trang, app treo, backend bị dội. Đặt trần thì một component lỡ tự fetch theo từng dòng sẽ bị bắt ngay lần chạy đầu.
- **Đo / ngưỡng:** `apiRequests` (fetch/xhr) ≤ 25 (fail).
- **Kiểm:** [máy] FE-P04. Đã chạy thử trên commit `161963a` (trước khi sửa), và check bắt được 2.938 lần gọi `/api/v1/playlists` (`frontend/audit/2026-12-20/detector-validation-161963a/`).
- **Baseline:** tối đa 16 (trending mobile). Mọi route đều đạt.

### FE-P05 — JS tải về lúc mở app lần đầu ≤ 350 KB (gzip)
- **Vì sao:** Sau mỗi lần deploy, mọi thành viên phải tải lại toàn bộ bundle, và lần mở đầu trên 4G là lúc chậm nhất. Hiện app ship một bundle 2,15 MB (644 KB gzip) cho mọi trang. Trong đó trang nhạc chỉ chạy 311–357 KB (15–17%), trang trending chạy 504 KB. Phần còn lại là code của trang khác (recharts, react-pdf, hls.js, react-markdown…), vẫn phải tải và parse.
- **Đo / ngưỡng:** `jsKB` (gzip, tính lại từ body nên không phụ thuộc việc server có nén hay không) ≤ 350 (fail).
- **Kiểm:** [máy] FE-P05. Phụ: mục Coverage trong `summary.md` cho biết bao nhiêu KB JS thực sự chạy trên từng route.
- **Baseline:** 644 KB gzip trên mọi route.

### FE-P06 — CSS tải về ≤ 60 KB (gzip)
- **Vì sao:** CSS chặn render: chưa tải xong CSS thì chưa vẽ được gì. Hiện CSS vẫn trong ngưỡng, nhưng `index.css` dài 5.974 dòng, và 55% số byte không khớp phần tử nào trên 15 route trong các trạng thái đã đo. Ngưỡng này giữ cho việc tách và dọn CSS (SPEC T7) không làm CSS phình thêm.
- **Đo / ngưỡng:** `cssKB` gzip ≤ 60 (fail).
- **Kiểm:** [máy] FE-P06 + Coverage CSS hợp nhất.
- **Baseline:** 30,5 KB gzip (160 KB raw). Đạt.

### FE-P07 — LCP ≤ 2,5 s · FE-P08 — CLS ≤ 0,1
- **Vì sao:** Đây là hai ngưỡng "tốt" của Core Web Vitals. LCP là lúc nội dung chính hiện ra. CLS đo trang có giật nhảy khi ảnh hoặc dữ liệu về hay không (bấm nhầm bài vì danh sách nhảy).
- **Đo / ngưỡng:** `lcpMs` ≤ 2.500 và `cls` ≤ 0,1 (fail).
- **Kiểm:** [máy] FE-P07, FE-P08.
- **Baseline:** CLS ≤ 0,062 ở mọi nơi, đạt. Khi bundle tải nhanh, LCP là 0,36–2,0 s. Còn 5–10/30 lần tải mỗi lượt đo thì LCP là 13–60 s, vì bundle tải chậm (xem FE-P11).

### FE-P09 — Tối đa 120 request ảnh khi mở trang (warn)
- **Vì sao:** Ảnh bìa là thứ tốn băng thông 4G nhất. Ảnh phải lazy-load và có kích thước (`?w=`).
- **Đo / ngưỡng:** `imageRequests` ≤ 120 (warn).
- **Kiểm:** [máy] FE-P09.
- **Baseline:** tối đa 102 (playlists). Đạt.

### FE-P10 — Không có animation lặp vô hạn khi app đứng yên (warn)
- **Vì sao:** Animation chạy mãi khi không ai xem làm tốn pin điện thoại và CPU. Hiện có 2 animation vô hạn trên `body` ở mọi trang. Khi overlay đóng, mobile còn thêm 4 cái nữa (`water-shimmer`, `player-mini-progress-fill`).
- **Đo / ngưỡng:** `infiniteAnimations` (Web Animations API, `iterations = Infinity`, đang chạy) = 0 (warn).
- **Sửa 23/12/2026:** ảnh cử động của Nhật Báo vẽ lại 39 lần mỗi giây suốt lúc mở trang, màn hình xem từ xa phải nhận 4,6 MB mỗi giây ("Lag quá"). Hình trang trí chỉ được cử động vài giây khi vừa hiện hoặc khi có người chạm, rồi đứng yên. `fe-ui-check.mjs` đo: 9 giây sau khi mở, tối đa hai lần vẽ lại mỗi giây. Thứ báo "đang chạy" (đĩa xoay, vạch nhạc, chấm chờ AI) được lặp mãi nhưng phải dùng `steps()`: vạch nhạc còn 4 lần vẽ lại mỗi giây thay vì 60.
- **Kiểm:** [máy] FE-P10; `fe-static.mjs` chặn từ lúc đóng gói vòng lặp không có `steps()`.
- **Baseline:** 2 trên mọi route, 6 ở npo mobile.

### FE-P11 — File JS/CSS chính tải xong trong ≤ 3 s
- **Vì sao:** Đây là lỗi tác động lớn nhất mà lần đo này tìm ra. Trong 3 pod `frontend`, pod nằm trên node `rhein-k8s-s2` cần 23–50 s để trả bundle 2,1 MB. Cả localhost:30080 lẫn production đều đi qua pod này: 6/12 lần tải bundle qua `https://music.giatbh.io.vn` mất 26–48 s. Gia đình gặp màn hình trắng nửa phút sau mỗi lần deploy hoặc khi cache hết. Nguyên nhân gốc nằm ở hạ tầng (đường mạng giữa các node), nhưng frontend giảm được tác động bằng FE-P12 và FE-P05.
- **Đo / ngưỡng:** `assetMaxMs` ≤ 3.000 (fail).
- **Kiểm:** [máy] FE-P11.
- **Baseline:** fail ngẫu nhiên ở 5–10/30 lần tải mỗi lượt đo (17–33%), với thời gian tải 21–32 s.

### FE-P12 — Server gốc phải nén JS/CSS (gzip hoặc br)
- **Vì sao:** `nginx.conf` của container frontend hiện không bật gzip, nên chặng pod → cloudflared phải chở 2,1 MB thay vì 656 KB. Bật gzip giảm số byte đi qua đường chậm ở FE-P11 khoảng 3,3 lần. Việc này nằm trong `nginx.conf` của frontend, không đụng backend hay k8s.
- **Đo / ngưỡng:** `uncompressedAssets` (file JS/CSS ≥ 10 KB trả về không có `content-encoding`) = 0 (fail).
- **Kiểm:** [máy] FE-P12.
- **Baseline:** 2 file (bundle JS + CSS) trên mọi route. Đã bật gzip trong `nginx.conf` của nhánh này (2.145 KB còn 640 KB); `fe-static.mjs` giữ không cho tắt, `check-pods.sh` kiểm từng pod.

### FE-P13 — Danh sách dài phải dùng windowing hoặc phân trang
- **Vì sao:** Đây là cách để đạt FE-P01 và FE-P02 trên Tracks và Albums. Mỗi dòng Tracks tốn khoảng 22 node, nên 100 dòng đã khoảng 2.200 node.
- **Đo / ngưỡng:** Một danh sách có thể vượt 100 phần tử thì chỉ render những dòng đang hiện cộng một vùng đệm, tối đa khoảng 100 dòng tại một thời điểm.
- **Kiểm:** [máy, gián tiếp] FE-P01/FE-P02 trên tracks, albums, artists. [cần viết] Thêm vào fe-check bước cuộn tới cuối danh sách Tracks, đo long task khi cuộn (≤ 200 ms) và số dòng đang có trong DOM (≤ 150).
- **Baseline:** tracks 2.900 dòng, albums khoảng 1.000 thẻ. Chưa có virtualization nào.

---

## 2. An toàn tương tác (S)

### FE-S01 — Không có lớp vô hình nào chặn click/hover
- **Vì sao:** Sự cố tuần này: overlay now-playing khi đóng có `opacity:0` nhưng con của nó vẫn nhận pointer event. Lớp vô hình đó nuốt hover và click trên mọi trang. Người dùng thấy nút nhưng bấm không ăn.
- **Đo / ngưỡng:** Thả lưới 16×10 điểm lên viewport. Tại mỗi điểm, `elementFromPoint` trả về phần tử nhận click. Nếu phần tử đó có tích opacity tổ tiên < 0,05 hoặc đang `visibility:hidden`, tính là một bẫy. Ngưỡng: `invisibleHitTraps` = 0 (fail). Đo lúc tải xong, và đo lại sau khi đóng overlay.
- **Kiểm:** [máy] FE-S01. Trên commit `161963a`, check bắt được 18/160 điểm bị lớp `div.npo.npo--vinyl` chặn.
- **Baseline:** 0. Đạt.

### FE-S02 — Overlay, drawer, sheet hay dialog khi đóng phải unmount hoặc `inert`
- **Vì sao:** Đây là nguyên nhân gốc của FE-S01. `opacity:0` chỉ làm phần tử vô hình chứ không làm nó vô hại. Khi đóng phải unmount, hoặc gắn `inert` kèm `visibility:hidden` (hoặc `pointer-events:none` trên gốc và mọi con có `pointer-events:auto`). Luật cũ "animate only transform and opacity" (nhiều skill) và "sheet stays in the DOM with opacity 0" (wiki MobileUI) không đòi điều này.
- **Đo / ngưỡng:** FE-S01 = 0 ở trạng thái đóng của từng overlay.
- **Kiểm:** [máy] npo (mở rồi đóng). [cần viết] Thêm vào fe-check luồng mở/đóng cho queue panel, RadialNav, FavoritePill dropdown và dialog xác nhận. [cần viết] Lint CSS: mọi selector trạng thái ẩn có `opacity: 0` phải có kèm `visibility: hidden` hoặc `pointer-events: none`.

### FE-S03 — Esc đóng overlay và trả focus về nút đã mở nó
- **Vì sao:** Trên Mac, gia đình dùng bàn phím. Nếu focus kẹt trong overlay đã đóng, Tab sẽ đi vào những phần tử không nhìn thấy.
- **Đo / ngưỡng:** Sau Esc, overlay không còn hiển thị và `document.activeElement` là nút đã mở nó.
- **Kiểm:** [cần viết] Thêm bước này vào `npoFlow` của fe-check.

### FE-S04 — Menu đang mở phải che hết những gì phía sau
- **Vì sao:** Menu ⋯ của dòng nhạc từng trong suốt vì nền dùng một biến CSS không tồn tại, nên chữ của menu và chữ của danh sách chồng lên nhau, không đọc được.
- **Đo / ngưỡng:** Tô phần phía sau menu thành một màu chói: ≤ 1% điểm ảnh của menu được thay đổi, ở cả ba theme (fail).
- **Kiểm:** [máy] `fe-ui-check.mjs`.
- **Baseline:** 51–91% menu bị nhìn xuyên.

### FE-S05 — Mọi `var(--x)` không có giá trị dự phòng phải được khai báo
- **Vì sao:** Trình duyệt bỏ cả dòng CSS khi biến không tồn tại và không báo lỗi. Đây là nguyên nhân gốc của lỗi menu trong suốt.
- **Đo / ngưỡng:** 0 biến không khai báo (fail).
- **Kiểm:** [máy] `fe-static.mjs`, chạy trong `Dockerfile.frontend`.
- **Baseline:** 3 biến, 7 chỗ dùng. Đã sửa.

### FE-S06 — Không có vạch màu dính một cạnh
- **Vì sao:** Vạch màu ở mép trái của một ô bo góc là dấu hiệu của giao diện làm theo khuôn: góc bo bẻ cong vạch, và chỗ đang chọn nói bằng 3 px thay vì bằng cả ô. Chủ nhà bắt được ở lịch sử trò chuyện ngày 24/12/2026. Trang HTML do pipeline sinh đã có luật này, app thì chưa.
- **Đo / ngưỡng:** 0 vạch từ 2 px trở lên ở một cạnh (viền, bóng trong, thanh hẹp) trên mọi ô ở mép trái hoặc phải, và trên thứ đang chọn ở cả bốn mép (fail). Đang chọn thì tô cả ô hoặc viền đều bốn cạnh; tốt hay hỏng thì nói bằng biểu tượng và chữ. Ngoại lệ ghi sẵn trong `fe-static.mjs`: gáy sách vẽ, và gạch chân của tab vuông kiểu Windows.
- **Kiểm:** [máy] `fe-static.mjs`, chạy trong `Dockerfile.frontend`.
- **Baseline:** 9 chỗ ở 4 trang. Đã sửa.

### FE-S07 — Quầng sáng quanh nút không bị khung chứa cắt vuông
- **Vì sao:** Hàng nào cuộn được thì cũng cắt những gì tràn ra ngoài. Nút tròn "Chat" vì thế nằm giữa một ô vuông mờ.
- **Đo / ngưỡng:** Khung cuộn chừa đủ chỗ cho bóng sáng của nút bên trong, ở mọi giao diện, máy tính và điện thoại (fail).
- **Kiểm:** [máy] `fe-ui-check.mjs`.
- **Baseline:** hàng trang của mọi phòng và cột lịch sử trò chuyện. Đã sửa.

---

## 3. Dữ liệu và request (D)

### FE-D01 — Không gọi trùng cùng một GET khi mở trang
- **Vì sao:** Mỗi lần gọi trùng là tốn băng thông và tải backend, và đó là dấu hiệu sớm của lỗi "fetch theo từng dòng" (bug 1). Dữ liệu dùng chung (playlists, stats, lyrics…) phải đi qua một query react-query có `queryKey` chung, không được gọi `fetch` trong component dòng.
- **Đo / ngưỡng:** `duplicateApiGets` (số lần gọi lặp cùng URL) = 0 (fail).
- **Kiểm:** [máy] FE-D01. Trên `161963a`, check bắt được 2.938 lần gọi trùng.
- **Baseline:** trang playlists gọi `/api/v1/playlists` 2–9 lần, số lần thay đổi giữa các lần đo vì đây là race. npo gọi `/api/v1/lyrics/:id` 2 lần. trending gọi 5 URL `history` mỗi URL 2 lần (có lần đo không thấy).

### FE-D02 — Không có request (không phải ảnh) nào lỗi khi mở trang · FE-D05 — ảnh lỗi (warn)
- **Vì sao:** Request API lỗi nghĩa là có phần UI đang trống hoặc sai. Ảnh lỗi thì đã có ảnh đĩa than dự phòng (main.tsx), nên chỉ cảnh báo.
- **Đo / ngưỡng:** `failedRequests` = 0 (fail). `failedImages` = 0 (warn).
- **Kiểm:** [máy] FE-D02, FE-D05.
- **Baseline:** API không lỗi. Lỗi `ERR_NETWORK_CHANGED` do mạng của máy đo bị loại khỏi số đếm. Ảnh: tracks 4, albums 3, playlists 2 (404 `/media/track-covers`).

### FE-D03 — Không có lỗi JS chưa bắt
- **Vì sao:** Lỗi JS chưa bắt có thể làm trắng một phần hoặc cả app.
- **Đo / ngưỡng:** `pageErrors` = 0 (fail).
- **Kiểm:** [máy] FE-D03.
- **Baseline:** 0. Đạt.

### FE-D04 — Mở trang không được gửi request ghi khi người dùng chưa làm gì
- **Vì sao:** Khi app khôi phục một bài đang tạm dừng từ localStorage, nó gửi `POST /api/v1/lastfm/now-playing` ngay lúc tải. Last.fm của chủ nhà sẽ báo "đang nghe" một bài không ai phát. Request ghi chỉ được gửi sau một hành động của người dùng.
- **Đo / ngưỡng:** `writesOnLoad` = 0 (fail). fe-check chặn mọi request không phải GET và đếm chúng.
- **Kiểm:** [máy] FE-D04.
- **Baseline:** npo = 1 (`POST /api/v1/lastfm/now-playing`).

### FE-D06 — Ghép hai danh sách từ server theo khoá, không theo vị trí
- **Vì sao:** Sự cố tuần này: bản dịch lyrics được ghép với dòng theo chỉ số mảng, nên lời dịch của bài khác hiện lên. Dữ liệu sai còn tệ hơn giao diện xấu.
- **Đo / ngưỡng:** Mọi phép ghép phải dùng khoá (id, hoặc nội dung dòng đã chuẩn hoá), và có một file `*.check.ts` chứa ít nhất một ca lệch độ dài và một ca lệch thứ tự.
- **Kiểm:** [máy, một phần] `frontend/src/components/lyricLine.check.ts` đã có. [cần viết] Script chạy mọi `*.check.ts` (vd. `npx tsx`) trong cổng FE-R02.

### FE-D07 — Component con của một danh sách không tự fetch và không gắn listener toàn cục
- **Vì sao:** Đây là nguyên nhân gốc của bug 1 (mỗi FavoritePill gọi một request và gắn một listener lên `document`). Wiki `FavoritePlaylistPill` từng mô tả pill "on every track row" mà không nói gì về chi phí đó.
- **Đo / ngưỡng:** Bên trong `.map()` của các trang danh sách, component không được gọi `useQuery`, `fetch(` hay `document.addEventListener`. Dữ liệu chung truyền xuống qua props hoặc lấy từ cache dùng chung.
- **Kiểm:** [máy, gián tiếp] FE-P04 và FE-D01. [cần viết] Script grep component được render trong `.map(` ở `pages/*Page.tsx`, rồi kiểm file của component đó. Đặt chung vào `frontend/scripts/fe-static.mjs`.

### FE-D08 — Bài không có bìa thì không hiện biểu tượng ảnh vỡ
- **Vì sao:** Nhiều bài trong thư viện thật không có bìa. Biểu tượng ảnh vỡ làm người nhà tưởng app hỏng.
- **Đo / ngưỡng:** 0 ảnh vỡ nhìn thấy được trên 4 trang nhạc (fail).
- **Kiểm:** [máy] `fe-ui-check.mjs`, dữ liệu giả có 1/3 số bài thiếu bìa.
- **Baseline:** 0. Lỗi này xuất hiện lúc sửa giao diện và được chặn trước khi deploy.

### FE-D09 — Dữ liệu của ngày cũ phải nói rõ là cũ và cho lấy lại
- **Vì sao:** 23/12/2026 máy chủ đọc GitHub đúng lúc mất mạng nên cả ngày không có danh sách. Trang vẫn hiện danh sách hôm qua như không có gì, và nút "Làm mới" chỉ nhìn lại sau 8 giây trong khi máy chủ cần một đến hai phút.
- **Đo / ngưỡng:** Danh sách mới nhất không phải của hôm nay thì có dòng báo và nút lấy; bấm một lần gửi đúng một lệnh, danh sách mới tự hiện (fail). Mở trang không tự gửi lệnh (FE-D04).
- **Kiểm:** [máy] `fe-ui-check.mjs`.
- **Baseline:** 0 lỗi. Đạt.

---

## 4. Truy cập (A)

### FE-D11 — Danh sách GitHub mới thì điểm tự hiện dần, và sáng nào cũng có danh sách của ngày
- **Vì sao:** 24/12/2026 chủ nhà bấm làm mới, danh sách về trước điểm một đến hai phút và trang đứng ở "chưa chấm" tới khi mở lại. Máy chủ lại đọc GitHub lúc 2 giờ sáng và ghi theo ngày UTC, nên tới 14 giờ trang vẫn mang ngày hôm trước.
- **Đo / ngưỡng:** Trang đang mở tự nhìn lại mỗi 10 giây tới khi đủ điểm, tối đa 30 lần, và nói rõ là đang chấm (fail). Bấm làm mới mà không có gì mới thì nói ra, không im lặng.
- **Kiểm:** [máy] `fe-ui-check.mjs`. Lịch: `trending-day.sh`, cài bằng `papers-schedule.sh` (7:10, 9:10, 12:10; có danh sách của ngày rồi thì không làm gì).

### FE-D10 — Mỗi sáng có số báo mới, mà không làm trống trang nào
- **Vì sao:** Chủ nhà mở báo sau 9 giờ và vẫn thấy số hôm qua (24/12/2026): lịch sáng chỉ tóm tắt bài nghiên cứu, không ai làm trang nhất. Số buổi sáng chỉ có điểm tin, nên Báo cáo và phiếu việc phải giữ bài gần nhất.
- **Đo / ngưỡng:** `news-digest.py` chạy 9 giờ và chạy bù 13 giờ. Số mới đứng đầu; phiếu việc và báo cáo lấy từ số gần nhất có chúng.
- **Báo cáo (26/12/2026):** Chủ nhà thấy mục Báo cáo đứng ở 23/12: chưa ai cho nó tự chạy. `reports-digest.py` chạy ngay sau điểm tin, mở bài gốc và tìm thêm nguồn khác; con số hay câu trích không có trong bài thì bỏ; dưới 2 bài thì hôm đó không có, trang giữ số gần nhất. Mọi mục của tờ báo phải có một việc trong `papers-schedule.sh` làm mới nó (fail).
- **Kiểm:** [máy] `fe-ui-check` FE-D10; `gate.sh` thử đặt một số mới vào thư mục buổi sáng và đọc lại; `reports-digest.py --self-test`; `fe-static` so các mục của tờ báo với lịch.

### FE-A01 — Chữ đạt tương phản WCAG AA (4,5:1, chữ lớn 3:1)
- **Vì sao:** Người nhà đọc trên điện thoại ngoài trời và trên laptop đặt độ sáng thấp. Chữ xám trên nền xám thì không đọc được. Vì đối tượng giờ là cả gia đình chứ không chỉ chủ nhà, PRODUCT.md ("not a compliance target") đã lỗi thời ở điểm này.
- **Đo / ngưỡng:** `contrastFailures` = 0 (fail). Tính trên chữ đang hiển thị trong viewport, có trộn alpha và opacity. Chữ nằm trên ảnh hoặc gradient được đếm riêng là `unverifiable`.
- **Kiểm:** [máy] FE-A01.
- **Baseline:** desktop có 4–11 lỗi mỗi trang, mobile 0–6. Năm lỗi lặp ở mọi trang desktop là nút chọn theme/ngôn ngữ ở sidebar (`.lang-opt` 3,0:1, `.lang-sep` 1,13:1) và `.player-hint` (3,72:1). Ngoài ra: books `.ebook-card-meta` 3,45:1, albums `.no-cover` 3,0:1. Overlay now-playing khi mở thêm 4–8 lỗi: chữ trắng trên màu bìa (2,64:1) và nhãn "Sân khấu" (2,89:1).

### FE-A02 — Nút và link phải có tên đọc được
- **Vì sao:** VoiceOver trên iPhone và Mac đọc tên nút. Nút chỉ có icon mà không có `aria-label` sẽ bị đọc thành "button".
- **Đo / ngưỡng:** `unnamedControls` = 0 (fail).
- **Kiểm:** [máy] FE-A02.
- **Baseline:** 0. Đạt.

### FE-A03 — Khi Tab tới, phần tử phải có dấu focus nhìn thấy được
- **Đo / ngưỡng:** `focusInvisible` = 0 trong 12 lần Tab đầu (desktop). So style lúc focus với lúc blur. Nếu không khác gì thì tính là lỗi.
- **Vì sao:** Dùng bàn phím trên Mac mà không thấy focus thì không biết Enter sẽ bấm vào đâu.
- **Kiểm:** [máy] FE-A03.
- **Baseline:** 0. Đạt.

### FE-A04 — Vùng chạm ≥ 24×24 px (fail) · FE-A05 — ≥ 44×44 px (warn)
- **Vì sao:** 24 px là mức tối thiểu của WCAG 2.2 (2.5.8). 44 pt là khuyến nghị của Apple cho iPhone. Nút nhỏ thì người nhà bấm trượt sang nút bên cạnh.
- **Đo / ngưỡng:** `tapTargetsUnder24` = 0 (fail). `tapTargetsUnder44` = 0 (warn). Đo ở viewport mobile, bỏ qua link nằm trong dòng chữ.
- **Kiểm:** [máy] FE-A04, FE-A05.
- **Baseline:** < 24 px: comics 6 (nút lọc cao 21 px), ai 3. < 44 px: tracks 29, các trang khác 1–6.

### FE-A06 — FE-A01 phải đạt ở cả mười chín giao diện (danh sách trong `src/theme.ts`)
- **Vì sao:** App có bốn giao diện; tới 23/12/2026 là dark, light, warm, nên baseline dưới đây dùng tên cũ. DESIGN.md đã ghi một lỗi thật: `#fff` viết cứng làm Spinner và CozyroomMark biến mất ở theme sáng. Màu phải lấy từ token (`var(--…)`), không viết cứng.
- **Đo / ngưỡng:** FE-A01 = 0 khi chạy với `--theme gothic` và `--theme victoria`.
- **Kiểm:** [máy] `fe-check --theme gothic|victoria|noir`. [cần viết] Lint ratchet: số màu literal trong CSS chỉ được giảm.
- **Baseline** (`frontend/audit/2026-12-20/theme-light/`, `theme-warm/`):
  - Theme sáng: 4–15 lỗi mỗi trang desktop. Có chữ gần như vô hình: tên ô trên trang chủ `.hub-tile-name` 1,0:1, tab đang chọn ở cổng Notes `.notes-gate-tab--active` 1,11:1, badge PDF 1,62:1.
  - Theme ấm: 3–13 lỗi mỗi trang desktop. Ô trang chủ (tên, mô tả, số đếm) 1,26:1, `.smart-badge` 1,34:1, badge playlist 1,12:1.
  - `index.css` có 236 màu hex viết cứng.

### FE-A07 — Một ô nhập chỉ vẽ một viền
- **Vì sao:** Ô tìm kiếm trên điện thoại vẽ hai viền lồng nhau, người dùng tưởng là lỗi.
- **Đo / ngưỡng:** ≤ 1 lớp vẽ viền (border, ring hoặc outline) quanh một ô, lúc thường và lúc focus, ở ba theme (fail).
- **Kiểm:** [máy] `fe-ui-check.mjs`.
- **Baseline:** 2 lớp trên điện thoại.

### FE-A08 — Mỗi màn hình điện thoại chỉ có một ô tìm kiếm
- **Vì sao:** Trang Tracks có ô lọc ở trên và ô tìm kiếm ở dưới, không rõ dùng ô nào.
- **Đo / ngưỡng:** ≤ 1 `input[type=search]` nhìn thấy khi chưa gõ gì (fail).
- **Kiểm:** [máy] `fe-ui-check.mjs`.
- **Baseline:** 2 ô ở Tracks.

### FE-A09 — Mỗi dòng nhạc có tối đa một nút phụ, ít nhất 44 px
- **Vì sao:** Ngôi sao và mũi tên 24 px nằm sát nhau trên từng dòng: khó hiểu và dễ bấm nhầm bằng ngón tay.
- **Đo / ngưỡng:** ≤ 1 nút trong một dòng, rộng và cao ≥ 44 px trên điện thoại (fail). Chưa kiểm trang chi tiết playlist (còn nút tải offline).
- **Kiểm:** [máy] `fe-ui-check.mjs` trên Tracks, Album, Search.
- **Baseline:** 2 nút 24×24.

### FE-A10 — Trên điện thoại, bài đầu tiên nằm trong 1/4 trên của màn hình
- **Vì sao:** Mở Tracks là để chọn bài. Hàng nút dày ở trên đẩy danh sách xuống và không ai hiểu chúng.
- **Đo / ngưỡng:** Mép trên của dòng đầu ≤ 25% chiều cao màn hình (fail).
- **Kiểm:** [máy] `fe-ui-check.mjs`.
- **Baseline:** 234 px, ngưỡng 213 px.

### FE-A11 — Chữ trên thanh phát mini đọc được khi phần đã phát chạy qua
- **Vì sao:** FE-A01 chỉ so màu khai báo, không thấy lớp chuyển động nằm dưới chữ. Tên nghệ sĩ gần như biến mất khi bài chạy quá nửa.
- **Đo / ngưỡng:** Tương phản đo từ điểm ảnh thật ≥ 4,5:1 ở mức phát 60%, ba theme (fail).
- **Kiểm:** [máy] `fe-ui-check.mjs`.
- **Baseline:** 1,01:1 ở theme tối.

### FE-A12 — Cửa sổ rộng được dùng hết, không khóa nội dung vào một cột hẹp
- **Vì sao:** Trên màn hình lớn, nội dung bị khóa ở 1.240–1.560 px và dồn sang trái, bỏ trống gần nửa màn hình.
- **Luật:** Trang dùng `--gutter` cho lề, không đặt `max-width` cho cả trang. Rộng hơn thì thêm cột hoặc ô lớn hơn, không kéo dài dòng. Ngoại lệ: chat AI, form đăng nhập, trang xem phim, trang đọc sách.
- **Đo / ngưỡng:** Ở 1.920 và 2.560 px, nội dung rộng ≥ vùng chính trừ 100 px, không cuộn ngang (fail).
- **Kiểm:** [máy] `fe-ui-check.mjs`.
- **Baseline:** 1.240 trên 2.304 px ở Khám phá.

### FE-A13 — Thứ hiếm khi đổi thì gập lại
- **Vì sao:** Nút đổi giao diện và ngôn ngữ từng chiếm hai hàng cố định ở thanh bên, dù gần như chỉ chọn một lần.
- **Đo / ngưỡng:** Lúc mở app, Trang chủ không hiện hai nút này; bấm "Tùy chỉnh" thì hiện cả hai và dùng được. Chỗ này chỉ bày tối đa 6 giao diện, luôn có cái đang dùng; còn lại nằm sau nút "Xem cả … giao diện" (fail).
- **Kiểm:** [máy] `fe-ui-check.mjs`.

### FE-A14 — Trang chủ là nơi chọn chức năng, không có menu dùng chung
- **Vì sao:** Thanh bên chiếm 256 px ở mọi trang và lặp lại Trang chủ. Bỏ nó đi thì Trang chủ là lối duy nhất sang phòng khác, nên một trang bị quên ở đó là mất hẳn với cả nhà.
- **Đo / ngưỡng:** Mọi trang trong `routes.ts` vào được từ Trang chủ rồi menu của phòng; menu của một phòng không dẫn sang phòng khác; nút Trang chủ ≥ 44 px nằm góc trên bên trái (máy tính) hoặc góc dưới bên trái (điện thoại: trong thanh của phòng nhạc, ở phòng khác là dòng đầu của bong bóng, FE-A37); bốn khung với đủ các cửa vừa một màn hình ở 1.366×768 và iPhone khi đang có bài (fail).
- **Kiểm:** [máy] `fe-ui-check.mjs`.
- **Baseline:** 0 lỗi. Đạt.

### FE-A15 — Mỗi cửa ở Trang chủ là một bức hình
- **Vì sao:** Bản đầu có ô đầy hình, có ô chỉ là mảng màu với hai chữ, đứng cạnh nhau trông như chưa làm xong. Hình cũng giúp nhận ra phòng nhanh hơn đọc chữ.
- **Đo / ngưỡng:** Hình tải được chiếm ≥ 25% diện tích cửa, đủ mọi cửa của cả bốn góc, ở điện thoại, laptop và 1.920 px (fail). Dữ liệu thật trước (bìa đĩa, bìa sách, cảnh phim, ảnh trang nhất). Không có thì dùng hình tự vẽ (`scripts/hub-art.py`). Bìa sách bị đánh dấu nhạy cảm hoặc không rõ tác giả thì không đưa ra Trang chủ.
- **Kiểm:** [máy] `fe-ui-check.mjs`.
- **Baseline:** 0 lỗi. Đạt.

### FE-A16 — Nhật Báo luôn mở ra một số báo có ảnh, và người đọc tắt được chuyển động
- **Vì sao:** Ô ngoài ghi "Nhật Báo" mà bên trong chỉ có bảng GitHub thì cả nhà tưởng hỏng. Ảnh cử động là chủ nhà muốn (kiểu báo phù thủy), nhưng ai chóng mặt hay sợ tốn pin phải dừng được.
- **Đo / ngưỡng:** `/explore/news` mở số mới nhất, tin đầu có ảnh và ảnh cử động; một nút dừng hết; máy đặt "giảm chuyển động" thì đứng yên; chữ ≥ 4.5:1 ở ba giao diện; ảnh ngoài màn hình hoặc tab ẩn thì không vẽ (ngoại lệ có chủ ý của FE-P10). Mỗi số trong `public/bao` đủ file, đúng thứ tự ngày, tin nào cũng có link nguồn, ảnh ≤ 80 KB (fail).
- **Kiểm:** [máy] `fe-ui-check.mjs`; `fe-static.mjs` chặn từ lúc đóng gói.
- **Baseline:** 0 lỗi. Đạt.

### FE-A17 — Mỗi giao diện là một thế giới riêng, không chỉ đổi màu
- **Vì sao:** Ba giao diện cũ (Tối, Sáng, Ấm) chỉ khác màu nên chủ nhà thấy nhạt nhòa. Mỗi giao diện (trừ Neomorphism, Noir, Minimalism, Navy Line, Chill, Liquid Glass, ba màn hình máy tính và nhóm phong cách trong `movements.css`) phải nhận ra ngay từ một ảnh chụp.
- **Đo / ngưỡng:** Kiểu chữ tên phòng, hình khung và cảnh nền khác nhau từng đôi một; lựa chọn đã lưu từ trước tự chuyển (dark thành Noir, light và warm thành Victoria) (fail). Hoa văn tự vẽ bằng `scripts/worlds-art.py`, riêng Gouache vẽ cọ bằng `scripts/room-art`; kiểu chữ nằm trong `src/fonts`, không gọi ra ngoài. Microsoft, macOS, GNOME là ba màn hình máy tính: hình nền riêng, không khung chạm, không dùng logo hay hình nền của hãng. Liquid Glass cũng có hình nền riêng và không khung chạm: tấm kính trong có viền sáng; chỉ Trang chủ làm mờ thật, vì nền ở đó đứng yên; các mặt khác đủ đặc để đọc. Nhóm phong cách (Skeuomorphism, Glassmorphism, Web Brutalism, Neobrutalism, Y2K, Frutiger Aero, Flat Design, Claymorphism, Vernacular Web, Aqua, Windows Aero, YouTube, Atlas) không khung chạm: nhận ra nhau bằng chất liệu của cánh cửa, không hai giao diện nào chung một chất liệu; không dùng logo hay hình của hãng. Chill có cảnh nền riêng, không khung chạm. Minimalism không khung, không thẻ, không bóng, không cảnh nền: ảnh, tên, khoảng trống và một chấm đỏ. Neomorphism không khung, không cảnh nền: cửa nổi bằng một bóng sáng và một bóng tối, thứ đang chọn thì lún xuống và mang màu nhấn (không bao giờ chỉ dựa vào bóng). Bộ sưu tập (tên bắt đầu bằng `g-`) không khung chạm: mỗi cái có một cảnh nền riêng và một kiểu cửa hợp với cảnh, xem FE-A24, FE-A25. Noir là bản Tối ban đầu, chủ nhà muốn giữ: không khung chạm, không cảnh nền, màu nhấn theo bìa đang phát.
- **Kiểm:** [máy] `fe-ui-check.mjs`.
- **Baseline:** 0 lỗi. Đạt.

### FE-A18 — Cột chữ A–Z không che thứ gì
- **Vì sao:** Trên laptop, cột chữ từng nằm đè lên nút trộn bài và số album, nên không bấm được nút.
- **Đo / ngưỡng:** Ở Bài hát, Album, Nghệ sĩ, cột chữ không chồng lên tên trang, số đếm, nút hay ô lọc, trên laptop, cửa sổ thấp và điện thoại (fail).
- **Kiểm:** [máy] `fe-ui-check.mjs`.
- **Baseline:** 0 lỗi. Đạt.

### FE-A19 — Tên phòng là chữ trơn, lật thành Trang chủ
- **Vì sao:** Hai thứ đứng cạnh nhau tốn chỗ và rối. Chủ nhà muốn bình thường thấy tên phòng, rê chuột vào thì lật thành nút Trang chủ.
- **Đo / ngưỡng:** Ở cả tám phòng trên máy tính: để yên thì hiện tên phòng, rê chuột hoặc chọn bằng bàn phím thì hiện Trang chủ, bề ngang không đổi, bấm là về (fail). Chỉ có chữ, không thẻ, không viền (chủ nhà chốt 23/12/2026); chân chữ lệch chân chữ các mục bên cạnh tối đa 1 px. Máy cảm ứng không rê được nên có thêm hình ngôi nhà cạnh tên. Trang đã mang đúng tên phòng làm tiêu đề (Phim, Sách, Truyện tranh, Ghi chú, Trợ lý AI) thì thanh trên ghi thẳng Trang chủ, để một tên không đứng hai lần (chủ nhà chốt 24/12/2026).
- **Kiểm:** [máy] `fe-ui-check.mjs`.
- **Baseline:** 0 lỗi. Đạt.

### FE-A20 — Hộp thoại luôn nằm giữa cửa sổ
- **Vì sao:** Hộp hỏi mật khẩu của phòng Sách từng nằm sát đáy màn hình rộng 2498 px, xa chỗ đang nhìn. Hai trang tự ghi đè vị trí riêng nên sửa một chỗ vẫn sót.
- **Đo / ngưỡng:** Từ 900 px trở lên, tâm hộp thoại lệch tâm cửa sổ tối đa 2 px và không bị cắt, trên màn rộng, laptop và màn dựng dọc (fail). Chỉ `ui/Sheet.css` được đặt vị trí. Ba ngoại lệ có chủ ý: menu bám vào nút của nó, bảng chỉnh chữ khi đọc sách (nằm dưới để còn thấy trang sách đổi theo), và bảng thẻ của một góc phòng (`side`: nằm bên phải, trên màn dựng dọc nằm dưới, để còn thấy góc vừa bấm).
- **Kiểm:** [máy] `fe-static.mjs` chặn từ lúc đóng gói; `fe-ui-check.mjs` đo thật.
- **Baseline:** 0 lỗi. Đạt.

### FE-A21 — Màn hình dựng dọc có bố cục riêng
- **Vì sao:** Trên màn 1080x1830, các cửa ở Trang chủ bị kéo thành dải cao và hẹp, lời bài hát chỉ còn một cột nhỏ. 24/12/2026, chủ nhà: "ở màn dọc trông cái này hơi khó chịu": cảnh nền chừa 31% màn hình trống nên hình bị ép dẹt, tên khung mỗi nơi một cỡ, chỗ dính chỗ hở.
- **Đo / ngưỡng:** Trang chủ ở 1080x1830, 1200x1920, 1440x2560: bức tranh căn phòng rộng ít nhất 62% bề ngang và nằm gọn trong một màn hình; bấm một góc thì thẻ mở ở dưới, góc đó vẫn còn thấy phía trên; không hình nào thấp hơn 0,24 lần bề ngang của nó, tên thẻ không bị cắt, không đè lên hình, dưới chữ không hở quá 28 px; đo ở mọi giao diện, cả bộ sưu tập; màn hình đang phát chừa ít nhất 480 px cho lời (fail). Trong CSS: `(min-width: 900px) and (max-aspect-ratio: 1/1)`.
- **Kiểm:** [máy] `fe-ui-check.mjs`.
- **Baseline:** 0 lỗi. Đạt.

### FE-A22 — Hai tab arXiv và Top 10 tự có bài, không bao giờ trắng trang
- **Vì sao:** Bài lấy từ ngoài (arXiv, DAIR.AI) nên có lúc nguồn hỏng, trả danh sách rỗng, hoặc chứa ký hiệu lạ. Chủ nhà muốn bài thiên về công nghệ, không phải toán hay vật lý.
- **Đo / ngưỡng:** arXiv: bài mới nhất ở trên, chỉ nhóm công nghệ, không bài nào hiện hai lần, có link mã nguồn khi bài có. Top 10: đủ 10 bài, mở được ý chính và tuần trước; đầu năm chưa có tệp mới thì dùng năm cũ. Chữ từ nguồn chỉ hiện dạng chữ. Nguồn hỏng thì có lời giải thích và nút thử lại (fail). Danh sách chủ đề ở `feeds.ts` và `nginx.conf` phải trùng nhau. `/feeds/` chỉ nhận địa chỉ đã khai, còn lại 404.
- **Kiểm:** [máy] `feeds.check.ts`, `fe-static.mjs`, `fe-ui-check.mjs`; `gate.sh` mở thử `nginx.conf` thật.
- **Baseline:** 0 lỗi. Đạt.

### FE-A23 — Bài nghiên cứu có phần agent tóm tắt bằng tiếng Việt
- **Vì sao:** Chủ nhà muốn đọc bài đã được agent tổng hợp, không phải tự đọc tóm tắt gốc tiếng Anh.
- **Đo / ngưỡng:** Bài agent đã đọc mở đầu bằng "có gì mới", "Dùng vào việc gì" và tên agent; bản gốc cách một lần bấm; chữ của agent chỉ hiện dạng chữ. Bài chưa đọc giữ tóm tắt gốc (fail). Con số không có trong bản gốc thì `papers-digest.py` bỏ cả mục.
- **Kiểm:** [máy] `fe-ui-check` FE-A23.
- **Baseline:** 0 lỗi. Đạt.

### FE-A24 — Phòng trưng bày giao diện: lướt theo kệ, tìm là thấy
- **Vì sao:** Hơn một trăm giao diện mà xếp một danh sách thì không ai chọn nổi. Chủ nhà muốn lướt theo chủ đề cho sướng, và gõ là ra.
- **Đo / ngưỡng:** Mỗi giao diện đứng đúng một lần trên một kệ, có ảnh chụp thật của nó; nút tên kệ đưa tới đúng kệ; gõ không dấu vẫn ra ("phu si" ra Fuji), gõ sai thì có lời gợi ý; bấm là đổi ngay, tải lại trang vẫn còn; tải hỏng thì giữ giao diện cũ và nói rõ (fail). CSS của bộ sưu tập chỉ tải khi được chọn, không nằm trong gói chính.
- **Thêm giao diện:** một dòng trong `scripts/gallery/specs.mjs`, chạy `scenes.py`, `build.mjs`, `looks-list.mjs`, `vite build`, `thumbs.mjs`; căn phòng: một dòng trong `scripts/room-art/rooms.mjs`, chạy `rooms.sh <key>`, `acts.sh <key>`, `moods.sh <key>`. Bìa trong ảnh chụp là hình tự vẽ, không dùng bìa đĩa của nhà. Cảnh nền lấy từ Fragma UI (MIT): `LICENSE-fragma-ui.txt` phải nằm cạnh ảnh. Hai giao diện mang chung một ảnh xem trước (fail). File của giao diện vẽ lại thì địa chỉ phải đổi theo (`?v=` là dấu của nội dung, `vite.config.ts`), vì máy của khách và mạng ở giữa giữ file cũ một ngày: trong `src` chỉ gọi qua `lookShot`, `roomPic`, `roomActs`, `roomView`, `roomFace` (fail).
- **Kiểm:** [máy] `fe-static.mjs` (đủ tệp), `fe-ui-check.mjs`, `gate.sh` (địa chỉ `/looks/`).
- **Baseline:** 0 lỗi. Đạt.

### FE-A25 — Giao diện nào trong bộ sưu tập cũng dùng được thật
- **Vì sao:** Giao diện sinh từ công thức nên một công thức sai làm hỏng cả chục cái cùng lúc, mà không ai mở hết tám mươi cái để xem.
- **Đo / ngưỡng:** Với từng cái: cảnh nền tải được, tên phòng không bị cắt hay xuống dòng, đủ bốn bảng tên trong một màn hình, thẻ của cả bốn góc mở ra nguyên vẹn, ở 375x812, 1366x768 và 1080x1830; chữ đạt tương phản trên mọi nền kể cả màu lấy từ bìa đĩa (fail).
- **Kiểm:** [máy] `fe-ui-check.mjs`, `coverColor.check.ts`.
- **Baseline:** 0 lỗi. Đạt.

---

### FE-A26 — Trang chủ là bức tranh một căn phòng, bấm một góc mới bày thẻ
- **Vì sao:** Chủ nhà, 24/12/2026: "cứ bung hết ra như này mai mốt thêm chức năng làm gì"; 25/12/2026: "biến nook thành từng công trình thật, ấn vào mới show bộ thẻ để xem nội dung có gì", rồi chốt "dựng góc phòng". Bốn góc cố định: Nook (nghe, xem, đọc), Window (tin bên ngoài), Desk (viết, hỏi), Cabinet (máy móc). Chức năng mới là một thẻ nữa trong góc hợp với nó (`PLACES` ở `src/shell/rooms.ts`), trang chủ không đổi. Mỗi thẻ mang viền của giao diện, bảng bọc ngoài chỉ có tên góc ("phần nook bọc ngoài cùng đừng làm mấy khung bên trong"). Hàng "Vừa mở" để chỗ hay vào vẫn chỉ cách một lần bấm.
- **Đo / ngưỡng:** Bốn bảng tên nằm đúng góc của mình, không bị cắt, không đè nhau, bấm được, vùng bấm ≥ 44 px, chữ ≥ 4,5:1; cả trang trong một màn hình kể cả khi đang phát nhạc. Bấm một góc: tranh phóng lại gần, thẻ hiện ra, góc đó còn thấy bên cạnh. Quay lại và Esc đóng góc; đi vào một phòng rồi quay lại thì góc vẫn mở. Chất chín thẻ vào một góc: trang chủ không dài thêm, bảng cuộn tới được thẻ cuối, thẻ không nhỏ hơn 100x88 px (fail). Vị trí bảng tên và vùng bấm: `SPOTS` ở `src/pages/hub/room.ts`, tính theo tranh.
- **Kiểm:** [máy] `fe-ui-check.mjs`, mọi giao diện; phần chín thẻ: 6 giao diện x 5 cỡ màn hình.
- **Baseline:** 0 lỗi. Đạt.

### FE-A27 — Giao diện và tiếng nền trong ngày theo Nhật Báo
- **Vì sao:** Chủ nhà, 25/12/2026: "chúng ta có theme nên dựa trên bài báo chọn theme trong ngày luôn", rồi nói rõ: "chủ đề đáng chú ý của ngày ấy, cũng như chọn background noise mặc định mở cho phù hợp luôn". Mỗi sáng tờ báo ra xong, `scripts/day-look.py` nhờ agent nói chủ đề đáng chú ý nhất của ngày (chuyện lớn nhất hoặc ngày lễ lớn), chọn giao diện và tiếng nền hợp với nó, kèm một câu nói vì sao, ghi vào số báo. Ba mươi ngày không lặp lại; không agent nào viết được thì chọn theo từ gợi tả.
- **Đo / ngưỡng:** Người chưa từng chọn giao diện thì tự được mặc bộ trong ngày; ai đã chọn thì giữ nguyên cho tới khi bấm "Theo Nhật Báo". Nút đó nằm chung một dòng với nút "Tất cả" kèm số giao diện trong Tùy chỉnh, không kèm ảnh hay lời kể ("nút 1 dòng thôi, bỏ phần nội dung đi, less is more") (fail). Bấm lần nữa thì về đúng giao diện cũ; tự tay chọn bộ khác thì thôi theo báo. Biểu mẫu đang mở giữ áo của nó. Tiếng nền bật từ lần chạm đầu tiên (trình duyệt không cho kêu sớm hơn), nhường khi có bài hát hay phim, và tắt bằng một nút 44 px ngay trên Trang chủ; đã tắt tay hoặc chọn tiếng khác thì không tự bật nữa. Giao diện mà bản app này chưa biết thì bỏ qua (fail). `public/looks/index.json` phải khớp danh sách giao diện: thêm giao diện thì chạy `scripts/looks-list.mjs` (fail).
- **Kiểm:** [máy] `fe-ui-check.mjs`, `fe-static.mjs`.
- **Baseline:** 0 lỗi. Đạt.

### FE-A28 — Mở app không tự phát nhạc
- **Vì sao:** Chủ nhà, 25/12/2026: "không mở nhạc ngay". Trước đó app phát tiếp bài cũ ngay khi mở, và một "mẹo" trong `PlayerContext.tsx` biến lần chạm đầu tiên vào chỗ trống thành nút phát.
- **Đo / ngưỡng:** Mở app, chạm chỗ trống, bấm một phím: không bài nào kêu; bài cũ vẫn chờ ở đúng chỗ đang nghe dở. Chỉ trang tự tải lại giữa lúc đang nghe (có bản mới) mới phát tiếp (fail).
- **Kiểm:** [máy] `fe-ui-check.mjs`.
- **Baseline:** 0 lỗi. Đạt.

### FE-A29 — Chủ nhà tự thêm thẻ vào một góc
- **Vì sao:** Chủ nhà, 25/12/2026: "nó là 1 thẻ ấn vào là redirect về thôi … trong panel này thêm nút thêm mới, thì add được tên + link + ảnh hoặc tự lấy favicon làm ảnh đại diện". Thẻ nằm ở dịch vụ biểu mẫu (`forms/links.go`), không nằm trong code, nên máy nào trong nhà cũng thấy và repo công khai không lộ đường dẫn. Khách mở trang cũng thấy thẻ, vì vậy chỉ nhận địa chỉ web không kèm tên hay mật khẩu.
- **Đo / ngưỡng:** Chưa có mật khẩu chủ nhà thì hỏi mật khẩu trước, không hiện khung nhập. Gõ `vidu.com` cũng nhận; `javascript:` hay chữ thường thì báo ngay, không gửi đi. Tên và ảnh lấy từ chính trang đó, tên đã gõ thì giữ; trang không cho ảnh thì thẻ mang chữ cái đầu và nói rõ. Sửa tên không gửi lại ảnh. Esc chỉ đóng khung trên cùng. Dịch vụ tắt thì các thẻ của app vẫn còn. Đang phát nhạc thì thẻ mở sang tab mới để bài không dừng (fail). Giao diện nào nhuộm màu tranh vẽ trên thẻ thì nhuộm cả ảnh của thẻ tự thêm; thẻ không ghi địa chỉ web (fail). Ba kiểu thẻ (biểu tượng, ảnh, chữ cái) nguyên vẹn ở mọi giao diện, tên dài kết thúc bằng dấu ba chấm (fail).
- **An toàn:** Dịch vụ chỉ đi lấy ảnh ở địa chỉ công khai, kiểm lại lúc nối máy nên chuyển hướng vào trong nhà cũng bị chặn; chỉ chủ nhà sai được nó đi lấy. Ảnh được vẽ lại thành PNG hoặc JPEG nhỏ trước khi lưu, không lưu SVG.
- **Kiểm:** [máy] `fe-ui-check.mjs`, `forms/links_test.go`.
- **Baseline:** 0 lỗi. Đạt.

### FE-A30 — Căn nhà ở Trang chủ theo giao diện đang mặc
- **Vì sao:** Chủ nhà, 25/12/2026: "sao có mỗi theme gouache là nhà nhìn theo theme luôn thế, mấy cái khác thì chả thấy khác gì". Trước đó chỉ có bốn bức (ngày, đêm, sa mạc, Gouache) chia cho 120 giao diện.
- **Đo / ngưỡng:** Giao diện nào cũng có một bức riêng ở `public/looks/room/<key>.webp`, không hai bức nào giống nhau; đổi giao diện là đổi nhà ngay. Đồ đạc và đường viền đứng yên một chỗ ở mọi bức vì bảng tên góc nằm theo đó; khác nhau ở tường, sàn, vải, đèn, giờ trong ngày, cảnh ngoài cửa sổ và nét vẽ. Chỉ tải bức đang mặc, và sáu bức của danh sách ngắn khi mở "Tùy chỉnh" (fail). Thêm giao diện: một dòng trong `scripts/room-art/rooms.mjs`, chạy `scripts/room-art/rooms.sh <key>`.
- **Kiểm:** [máy] `fe-static.mjs`, `fe-ui-check.mjs`.
- **Baseline:** 0 lỗi. Đạt.

### FE-A31 — Đổi giao diện là đổi cả màn hình một lần
- **Vì sao:** Chủ nhà, 25/12/2026: "khi tui đổi theme nhà không chuyển style cùng lúc với bg". Nền đổi ngay, căn nhà đến sau 0,1 đến 0,6 giây. Lớp lỗi: một lần đổi trạng thái mà các phần trên màn hình tự đi lấy ảnh riêng, nên hiện lệch nhau.
- **Đo / ngưỡng:** Trên đường truyền chậm giả, ở khung hình đầu của giao diện mới thì căn nhà và mọi ảnh nền, khung đều đã có (fail). Thẻ vừa chọn được đánh dấu ngay trong lúc đợi (fail). Đợi tối đa 4 giây. Chỉ `put()` trong `src/theme.ts` được đặt `data-theme` (fail); ảnh thay theo giao diện lấy qua một hàm ở đó (như `houseOf`) và nằm trong `ready()`, không ghép đường dẫn `/looks/…` ở nơi khác (fail).
- **Kiểm:** [máy] `fe-static.mjs`, `fe-ui-check.mjs`.
- **Baseline:** 0 lỗi. Đạt.

### FE-A32 — Một giao diện cho mọi app trong nhà
- **Vì sao:** Chủ nhà, 25/12/2026: "stream theme xuyên suốt từ cozyroom qua các app khác như agentdock … chuyển qua lại cũng chuyển theme theo nhật báo hàng ngày". cozyroom là cửa chính, sang app khác mà khác màu thì như đi lạc sang web khác.
- **Đo / ngưỡng:** Cookie `home_look` trên tên miền chung nói đang mặc gì: `<khoá>` là chọn tay, `<khoá>.<ngày của số báo>` là theo báo. Giao diện app khác vừa đổi phải có từ lần vẽ đầu và khi app hiện lại; chọn ở đây thì cookie đổi theo; số báo mới hơn không bị bản cũ ghi đè; khoá lạ thì giữ nguyên (fail). Thẻ dẫn tới app cùng tên miền mang thêm `?look=`, thẻ dẫn đi nơi khác thì không (fail). Chỉ `/bao/index.json` cho app khác đọc (fail). Chỉ `src/theme.ts` ghi cookie này.
- **Kiểm:** [máy] `fe-ui-check.mjs`, `gate.sh` (địa chỉ).
- **Baseline:** 0 lỗi. Đạt.

### FE-A33 — Rê chuột vào một góc: đồ vật sáng viền, thẻ trải ra bên cạnh
- **Vì sao:** Chủ nhà, 25/12/2026: "lúc hover lên không thấy selected border trên từng vật phẩm … hiện các thẻ ra motion kiểu nở hoa spiral hiện từng lá bài … hover on lá nào thì border selected lên vật thể tương ứng".
- **Đo / ngưỡng:** Mỗi chức năng có một món đồ trong phòng (fail): loa kèn là Nhạc, kính thiên văn là arXiv, robot là Trợ lý AI. Rê vào góc thì mỗi món có viền mảnh, xấp thẻ đặt xuống cạnh bảng tên rồi trải ra chỗ trống thành hàng, cột hoặc khối thẳng: đúng cỡ, không thẻ nào chạm thẻ nào, xong trong 0,7 giây (fail; kiểu xoắn ốc đầu tiên bị chủ nhà chê không đẹp vì thẻ bé, nghiêng và chồng nhau khi bay), không ra ngoài màn hình, không đè nút của trang, không che quá một phần tư món nào của góc đó (fail). Thẻ và món đồ của nó sáng cùng lúc, chỉ vào bên nào cũng vậy, cả khi góc đã mở (fail). Rê chậm từ góc sang thẻ thì thẻ không đóng (fail). Rê ngang một góc rồi dừng ở góc khác thì góc cuối cùng mở, kể cả khi máy bận (fail). Đổi góc thì thẻ của góc mới hiện ngay khi tay tới, không đợi chuột đứng yên; chỉ khi tay đang đi về phía các thẻ đang mở thì góc nằm trên đường đi mới phải chờ (fail). Ngón tay chạm thì mở khung thẻ như cũ (fail). Viền sáng khép kín quanh món đồ, cả trên màn hình 2560 px (fail; chủ nhà, 26/12/2026: "không bo hết khi hover"). Thẻ tự thêm lấy món còn dư trong góc.
- **Thêm một chức năng:** gắn `TAG` cho món đồ trong `scripts/room-art/room.cpp`, thêm khoá vào `things.mjs`, chạy `things.sh`. Dời đồ trong `room.cpp` thì cũng chạy lại.
- **Kiểm:** [máy] `fe-static.mjs`, `fe-ui-check.mjs` (mọi giao diện).
- **Baseline:** 0 lỗi. Đạt.

### FE-A34 — Nút phụ dưới các thẻ thì nhẹ hơn thẻ; bấm chuột không hiện viền bàn phím
- **Vì sao:** Chủ nhà, 25/12/2026: "sao 2 nút này kỳ thế". Hai nút to ngang thẻ, dán vào đáy thẻ, chìm trong bóng của thẻ. Một nút còn đeo viền đen: trình duyệt vẽ viền focus quanh nút vừa bấm chuột ngay khi có phím nào được nhấn, kể cả phím chụp màn hình.
- **Đo / ngưỡng:** "Thêm mới" và "Sửa thẻ" cách thẻ ≥ 14 px, cách nhau ≥ 24 px, hẹp hơn thẻ, cao ≥ 44 px (fail). Bấm bằng chuột rồi nhấn Shift: không có viền; nhấn Tab: có viền (fail). Tab, mũi tên, Home, End là phím đi lại (`main.tsx`, `data-mouse`).
- **Kiểm:** [máy] FE-A34.

### FE-A35 — Biểu tượng trên thẻ trình duyệt là căn phòng của giao diện đang mặc
- **Vì sao:** Chủ nhà, 26/12/2026: "đổi favicon của cozyroom theo phong theme luôn", rồi "không dùng logo lò lửa này nữa … bốc cái phòng làm favicon luôn khỏi vẽ lại".
- **Đo / ngưỡng:** Mỗi giao diện một ảnh `public/looks/icon/<tên>.webp`, 256 px, cắt từ ảnh phòng (`scripts/room-art/icons.py`, `rooms.sh` tự gọi), đổi cùng lúc với giao diện; căn phòng chạm hai mép, bốn góc trong suốt, không hai giao diện nào giống nhau (fail). Biểu tượng app đã cài lấy từ `icons.py --app`; máy chỉ lấy lúc cài nên không đổi theo giao diện.
- **Kiểm:** [máy] FE-A35.

### FE-A36 — Đang dùng gì thì đồ vật đó trong phòng hoạt động
- **Vì sao:** Chủ nhà, 26/12/2026: "đang dùng gì thì có tương tác của đồ vật đó"; "riêng phần phát nhạc … mượt mà nhẹ nhàng du dương"; "dùng chính sprite gốc và vẽ lại hoạt ảnh từ chính chúng"; rồi khi mới chỉ có tủ sách và cuốn truyện theo luật ấy: "nhiều cái khác vẫn như cũ đó là dùng asset khác lạc quẻ", và cuốn truyện đứng lại giữa hai khung khi chuột rời đi.
- **Đo / ngưỡng:** Cả 12 chức năng có động tác riêng, và **chính món đồ cử động**: máy vẽ phòng (`scripts/room-art/room.cpp`, `act("<tên>")`) dời món đồ rồi vẽ lại đúng mảnh phòng đó, cùng ánh sáng, màu và nét của giao diện đang mặc. Trang chỉ chiếu khung hình `public/looks/acts/<giao diện>/<tên>.webp`; không hình nào vẽ thêm lên phòng, không màu nào khai trong `Acts.css` (fail). Khung hình là số nguyên do `Acts.tsx` đếm: chuột rời đi lúc nào cũng thấy trọn một khung, rồi chạy ngược về (fail). Chỉ vào thì giữ khung cuối, viền sáng ôm theo dáng mới (`end` trong `things.gen.ts`); bấm hoặc từ phòng đó về Trang chủ thì chạy một lần (fail). Chỉ loa kèn chạy tiếp, và chỉ khi có bài đang phát, theo nấc `steps()` như FE-P10, 4 đến 30 nấc mỗi giây (fail); tạm dừng thì loa im (fail). Người chọn giảm chuyển động thấy ngay dáng cuối.
- **Thêm một chức năng:** thêm động tác vào `room.cpp`, một dòng vào `ACTS` (`acts.py`) và vào `FILMS` (`Acts.tsx`), rồi chạy `acts.sh` và `things.sh`; thiếu thì không biên dịch được. **Thêm một giao diện:** `rooms.sh`, `acts.sh`, `moods.sh` với tên của nó.
- **Kiểm:** [máy] FE-A36 (bấm thật và tệp nguồn).

### FE-A37 — Bong bóng: từ mọi phòng tới mọi thẻ trong hai lần bấm
- **Vì sao:** Chủ nhà, 26/12/2026: "cần bong bóng quick navigate giữa các thẻ nữa đấy, icon của nó thì chính là hình của phòng thôi"; rồi "để dạng png được không chứ tui không thích bọc nền … trên điện thoại thì giữ tròn … màn dọc trên điện thoại và máy tính là khác nhau".
- **Đo / ngưỡng:** Có ở mọi trang trừ Trang chủ và lúc đọc sách; mặt là căn phòng của giao diện đang mặc, đổi cùng giao diện (fail). Máy có chuột, kể cả màn hình dựng dọc: chỉ có căn phòng, không nền, không viền; điện thoại: nút tròn (fail). Phân biệt bằng chuột hay ngón tay, không bằng hình dạng màn hình. Bấm thì mở Trang chủ, 12 thẻ và các thẻ tự thêm; hình mỗi thẻ là món đồ của nó cắt từ căn phòng; thẻ đang ở được viền; tên không bị cắt trên máy 375 px ở mọi giao diện (fail). Kéo được, thả ra thì nằm ở mép gần hơn và nhớ chỗ; kéo về gần chỗ cũ thì vào đúng chỗ cũ (fail). Ở chỗ của nó không che nút nào của trang khi cuộn hết trang (fail). Trên điện thoại nó thay nút Trang chủ, cạnh trình phát nhỏ.
- **Kiểm:** [máy] FE-A37.

### FE-A38 — Thẻ trình duyệt nói tên bài đang phát
- **Vì sao:** Chủ nhà, 26/12/2026: "hiển thị tên bài đang phát ở đây thay vì chỉ là Cozyroom".
- **Đo / ngưỡng:** Có bài đang phát thì tiêu đề là "Tên bài · Nghệ sĩ" ở mọi trang; dừng thì về Cozyroom (fail). Chuyển bài không nháy qua chữ Cozyroom.
- **Kiểm:** [máy] FE-A38.

### FE-A39 — Âm thanh nền nhìn thấy được trong phòng
- **Vì sao:** Chủ nhà, 26/12/2026: "night, ocean, rain, stream thì hiệu ứng ngoài cửa sổ, fireplace thì hiện hình củi đốt trong màn hình chiếu, noise thì tui liên tưởng tới rè ti vi trắng nhưng có 3 loại".
- **Đo / ngưỡng:** Âm thanh nào đang nghe thì cảnh của nó hiện, tắt thì mất ngay (fail). Đêm, biển, mưa, suối là vật thật dựng ngoài cửa sổ, lửa và ba loại rì rào là phim trên màn chiếu, đều do máy vẽ phòng vẽ cùng căn phòng (`room.cpp`, `moods()` và `filmed()`), theo màu và nét của giao diện đang mặc; không hình nào vẽ thêm lên phòng (fail; bản đầu là hình phẳng dán vào, chủ nhà: "dùng asset khác lạc quẻ"). Tám cảnh khác nhau (fail). Hạt nhiễu trông như tiếng của nó: đều là hạt vừa, thanh là hạt mịn, sáng, trầm là mảng lớn, tối, chậm. Khung cuối nối vào khung đầu; mọi chuyển động theo nấc `steps()` như FE-P10 (fail). Khi có thời tiết ngoài cửa sổ, kính thiên văn đứng yên. Khung chọn âm thanh trên máy tính nằm cạnh nút của nó, không che cửa sổ hay màn chiếu, không làm tối phòng (fail).
- **Thêm một âm thanh:** thêm cảnh vào `room.cpp`, một dòng vào `WINDOW` hoặc `SCREEN` (`moods.py`), rồi chạy `moods.sh`; chưa có thì phòng đứng yên như cũ.
- **Kiểm:** [máy] FE-A39.
### FE-A40 — Navy Line: chữ mảnh, góc vuông, một nét teal theo chuột
- **Vì sao:** Chủ nhà, 26/12/2026, chọn một giao diện thanh lịch, nét mảnh, khác hẳn kiểu chữ đậm. Nó chỉ có vài thứ làm nên dáng, thêm một nét đậm hay một góc tròn là hết còn là nó.
- **Đo / ngưỡng:** Chữ không nặng quá 500; tên trang và tên góc in hoa nét 400 bằng Be Vietnam Pro; mọi góc vuông (trừ thứ vốn tròn: đĩa nhạc, bong bóng, ô "chọn một", chấm trạng thái); không vạch đậm ở một cạnh; cả màn hình là một tờ trắng `#ffffff` liền: thanh trên, thanh phát nhạc và hàng thẻ dưới điện thoại cùng nền với trang, không đường kẻ, không bóng ngăn cách (fail); chữ navy, chỉ còn một nét teal dưới trang đang mở (chủ nhà, 26/12/2026: "một background liền mạch không bị cắt ở đâu", "less is more"; bản đầu là khối navy `#082352`, bản hai còn một nét kẻ); chữ ≥ 12 px, tương phản ≥ 4,5 trên nền trơn; nút trên điện thoại ≥ 44 px (fail). Rê chuột: khung teal 1 px lệch lên trên và sang phải, thẻ không nhúc nhích (fail). Teal không dùng cho chữ trên nền sáng: chỉ 1,85:1.
- **Sửa ở đâu:** `src/styles/navy-line.css`, màu ở `tokens.css`. Phông ở `src/fonts/BeVietnamPro-*`, giấy phép SIL OFL 1.1 nằm cạnh.
- **Kiểm:** [máy] FE-A40, 25 trang trên điện thoại và máy tính.
- **Baseline:** 0 lỗi. Đạt.

### FE-A41 — Thêm bài vào playlist: bìa, tên, một dấu tích
- **Vì sao:** Chủ nhà, 26/12/2026: "design lại playlist này". Bảng cũ lặp nhãn "Máy này / Dùng chung" ở từng dòng, tên dài xuống dòng rồi bị cắt, phần tạo mới chiếm gần nửa bảng, và playlist vừa tạo lại rỗng.
- **Đo / ngưỡng:** Mỗi dòng có bìa, tên trên một dòng, số bài, một dấu tích; chỉ danh sách riêng của máy mới ghi "Máy này"; dòng cao ≥ 44 px; bảng nằm trọn trong màn hình (fail). Một ô vừa tìm (không cần dấu) vừa đặt tên; playlist mới có ngay bài đang chọn (fail). Trình phát và menu ⋯ dùng chung một bảng, `src/music/PlaylistPicker.tsx`.
- **Kiểm:** [máy] FE-A41, điện thoại và máy tính.
- **Baseline:** 0 lỗi. Đạt.

### FE-A42 — Căn phòng luôn nguyên vẹn
- **Vì sao:** Chủ nhà, 26/12/2026: "theme bị lỗi mất ở góc 12 giờ kìa có theme nào trong 145 thêm bị nữa không ta". Đỉnh phòng được vẽ nhô lên vùng thanh trên; giao diện nào tô nền cho thanh ấy thì che mất đỉnh. Có 5 giao diện bị: Navy Line, GNOME, Vernacular Web, Victoria (bánh răng đè cả biển "Window") và Noir (thanh phát nhạc che chân phòng).
- **Cách làm:** `.home-top` không có `z-index`: nền của nó, dù giao diện tô gì, nằm sau căn phòng; chỉ chữ và nút bên trong đứng trước. `.home` tự có `position: relative`, không trông vào từng giao diện.
- **Đo / ngưỡng:** Đọc đường viền phòng từ chính ảnh; ở cả 145 giao diện, 6 cỡ màn, có và không có thanh phát nhạc, không vật gì có nền nằm trên đường viền hay trên biển tên góc, không cạnh trang nào cắt đỉnh hay chân phòng (fail).
- **Kiểm:** [máy] FE-A42.
- **Baseline:** 5 giao diện lỗi trước khi sửa, nay 0. Đạt.

### FE-A43 — Theo dấu: biết hỏng ở đâu, và không bao giờ báo tốt khi chưa biết
- **Vì sao:** Chủ nhà, 26/12/2026: "giờ tui cần 1 hệ thống tracing mọi thứ và visualize trong 1 tab ở cozyroom thiết kế với 0 lỗi". Trước đó 149 lần hỏng trong một ngày không ai được báo, và lý do không được ghi ở đâu.
- **Cách làm:** `src/trace/`: `send.ts` gửi dấu (trang mở, bài có tiếng sau bao lâu, lỗi trên màn hình, hình không hiện, câu hỏi không ai trả lời), `words.ts` đổi lời của máy thành lời thường, `TracePage.tsx` là tab ở `/system/trace`. Không gửi chữ người ta gõ hay đọc. Không phần nào của app chờ dịch vụ `trace/`.
- **Đo / ngưỡng:** Câu đầu nói đúng tình hình; bộ theo dấu mất dấu hay không trả lời thì không được hiện "tốt" (fail). Một lần chạm vào chỗ hỏng là thấy bước hỏng, có biểu tượng và chữ, không chỉ có màu (fail). Có bảng số cho biểu đồ; nút ≥ 44 px trên điện thoại; không gì cử động mãi. Chấm đứng yên trên thẻ Hệ thống chỉ hiện khi có chỗ hỏng mới, chỉ trên máy đã mở tab; phòng không chờ nó (fail). Mọi câu hỏi của một lần chạm mang một mã (fail).
- **Kiểm:** [máy] FE-A43; `words.check.ts`, `send.check.ts`.
- **Baseline:** 0 lỗi. Đạt.

### FE-A44 — Sơ đồ: bốn hình, một bộ khối
- **Vì sao:** Chủ nhà, 27/12/2026: "cabinet thêm thẻ show block diagram, sequence diagram, deployment diagram, video và tiêu chí viết từng sơ đồ, sự liên quan của chúng tới nhau, ví dụ sequence diagram chỉ được viết các thành phần có xuất hiện trong block diagram".
- **Cách làm:** `src/diagrams/model.ts` là chỗ duy nhất ghi khối, đường nối, trình tự, máy; bốn hình ở `/system/diagrams` đều vẽ từ đó. Thêm hay bớt một dịch vụ trong `k8s/` thì sửa `model.ts` và chữ `dia.*`, rồi làm lại phim: `scripts/diagrams-film/film.mjs`.
- **Đo / ngưỡng:** Mỗi lần một sơ đồ, rộng hết màn hình, hoặc hai sơ đồ cạnh nhau, không bao giờ ba: khối ở máy nào thì ghi ngay trên khối (fail); đường chính đậm và có chữ, đường phụ mảnh và chỉ nói khi hỏi tới khối của nó, chữ không đè chữ (fail). `rules.ts` là luật của từng sơ đồ, trang hiện đúng danh sách đó thành một bài md ở tab Luật; chủ nhà sửa bài đó ngay tại chỗ, chữ được dịch vụ biểu mẫu giữ (`forms/texts.go`), chữ cũ còn 20 bản, máy khác sửa trước thì không đè (fail); phép kiểm của máy vẫn theo `rules.ts`; phim giải thích căn nhà, không đọc luật (fail). Mọi chức năng có tên trong `works.ts`: trang hay thẻ mới, địa chỉ mới của máy chủ mà không thuộc chức năng nào là fail; bấm một chức năng thì đúng đường đi của nó sáng (fail). Trình tự và phim chỉ dùng khối đã có trong sơ đồ khối, mũi tên chỉ đi trên đường đã có; triển khai đủ mọi khối, số bản khớp `k8s/*.yaml`; phim làm từ đúng bản đang có, dưới 2 phút, có phụ đề; không địa chỉ, không mật khẩu (fail). Khối đã bấm vẫn sáng khi sang sơ đồ khác; chỉ vào một bước của trình tự thì đúng một đường sáng trong sơ đồ khối đặt cạnh (fail). Từ 1500 px, cột chữ đứng cạnh bắt đầu ngang tiêu đề và cuộn một mình, sơ đồ đứng yên, không vạch ngăn (fail). `scripts/diagrams-drift.mjs` so sơ đồ với thứ đang chạy, chỉ đọc, mỗi chỗ lệch một dòng; điều chủ nhà bảo bỏ qua ghi vào `left-out.json`.
- **Kiểm:** [máy] `diagrams.check.ts`, FE-A44, FE-A47.
- **Baseline:** 0 lỗi. Đạt.

### FE-A45 — Bảng màu: cả quyển từ điển, tìm được, thử được, chép được
- **Vì sao:** Chủ nhà, 27/12/2026: "thêm mục tài liệu, bảng màu và full bảng màu của sanzo wada giùm tui được không để hỗ trợ chọn màu khi dev test hoặc phối đồ hoặc nhiều ứng dụng khác".
- **Cách làm:** `src/colors/book.json` giữ đủ 159 màu và 348 bộ phối theo đúng số trong sách; trang ở `/notes/colors`. Tìm theo tên, số bộ, họ màu, hay một mã màu có sẵn (ra màu gần nhất). Không tự đặt thêm màu hay bộ nào.
- **Đo / ngưỡng:** Thiếu hay sai một bộ là fail. Bấm vào màu là chép đúng mã đang chọn (fail). Mỗi bộ xem được trên áo quần, trên màn hình, và nói cặp nào đọc rõ chữ (≥ 4,5). Chữ không bị cắt, nút ≥ 44 px trên điện thoại.
- **Kiểm:** [máy] `book.check.ts`, FE-A45.
- **Baseline:** 0 lỗi. Đạt.

### FE-A46 — Từ một tấm ảnh ra bộ phối, bằng luật
- **Vì sao:** Chủ nhà, 27/12/2026: "chức năng chọn màu cho quần áo … cần pipeline cho input ảnh vào để tự bóc ra màu tương ứng và thuật toán tự chọn bộ màu phối từ luật nữa khỏi call llm". Cùng ngày: "tải ảnh lên cho nhiều ảnh … lấy tách cả form áo ra để ghép", "mấy áo màu phức tạp … vẽ phần phức tạp thành khối màu rồi phối".
- **Cách làm:** `src/colors/photo.ts` bóc màu và xếp hạng bộ phối ngay trong trình duyệt. Bỏ nền quanh mép ảnh, gộp nếp gấp cùng một màu vải, so bằng CIEDE2000. Luật xếp bộ: giữ màu của người ta trước, thêm một hai màu, có sáng có tối, một màu nổi, có màu trầm. `src/colors/cut.ts` tách món đồ khỏi ảnh: nền trơn thì tự tách, nền rối thì tô một nét. Áo nhiều màu gộp thành tối đa 4 khối, khối lớn nhất dẫn đầu. Nhiều món thì màu chính của từng món đi trước.
- **Đo / ngưỡng:** Ảnh không rời máy: không yêu cầu mạng nào mang nó đi (fail). Cùng một ảnh luôn ra cùng một kết quả, dưới 1,5 giây (fail). Bấm vào ảnh lấy thêm màu, bỏ chọn màu thì bộ phối đổi theo (fail). Ô màu luôn hiện đúng màu, không làm mờ. Nút ≥ 44 px, chữ không bị cắt (fail). Ảnh thử nền trơn: tách trúng trên 95% hình, nền rối với một nét: trên 90% (fail). Nhuộm màu khác vẫn còn nếp gấp, màu phụ giữ nguyên (fail). Món đồ kéo, phóng, dời bằng phím được (fail).
- **Kiểm:** [máy] `photo.check.ts`, FE-A46.
- **Baseline:** 0 lỗi. Đạt.

### FE-A48 — Agents: khách chỉ thấy trợ lý nhạc, chủ nhà điều khiển phiên thật
- **Vì sao:** Chủ nhà, 27/12/2026: "AGs này đổi thành Agents, phần chat AI thì design lại để mở phiên từ AGs và điều khiển qua cli"; "Đồng ý, khoá bằng mật khẩu AGs".
- **Cách làm:** `src/agents/` nói chuyện với một cửa hẹp (`agents/`, `/api/agents`), cửa đó hỏi mật khẩu AGs và chỉ cho qua vài việc đã ghi sẵn. Phiên trên máy nhà đứng cạnh trợ lý nhạc; cùng một phiên xem được hai cách: trò chuyện và dòng lệnh.
- **Đo / ngưỡng:** Chưa đăng nhập thì trang không hỏi và không hiện tên phiên nào (fail). AGs tắt thì không mời đăng nhập (fail). Phiên chờ trả lời đứng đầu, nói rõ agent muốn làm gì (fail). Trả lời, nhắn, phím bấm tới đúng phiên (fail). Dòng lệnh dùng hết chỗ trống, nút tròn không đè lên nó (fail). Không thứ gì trong này vào bộ theo dấu hay nhật ký nginx. xterm.js chỉ tải khi mở dòng lệnh. Nút ≥ 44 px trên điện thoại, chữ không bị cắt (fail).
- **Kiểm:** [máy] FE-A48; `talk.check.ts`; `agents/agents_test.go`.
- **Baseline:** 0 lỗi. Đạt.

### FE-A49 — Khối nào cũng khám được, vào được
- **Vì sao:** Chủ nhà, 27/12/2026: "mấy block này thì cho phép remote shell để check tình trạng sức khoẻ từ xa luôn".
- **Cách làm:** Khám là `trace/health.go`: chỉ đọc, không nhận chữ gõ vào, cần mật khẩu chủ nhà. Shell là `agents/block.go`: làm được mọi thứ trong khối, cần mật khẩu AGs, tự đóng sau 30 phút không gõ. Thêm khối vào `model.ts` thì thêm vào cả hai bảng đó.
- **Đo / ngưỡng:** Không xem được thì không được nói "khoẻ" (fail). Khối chết nói đúng tên phần chết (fail). Hai bảng trong Go khớp `model.ts` từng khối, từng số bản (fail). Người dùng và trang bên ngoài không có nút (fail).
- **Kiểm:** [máy] FE-A49; `diagrams.check.ts`; `trace/health_test.go`.
- **Baseline:** 0 lỗi. Đạt.

### FE-A50 — Trang, bìa, tab và bảng đi từ chỗ cũ tới chỗ mới
- **Vì sao:** Chủ nhà, 27/12/2026: "Làm ba phần đó trước" (chuyển cảnh, phản hồi khi bấm, biểu đồ), sau khi xem chín bộ linh kiện có chuyển động. Đổi trang mà không thấy đi từ đâu tới đâu thì người dùng phải tự tìm lại chỗ mình đang đứng.
- **Cách làm:** Một file `src/ui/motion.ts` và một file `styles/motion.css`, tự viết, không cài thư viện. Trang bên phải vào từ bên phải, trang bên trái vào từ bên trái. Bìa bay từ thẻ vào trang của nó và bay về. Dấu chọn trượt tới tab mới bằng đúng nét vẽ của giao diện đang mặc. Menu nở ra từ nút của nó. Bảng đóng ngay, chỉ hình của nó đi ra.
- **Đo / ngưỡng:** Chạy một lần rồi hết, không để lại gì trên trang (fail). Bảng đang đi ra không còn là bảng mở (fail). Máy đặt "giảm chuyển động" thì không gì bay (fail). Trang không bị đẩy ngang (fail). Dài nhất 0,46 giây.
- **Kiểm:** [máy] FE-A50, máy tính và điện thoại.
- **Baseline:** 0 lỗi. Đạt.

### FE-A51 — Bấm, kéo, vuốt đều có phản hồi
- **Vì sao:** Như FE-A50. Trên điện thoại không có hover, nên ngón tay chỉ biết đã bấm trúng nhờ món đồ lún xuống.
- **Cách làm:** Một người nghe chung cho mọi nút và thẻ (`feelPresses`), không file nào tự viết `:active { transform: scale() }` nữa. Đồ nhỏ lún sâu hơn đồ to, cùng khoảng vài px. Hàng chờ đổi chỗ được bằng tay nắm hoặc mũi tên; vuốt ngang thanh nhạc nhỏ để đổi bài.
- **Đo / ngưỡng:** Nút lún rồi trở lại đúng cỡ (fail). Tim chỉ nở khi bài thật sự đã vào Yêu thích, không nở lúc còn hỏi mật khẩu (fail). Kéo bài không đổi bài đang phát (fail). Trượt tay một chút không đổi bài (fail). Tay nắm ≥ 44 px (fail).
- **Kiểm:** [máy] FE-A51, chuột và ngón tay.
- **Baseline:** 0 lỗi. Đạt.

### FE-A52 — Biểu đồ tự vẽ khi được nhìn thấy, chỉ một thứ mỗi lúc
- **Vì sao:** Như FE-A50. Ngày hôm nay chưa hết mà vẽ như ngày đã xong thì trông như nhà bỗng ít nghe nhạc.
- **Cách làm:** Dùng `BAR`, `LINE`, `Shade`, `Unfinished`, `Figure` trong `src/ui/chart.tsx`. Chỉ vào một cột thì các cột khác lùi lại. Chỉ ngày cao nhất ghi số. Cột sọc = chưa hết ngày, có câu nói rõ.
- **Đo / ngưỡng:** Biểu đồ nằm dưới chỉ vẽ khi cuộn tới (fail). Đủ cột, đúng một số ghi trên cột (fail). Số lớn đọc ra và chép ra là một số (fail). Không phát sáng, không 3D, không cắt trục.
- **Kiểm:** [máy] FE-A52.
- **Baseline:** 0 lỗi. Đạt.

### FE-A53 — Đường đi được kể từng chặng
- **Vì sao:** Chủ nhà, 27/12/2026, gửi một đoạn phim bản đồ chuyến bay: "update cách này vào cách làm video cũng như vẽ sơ đồ, luồng motion của nối 2 điểm hoặc nhiều điểm và thông tin truyền đạt đi từ từ".
- **Cách làm trên trang:** Bấm một chức năng, một khối hay một trình tự thì vệt sáng (`.dg-run`) đi từ khối này sang khối kia; tới nơi khối mới sáng, chữ và dòng bên cạnh mới hiện. Mọi thời điểm tính từ `--i` (chặng thứ mấy), không có đồng hồ trong JS. Chỉ trỏ chuột vào thì hiện ngay, không chạy.
- **Cách làm trong phim** (`scripts/diagrams-film`): toàn cảnh trước; mỗi câu một chặng (`go` trong `words.mjs`, nhiều nhất hai đường); máy quay bay vào đúng hai khối, phần còn lại mờ đi; vệt sáng đi chậm; tới nơi mới mở thẻ của khối (`card`), viền thẻ chạy một vòng; hết chuyện thì lùi ra toàn cảnh.
- **Đo / ngưỡng:** Mỗi lúc đúng một vệt sáng; chưa tới thì khối, chữ, dòng bên cạnh chưa hiện; chạy một lần rồi cả đường còn sáng; máy xin bớt chuyển động thì hiện hết ngay (fail). Câu nào trong phim đi quá hai đường, đi đường không có thật, hoặc mở thẻ của khối vệt sáng chưa tới là fail.
- **Kiểm:** [máy] FE-A53, `diagrams.check.ts`.
- **Baseline:** 0 lỗi. Đạt.

## 4b. Biểu mẫu (B)

### FE-B01 — Ba kiểu soạn là ba cách nhìn cùng một biểu mẫu
- **Vì sao:** Chủ nhà chọn cả ba kiểu (24/12/2026) và đổi qua lại lúc nào cũng được. Kiểu nào giữ bản riêng thì chữ vừa gõ sẽ mất khi đổi kiểu.
- **Đo / ngưỡng:** Tờ giấy, Bàn làm việc và Từng câu hiện đúng các câu, đúng thứ tự; sửa ở kiểu này thấy ở hai kiểu kia; không tràn ngang; nút trên điện thoại cao ≥ 44 px (fail). Mọi thay đổi đi qua `useForm.ts`.
- **Kiểm:** [máy] `fe-ui-check.mjs`, bốn cỡ màn hình. Gõ, kéo thả, xoá, hoàn tác, lưu thật: `forms-e2e.mjs`.
- **Baseline:** 0 lỗi. Đạt.

### FE-B02 — Trang trả lời mặc giao diện của biểu mẫu, không lộ gì của nhà
- **Vì sao:** Người mở link là khách. Họ chỉ được thấy biểu mẫu, và giao diện họ chọn cho Cozy Room không được đổi theo.
- **Đo / ngưỡng:** `/f/<mã>` mặc đúng giao diện của biểu mẫu, không có thanh phòng, trình phát hay dock; lựa chọn giao diện đã lưu giữ nguyên; chữ ≥ 4,5:1; vừa màn hình 375 px. Rời trang soạn thì app mặc lại giao diện của chủ (fail).
- **Kiểm:** [máy] `fe-ui-check.mjs`, 5 giao diện x 2 cỡ màn hình.
- **Baseline:** 0 lỗi. Đạt.

### FE-B03 — Trên giấy không câu nào bị cắt đôi hay rơi mất
- **Vì sao:** Bản in là để người khác điền bằng tay; nửa câu ở tờ này nửa câu ở tờ kia thì không điền được.
- **Đo / ngưỡng:** Tờ nào cũng đúng cỡ A4, khung nằm trong tờ, mọi câu nằm trọn trong khung, đủ số câu; "Tiết kiệm mực" có nền trắng (fail). Dịch vụ chỉ in khi trang báo đã dàn xong, không chờ theo giờ.
- **Kiểm:** [máy] `fe-ui-check.mjs`, 5 giao diện x 2 cách in. PDF thật từ dịch vụ thật: `forms-e2e.mjs`.
- **Baseline:** 0 lỗi. Đạt.

## 5. PWA, iOS và mobile (M)

### FE-M01 — Ô nhập trên mobile có cỡ chữ ≥ 16 px
- **Vì sao:** Khi focus vào ô nhập có cỡ chữ < 16 px, iOS Safari tự zoom cả trang và không zoom lại khi gõ xong.
- **Đo / ngưỡng:** `smallInputs` = 0 (fail).
- **Kiểm:** [máy] FE-M01.
- **Baseline:** 0. Đạt.

### FE-M02 — Trang không bị tràn ngang trên khổ 390 px
- **Vì sao:** Nếu tràn ngang, lúc vuốt dọc trang sẽ trượt sang bên.
- **Đo / ngưỡng:** `overflowX` = 0 px (fail).
- **Kiểm:** [máy] FE-M02 (390 px), và `fe-ui-check` FE-M02 ở 375 px (iPhone SE) cho mọi giao diện: tiêu đề trang không bị cắt, trang không tràn ngang, hoa văn không nằm dưới nút Tùy chỉnh. [cần viết] Khổ 320 px.
- **Baseline:** 0. Đạt.

### FE-M03 — Thanh cố định ở mép màn hình chừa vùng an toàn của iPhone
- **Vì sao:** Nếu không chừa, home indicator hoặc tai thỏ sẽ che nút player và thanh nav.
- **Đo / ngưỡng:** Mọi phần tử `position: fixed` nằm sát mép dưới hoặc trên phải dùng `env(safe-area-inset-*)` (biến `--safe-t/-r/-b/-l`), và `index.html` phải có `viewport-fit=cover`: thiếu nó thì iOS trả về 0 và không chừa gì (lỗi tới 24/12/2026).
- **Kiểm:** [máy] `fe-ui-check` FE-M03: đặt số đo thật của tai thỏ và thanh dưới vào bốn biến, mở 16 màn hình ở máy dọc, máy ngang và máy ngang cỡ lớn, không chữ hay nút nào nằm dưới. [tay] Xem trên iPhone thật: chưa làm.

### FE-M05 — Mở từ màn hình chính iPhone, app phủ hết màn hình
- **Vì sao:** Chủ nhà thấy một dải trống dưới thanh phát nhạc (24/12/2026). iOS mở app với cửa sổ thiếu đúng chiều cao thanh đồng hồ, và chỉ cho đủ khi chính `html` và `body` cao bằng cả màn hình. Khung bên trong cao bao nhiêu cũng không có tác dụng.
- **Đo / ngưỡng:** `html[data-ios-app]` và `body` cao `min(100vh, 100dvh + --safe-t)`; tab trình duyệt thường thì không áp dụng.
- **Kiểm:** [máy] `fe-ui-check` FE-M05: thay số đo của iPhone (thiếu 59 px) vào trang rồi đo. [tay] Xem trên iPhone thật: chủ nhà.

### FE-M04 — Deploy bản mới không làm PWA trắng trang
- **Vì sao:** Đã từng có sự cố này (wiki `SW blank page postmortem`): service worker giữ `index.html` cũ trỏ tới bundle không còn tồn tại.
- **Đo / ngưỡng:** `index.html` có `Cache-Control: no-store`. `registerType` là `autoUpdate`. Sau khi reload với SW đang bật, `#root` có nội dung và không có lỗi JS.
- **Kiểm:** [máy, một phần] nginx đang trả `no-cache, no-store` (kiểm bằng curl). [cần viết] Chế độ `fe-check --sw` không chặn service worker, tải trang 2 lần và kiểm `#root`.
- **Ghi chú:** wiki NowPlayingUI ghi `registerType: 'prompt'`, mâu thuẫn với postmortem và với code hiện tại (`autoUpdate`). Cần sửa wiki.

### FE-M05 — Service worker chỉ cache GET dữ liệu đọc
- **Vì sao:** Nếu cache nhầm request có mật khẩu chủ nhà hoặc response của request ghi, người khác sẽ thấy dữ liệu riêng hoặc thấy trạng thái cũ.
- **Đo / ngưỡng:** Mọi `runtimeCaching.urlPattern` trong `vite.config.ts` chỉ khớp endpoint đọc (covers, artist-images, artists/albums/stats, tracks/search).
- **Kiểm:** [cần viết] Script tĩnh đọc `vite.config.ts` và so pattern với danh sách endpoint đọc được phép.

### FE-M06 — Nhạc vẫn phát khi khoá màn hình iPhone
- **Vì sao:** Đây là việc chính của app.
- **Kiểm:** [tay] Phát nhạc, khoá máy 5 phút, chuyển bài từ lock screen. Headless không giả lập được audio session của iOS. Xem wiki `AudioReliability`.

---

## 6. Ngôn ngữ (I)

### FE-I01 — Không hiện key i18n thô cho người dùng (ví dụ `player.hint`)
- **Đo / ngưỡng:** `rawI18nKeys` = 0 (fail). So chữ đang hiển thị với tập key thật trong `en.json` và `vi.json`.
- **Vì sao:** Key thô là chuỗi vô nghĩa với người nhà.
- **Kiểm:** [máy] FE-I01.
- **Baseline:** 0. Đạt.

### FE-I02 — `en.json` và `vi.json` có cùng tập key
- **Vì sao:** Thiếu key ở một ngôn ngữ thì giao diện hiện lẫn tiếng Anh và tiếng Việt.
- **Đo / ngưỡng:** `missingTranslations` = 0 (fail, kiểm tĩnh).
- **Kiểm:** [máy] FE-I02.
- **Baseline:** 176 = 176. Đạt.

### FE-I03 — `<html lang>` khớp ngôn ngữ đang dùng
- **Vì sao:** `index.html` khai `lang="en"`, nhưng giao diện mặc định là tiếng Việt. VoiceOver đọc tiếng Việt bằng giọng Anh, và Safari/Chrome có thể đề nghị "dịch trang từ tiếng Anh".
- **Đo / ngưỡng:** `langMismatch` = 0 (fail).
- **Kiểm:** [máy] FE-I03.
- **Baseline:** fail ở mọi trang (`en` ≠ `vi`).

### FE-I04 — Chuỗi mới hiện cho người dùng phải đi qua `t()`
- **Vì sao:** Hiện chỉ có 176 key cho khoảng 20k dòng code, nên phần lớn chữ đang viết cứng. Không bắt sửa hết ngay, nhưng không được viết cứng thêm.
- **Đo / ngưỡng:** Số chữ JSX viết cứng trong `.tsx` không được tăng (ratchet).
- **Kiểm:** [máy] `fe-static.mjs`: số chữ viết cứng của từng file không được vượt `fe-static-known.json`. Key `t()` thiếu trong vi/en cũng bị đếm như vậy.

---

## 7. Hồi quy hình ảnh (V)

### FE-V01 — Đổi UI thì phải có ảnh trước/sau và người duyệt phần khác
- **Vì sao:** Đây là cách duy nhất đáng tin để biết một thay đổi CSS có làm vỡ trang khác hay không (index.css dùng chung cho mọi trang). Dữ liệu thật thay đổi hằng ngày, nên phần khác do dữ liệu có thể làm diff lớn. Vì vậy đây là warn và người duyệt phải xem, không phải fail tự động.
- **Đo / ngưỡng:** `visualDiffPct` ≤ 1% (warn). Ảnh nào vượt ngưỡng thì phải được người xem trước khi deploy.
- **Kiểm:** [máy] `fe-check --compare <thư mục tham chiếu>`. Ảnh baseline ở `frontend/audit/2026-12-20/screens/` (34 ảnh: 15 route × 2 khổ 1440×900 và 390×844, cộng NPO mở và đóng; khoảng 18 MB). Thư mục này bị gitignore vì quá nặng, nên chỉ có ở worktree `cozyroom-fe`. Muốn tạo lại, chạy fe-check trên commit `0bd3cc5`.

### FE-V02 — AI không được tự duyệt UI
- **Vì sao:** UICrit cho thấy chỉ 13% lời phê UI của model là đúng.
- **Luật:** Điểm do AI tự chấm, "slop test" và "self-critique" không được ghi là bằng chứng hoàn thành trong PR, SPEC hay commit. Bằng chứng hợp lệ chỉ gồm: output của fe-check, ảnh diff đã được người xem, và kết quả kiểm tay trên máy thật.
- **Kiểm:** [tay] Người duyệt PR.

### FE-V03 — Ảnh tham chiếu chỉ được thay khi người duyệt đồng ý
- **Luật:** Chỉ cập nhật thư mục tham chiếu (`--compare`) trong commit có ghi "đã duyệt ảnh" và tên người duyệt.
- **Vì sao:** Nếu không, việc "cập nhật baseline" sẽ âm thầm hợp thức hoá lỗi.

---

## 8. Quy trình (R)

### FE-R01 — Thêm, đổi hoặc bỏ một luật
Muốn thêm luật mới phải có đủ năm thứ:
1. **ID** theo nhóm (FE-P/S/D/A/M/I/V/R + số kế tiếp; không tái sử dụng ID đã bỏ).
2. **Lý do nghiệp vụ:** ai trong gia đình, trên máy nào, gặp chuyện gì. Ưu tiên lý do có sự cố thật hoặc số đo đi kèm.
3. **Metric và ngưỡng**, kèm nguồn của con số (chuẩn ngoài như WCAG/INP, hoặc số đo của chính app).
4. **Check:** đã có trong fe-check, hoặc mô tả `[cần viết]` đủ cụ thể để viết được.
5. **Chủ nhà duyệt.**

Luật nào thiếu (2) thì vào Phụ lục A. Luật nào sau 2 lần release vẫn `[cần viết]` thì bị đưa ra xem lại: viết check, hạ xuống Phụ lục A, hoặc xoá. Đổi ngưỡng phải sửa cả `fe-budgets.json` và file này trong cùng commit.

### FE-R02 — Mỗi bug frontend được sửa phải kèm một check bắt được nó
- **Vì sao:** Ba bug tuần này đều lọt vì không có check nào đo đúng thứ hỏng. Hai trong ba bug giờ đã có check (FE-P04/FE-D01 cho bug 1, FE-S01 cho bug 2), và cả hai đã được thử trên commit trước khi sửa. Bug 3 có `lyricLine.check.ts`.
- **Kiểm:** [tay] Người duyệt PR hỏi: "check nào sẽ đỏ nếu bug này quay lại?"

### FE-R06 — Chỉ deploy bản đã qua cổng, và kiểm từng pod sau khi deploy
- **Vì sao:** Các lỗi trong tuần đều do người nhà báo sau khi đã lên production. Một pod trong ba trả bundle mất 25 s mà vẫn báo "Ready", vì kiểm qua service thì thường rơi vào pod nhanh.
- **Kiểm:** [máy] Trước: `bash frontend/scripts/gate.sh` (kiểm tĩnh trong lúc build, kiểm bằng trình duyệt trên đúng bản build đó, rồi cố ý đưa lỗi cũ vào để chắc check vẫn bắt được). Sau: `bash frontend/scripts/check-pods.sh`. Không dùng pre-commit hook.
- **Baseline:** Pod trên node `rhein-k8s-s2` mất 25,4 s cho file JS, 2 pod kia dưới 0,01 s.

### FE-R03 — Ratchet: lỗi đã biết chỉ được giảm
- **Luật:** `frontend/scripts/fe-known-failures.json` ghi lại các lỗi của baseline. Chạy `--ratchet` thì một lỗi đã biết vẫn qua nếu số đo không tăng, còn lỗi mới thì đỏ. Sửa xong lỗi nào thì chạy lại `--write-known` để hạ mốc.
- **Ghi chú:** Các metric thời gian (FE-P02, FE-P03, FE-P07, FE-P11) dao động giữa các lần đo: tracks TBT đo được 801 đến 1.527 ms trên cùng một build. Vì vậy ratchet cho phép vượt 50% so với mốc đã biết (`ratchetTolerance`). FE-P07 và FE-P11 phụ thuộc vào pod nào phục vụ request, nên được so theo cả luật (`flaky`): mọi route qua nếu không tệ hơn giá trị tệ nhất đã biết. Số lần gọi trùng ở playlists dao động vì race (1–8 lần gọi thừa), nên mốc đã biết được đặt bằng giá trị lớn nhất đo được trong 3 lần chạy baseline. Các lỗi này có thể đỏ ngẫu nhiên cho tới khi nguyên nhân được sửa. Đó là tín hiệu đúng, không phải lỗi của check.

### FE-R04 — Frontend chỉ dùng hợp đồng HTTP hiện có
- **Vì sao:** Backend đang được viết lại bằng Rust song song (nhánh `kiluz/rust-backend`). Frontend phải chạy được với cả backend Go lẫn Rust mà không phải sửa gì.
- **Luật:** Refactor frontend không thêm, bỏ hay đổi endpoint, query param, header hoặc dạng JSON đang dùng.
- **Kiểm:** [máy] Chạy fe-check với `--base` trỏ vào từng backend; kết quả D01–D05 phải giống nhau. [cần viết] Script so danh sách `METHOD path` mà frontend gọi (grep `api.ts` + route log của fe-check) trước và sau refactor.

### FE-R07 — Xin duyệt thiết kế thì phải có ít nhất 3 bố cục đã đo trên cùng dữ liệu
- **Vì sao:** Ngày 23/12/2026, bản đầu tiên nghĩ ra cho mẩu tin Xu hướng được đưa thẳng cho chủ nhà duyệt. Khi dựng thêm 4 bản và đo, bản đầu đó để ý chính cách bằng chứng trung bình 568 px và điện thoại phải cuộn 3,7 màn; bản được chọn còn 43 px và 1,8 màn. Chủ nhà không nên phải là người hỏi "đã tốt nhất chưa".
- **Đo / ngưỡng:** ≥ 3 bố cục khác nhau (> 70% ô trùng chỗ thì tính là một), cùng nội dung, 0 tràn ngang, 0 chữ tràn khỏi ô, tương phản ≥ 4,5:1 ở 3 theme, chạm ≥ 44 px trên điện thoại. Số ý và bằng chứng ở màn đầu, số màn phải cuộn, khoảng cách ý tới bằng chứng là số để chọn, không phải ngưỡng.
- **Kiểm:** [máy] `node frontend/scripts/design-gate.mjs frontend/prototypes/<tên>`. Hook Stop `~/.claude/hooks/design_options_gate.py` trên máy chủ nhà chặn lượt trả lời xin duyệt khi thư mục mẫu chưa đạt. Máy không chấm được "đẹp": người duyệt vẫn là cổng cuối (FE-V02).

### FE-R05 — Tài liệu nào thắng khi mâu thuẫn
Thứ tự: `frontend/RULES.md` > `fe-budgets.json` (số) > wiki concepts > `DESIGN.md` > skill global. Hiện đang có các mâu thuẫn sau và sẽ sửa trong SPEC: breakpoint mobile (wiki MobileUI ghi 640 px, DESIGN.md và PRODUCT.md ghi 900 px); `registerType` (wiki NowPlayingUI ghi `prompt`, code dùng `autoUpdate`); người dùng (PRODUCT.md ghi "sole user is the owner", thực tế là cả gia đình).

---

## Phụ lục A — Sở thích phong cách (tuỳ chọn, không phải cổng)

Đây là những thứ đang có trong DESIGN.md, `.impeccable` và hallmark mà không có lý do nghiệp vụ đo được. Có thể giữ để giao diện nhất quán, nhưng không chặn merge. Muốn đổi thì chỉ cần qua FE-V01 (người xem ảnh diff).

- Bộ "UI Moments B/W": nền đen, chữ trắng, ink `--bw-ink`, accent đơn sắc.
- Font Geist / Geist Mono, thang chữ của DESIGN.md (body 14 px, label 11 px). Riêng chữ nhỏ nhất trên mobile ≥ 12 px có thể thành luật nếu đo được ai đó đọc khó (ứng viên b→a).
- Thang bo góc, đổ bóng, hiệu ứng glass và blur của overlay.
- Motion trang trí: đĩa than xoay, `water-shimmer`, ember. Riêng chi phí pin của chúng đã có FE-P10.
- Các luật "chống AI slop" của hallmark và design-taste-frontend: cấm font, cấm em-dash, cấm italic header, "variety memory"… Các skill này còn mâu thuẫn nhau (một skill bắt buộc em-dash, skill kia cấm), nên không thể làm cổng.

## Phụ lục B — Tóm tắt audit luật cũ

Chi tiết từng luật: `frontend/audit/2026-12-20/rules-audit.md`.

| Nguồn | số luật | (a) đo được + có lý do | (b) khẩu vị | (c) bị số đo/bug phủ định |
|---|---:|---:|---:|---:|
| hallmark (SKILL.md + 11 reference) | 403 | 78 | 318 | 7 |
| 4 skill taste/redesign (design-taste-frontend, high-end-visual-design, minimalist-ui, redesign-existing-projects) | 378 | 22 | 335 | 21 |
| qc-uiux + visual-qa | 65 | 35 | 17 | 13 |
| DESIGN.md + PRODUCT.md + .impeccable | 70 | 14 | 52 | 4 |
| llmwiki concepts (8 trang) | 37 | 18 | 13 | 6 |
| **Tổng** | **953** | **167 (17,5%)** | **735 (77,1%)** | **51 (5,4%)** |

Trong 953 luật cũ, không luật nào nói về virtualization, ngân sách request, số DOM node, long task, hay yêu cầu overlay đã đóng phải `inert`. Không luật nào kiểm dữ liệu hiển thị có đúng hay không (bug 3).

## Phụ lục C — Bảng luật và trạng thái baseline

| ID | Ngưỡng | Kiểm | Baseline (0bd3cc5) |
|---|---|---|---|
| FE-P01 | DOM ≤ 3.000 | máy | **fail**: tracks, albums, npo, artists |
| FE-P02 | long task ≤ 200 ms | máy | **fail**: tracks |
| FE-P03 | TBT ≤ 300 ms | máy | **fail**: tracks |
| FE-P04 | API ≤ 25 | máy | đạt |
| FE-P05 | JS ≤ 350 KB gz | máy | **fail**: mọi route (644) |
| FE-P06 | CSS ≤ 60 KB gz | máy | đạt (30,5) |
| FE-P07 | LCP ≤ 2,5 s | máy | **fail ngẫu nhiên** (do FE-P11) |
| FE-P08 | CLS ≤ 0,1 | máy | đạt |
| FE-P09 | ảnh ≤ 120 (warn) | máy | đạt |
| FE-P10 | animation vô hạn = 0 (warn) | máy | warn: mọi route |
| FE-P11 | JS/CSS tải ≤ 3 s | máy | **fail ngẫu nhiên** (pod s2) |
| FE-P12 | JS/CSS được nén | máy | **fail**: mọi route |
| FE-P13 | windowing > 100 dòng | gián tiếp + cần viết | **fail** (tracks, albums) |
| FE-S01 | bẫy click vô hình = 0 | máy | đạt |
| FE-S02 | overlay đóng = inert/unmount | máy (npo) + cần viết | đạt (npo) |
| FE-S03 | Esc + trả focus | cần viết | chưa đo |
| FE-S04 | menu mở phải đục | máy (ui-check) | **fail**, đã sửa |
| FE-S06 | không vạch màu một cạnh | máy (static) | **fail**, đã sửa |
| FE-S07 | quầng sáng không bị cắt | máy (ui-check) | **fail**, đã sửa |
| FE-S05 | biến CSS có khai báo | máy (static) | **fail**, đã sửa |
| FE-D01 | GET trùng = 0 | máy | **fail**: playlists, npo, trending |
| FE-D02 | request lỗi = 0 | máy | đạt |
| FE-D03 | lỗi JS = 0 | máy | đạt |
| FE-D04 | ghi khi tải = 0 | máy | **fail**: npo (Last.fm now-playing) |
| FE-D05 | ảnh lỗi = 0 (warn) | máy | warn: tracks, albums, playlists |
| FE-D06 | ghép theo khoá | máy (ui-check, phần lyrics) | lyrics đã sửa |
| FE-D07 | dòng không tự fetch | gián tiếp + cần viết | đạt (sau fix 2cfd9ad) |
| FE-D08 | không ảnh vỡ | máy (ui-check) | đạt |
| FE-A01 | tương phản AA | máy | **fail**: mọi route (desktop) |
| FE-A02 | tên nút | máy | đạt |
| FE-A03 | focus thấy được | máy | đạt |
| FE-A04 | chạm ≥ 24 px | máy | **fail**: comics, ai |
| FE-A05 | chạm ≥ 44 px (warn) | máy | warn: 12 route |
| FE-A06 | tương phản ở 3 theme | máy (`--theme`) | **fail**: light, warm (có chữ gần vô hình) |
| FE-A07 | một viền mỗi ô | máy (ui-check) | **fail**, đã sửa |
| FE-A08 | một ô tìm kiếm | máy (ui-check) | **fail**, đã sửa |
| FE-A09 | một nút phụ ≥ 44 px | máy (ui-check) | **fail**, đã sửa |
| FE-A10 | bài đầu ở 1/4 trên | máy (ui-check) | **fail**, đã sửa |
| FE-A11 | chữ mini player | máy (ui-check) | **fail**, đã sửa |
| FE-A12 | dùng hết màn rộng | máy (ui-check) | **fail**, đã sửa |
| FE-A13 | gập nút hiếm dùng | máy (ui-check) | **fail**, đã sửa |
| FE-A24 | phòng trưng bày giao diện | máy (static, ui-check, gate) | đạt |
| FE-A25 | 80 giao diện bộ sưu tập | máy (ui-check, check.ts) | đạt |
| FE-A27 | giao diện, tiếng nền trong ngày | máy (static, ui-check) | đạt |
| FE-A28 | mở app không tự phát nhạc | máy (ui-check) | đạt |
| FE-A29 | thẻ chủ nhà tự thêm | máy (ui-check, go test) | đạt |
| FE-A30 | nhà theo giao diện | máy (static, ui-check) | đạt |
| FE-A31 | đổi giao diện một lần | máy (static, ui-check) | đạt |
| FE-A32 | một giao diện cho mọi app trong nhà | máy (ui-check, gate) | đạt |
| FE-A33 | rê chuột: đồ vật sáng viền, thẻ trải ra | máy (static, ui-check) | đạt |
| FE-A34 | nút phụ nhẹ hơn thẻ, bấm chuột không hiện viền | máy (ui-check) | đạt |
| FE-A35 | biểu tượng trình duyệt là căn phòng | máy (ui-check) | đạt |
| FE-A36 | đồ vật hoạt động khi được dùng | máy (ui-check) | đạt |
| FE-A37 | bong bóng đi nhanh | máy (ui-check) | đạt |
| FE-A38 | thẻ trình duyệt nói tên bài | máy (ui-check) | đạt |
| FE-A39 | âm thanh nền nhìn thấy trong phòng | máy (ui-check) | đạt |
| FE-A40 | Navy Line: chữ mảnh, góc vuông, khung teal theo chuột | máy (ui-check) | đạt |
| FE-A41 | Thêm bài vào playlist: bìa, tên, một dấu tích | máy (ui-check) | đạt |
| FE-A42 | căn phòng nguyên vẹn ở mọi giao diện | máy (ui-check) | đạt |
| FE-A43 | Theo dấu: biết hỏng ở đâu, không báo tốt khi chưa biết | máy (ui-check) | đạt |
| FE-A44 | Sơ đồ: bốn hình, một bộ khối | máy (check.ts, ui-check) | đạt |
| FE-A45 | Bảng màu: cả quyển, tìm được, chép được | máy (check.ts, ui-check) | đạt |
| FE-A46 | Từ một tấm ảnh ra bộ phối, bằng luật | máy (check.ts, ui-check) | đạt |
| FE-A48 | Agents: khách chỉ thấy trợ lý nhạc | máy (check.ts, ui-check, go) | đạt |
| FE-A49 | Khối nào cũng khám được, vào được | máy (ui-check, check.ts, go) | đạt |
| FE-A50 | Trang, bìa, tab và bảng đi từ chỗ cũ tới chỗ mới | máy | đạt |
| FE-A51 | Bấm, kéo, vuốt đều có phản hồi | máy | đạt |
| FE-A52 | Biểu đồ tự vẽ khi được nhìn thấy | máy | đạt |
| FE-A53 | Đường đi được kể từng chặng | máy (check.ts, ui-check) | đạt |
| FE-M01 | input ≥ 16 px | máy | đạt |
| FE-M02 | không tràn ngang | máy | đạt |
| FE-M03 | safe-area | máy (giả lập) + tay | đạt giả lập, chưa xem trên máy thật |
| FE-M05 | app iPhone phủ hết màn hình | máy (giả lập) + tay | đạt giả lập, chờ xem máy thật |
| FE-M04 | deploy không trắng trang | một phần + cần viết | header đạt |
| FE-M05 | SW chỉ cache GET đọc | cần viết | đọc tay: đạt |
| FE-M06 | nhạc nền iOS | tay | chưa đo |
| FE-I01 | không key thô | máy | đạt |
| FE-I02 | en = vi | máy | đạt |
| FE-I03 | html lang | máy | **fail**: mọi route |
| FE-I04 | chuỗi qua t() | máy (static, ratchet) | 403 chuỗi, 21 key thiếu |
| FE-V01 | diff ảnh ≤ 1% (warn) | máy | baseline đã chụp |
| FE-V02 | AI không tự duyệt | tay | — |
| FE-V03 | thay ảnh tham chiếu có duyệt | tay | — |
| FE-R01…R05 | quy trình | tay | — |
| FE-R06 | cổng trước deploy, kiểm từng pod | máy (gate.sh, check-pods.sh) | **fail**: 1 pod chậm, chưa có gzip |

Tổng: 58 luật (47 luật đầu, cộng 9 luật ngày 22/12: FE-S04, S05, D08, A07–A11, R06, và 2 luật ngày 23/12: FE-A12, A13). Các luật ngày 22–23/12 và FE-I04 do `fe-static.mjs`, `fe-ui-check.mjs` và `check-pods.sh` kiểm. 31 luật do `fe-check.mjs` kiểm trực tiếp. Còn cần viết một phần hoặc toàn bộ: FE-S03, FE-D07, FE-M04, FE-M05.
