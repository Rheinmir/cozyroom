---
type: draft
title: Ba giao diện mới Tron, Gothic, Victoria thay cho Tối, Sáng, Ấm
status: approved
tags: [theme, design, fe]
timestamp: 2026-12-23
task:
---

# 231226-theme-worlds-fe
**Type:** draft
**Status:** approved (chủ nhà: "Đồng ý, làm Khung chạm", 23/12/2026). Đã lên app 23/12/2026.
**Tags:** theme, design, fe
**Proposed:** 2026-12-23
**Nhánh:** `kiluz/fe-bia`
**Bản xem thử:** `frontend/prototypes/theme-worlds-2312/1-khung-cham.html` (đề xuất), `2-hang-cua-vom.html`, `3-dia-lon.html`. Mỗi trang có nút đổi Tron, Gothic, Victoria. Bìa album, bìa sách và hình phim lấy từ `prototypes/redesign-2212/data`, chỉ có trên máy vì repo công khai.
**Sequence diagram:** chưa render. Luồng nằm ở `## Render brief`.

## What
Bỏ ba giao diện Tối, Sáng, Ấm. Thay bằng ba giao diện có thế giới riêng: Tron, Gothic, Victoria. Mỗi giao diện có cảnh nền, khung, kiểu chữ và phần chuyển động của nó.

Yêu cầu của chủ nhà ngày 23/12/2026: "theme của cozyroom thì dừng để 3 mode dark light warm nhạt nhoà mà để 3 mode Tron (hiện đại như darkmode hiện tại), Gothic (grim dark với hoa văn kỳ công phúc tạp), Victoria (bối cảnh màu như game victoria 3, steampunk ấm áp)".

## Context
- `frontend/src/styles/tokens.css`: mọi màu đi qua token `--c-*`, nên đổi màu cả app chỉ sửa một chỗ. Khung và hoa văn chưa có token.
- [[231226-home-hub-no-sidebar-fe]]: Trang chủ là tám phòng, đã lên app. Bố cục 1 giữ đúng lưới này.
- [[231226-trend-reports-be-fe]]: tờ báo có màu riêng cho từng giao diện ở `frontend/src/paper/paper.css`.
- Chủ nhà đã báo app giật vào đầu tuần, nên phần chuyển động phải nhẹ.

## Global constraints
- "⚠️ TUYỆT ĐỐI KHÔNG ĐƯỢC ĐỤNG VÀO DATABASE ⚠️". Việc này chỉ sửa frontend.
- `frontend/RULES.md`: đích chạm ≥ 44 px, chữ ≥ 4,5:1 ở cả ba giao diện, chữ trên bìa đọc được ở mọi bìa (FE-A01).
- Chỉ chuyển động bằng `transform` và `opacity`. Đứng yên khi máy bật giảm chuyển động.
- Hoa văn tự vẽ bằng `tools/art.py`. Không dùng hình từ phim hay game.
- Chạy skill `frontend-index` trước khi sửa `frontend/src/`.
- Đưa lên bằng `gate.sh`, gắn `:rollback` trước, sau đó chạy `frontend/scripts/check-pods.sh`.

## Non-goals
- Không đổi chức năng, địa chỉ trang, máy chủ hay dữ liệu.
- Không làm giao diện nền trắng. Victoria là giao diện sáng nhất trong ba cái.
- Không đổi giấy của trang đọc sách, vì trang đó có bộ màu riêng cho mắt.

## Ba giao diện
| | Cảnh nền | Khung | Chữ | Chuyển động |
|---|---|---|---|---|
| **Tron** | Thành phố đêm, sàn lưới sáng | Viền xanh vát góc, điểm cam | Chakra Petch | Hai vệt sáng chạy trên sàn |
| **Gothic** | Lòng nhà thờ, cửa kính hoa hồng, nến | Đá chạm vòm nhọn, dây gai, hoa bốn cánh | Grenze Gotisch cho tên, Alegreya cho chữ thường | Luồng sáng đung đưa chậm |
| **Victoria** | Nhà máy lúc hoàng hôn, hoặc giấy dán tường hoa | Đồng thau, đinh tán, bánh răng | Playfair Display cho tên, Alegreya cho chữ thường | Bánh răng quay |

### Thêm ngày 25/12/2026: Gouache và giao diện trong ngày
- **Gouache:** theo bức tranh chủ nhà gửi. Nhung xanh ngọc, tường vàng đất, sơn mài đen, cây cọ, hoa trắng, giấy hở giữa các nét. Chữ Playfair Display viết thường. Tranh vẽ bằng `frontend/scripts/room-art` (`court.h`, `gouache.cpp`, `frame.cpp`, `crest.cpp`); có bản căn phòng riêng.
- **Giao diện trong ngày:** `frontend/scripts/day-look.py` chạy sau `news-digest.py` mỗi sáng, ghi `look` (chủ đề của ngày, mã giao diện, tiếng nền, một câu lý do) vào số báo và `index.json`. App đọc ở `src/shell/DayLook.tsx`. Danh sách để chọn: `public/looks/index.json`, làm bằng `scripts/looks-list.mjs`. Luật FE-A27, FE-A28.

## Approaches
| | Ưu | Nhược |
|---|---|---|
| **1. Khung chạm (đề xuất)** | Giữ đúng chỗ các ô đang quen tay. Hình hiện trọn vẹn. Khung này dùng lại được cho hộp thoại, album và mọi trang khác. | Ít bất ngờ nhất trong ba kiểu. |
| 2. Hàng cửa vòm | Cảnh nền rõ nhất, giống bước vào một nơi thật. | Ô cao và hẹp nên hình bị cắt. Chỉ hợp Trang chủ. |
| 3. Đĩa lớn | Ấn tượng nhất: bìa nhạc quay giữa vòng sáng, cửa kính hoặc đồng hồ. | Bảy phòng còn lại nhỏ hơn. Chỉ hợp Trang chủ. |

Cả ba hiện đủ tám phòng trên màn hình đầu ở 1366×768, 1920×1080 và 390×844 (`measure.json`). Có thể ghép: khung chạm cho cả app, đĩa lớn cho màn hình đang phát.

## Plan
- [x] T1. Màu, chữ và cảnh nền của ba giao diện trong `tokens.css`, `theme.ts`, `index.html`, bộ tính màu bìa. Người đang dùng Tối sang Tron, Sáng và Ấm sang Victoria.
- [x] T2. Khung chạm và hoa văn thành phần dùng chung; gắn vào Trang chủ, thanh đầu phòng, trình phát, hộp thoại.
- [x] T3. Các trang còn lại: album, bài hát, màn hình đang phát, biểu đồ, tờ báo.
- [x] T4. Bài kiểm tra: chữ rõ ở ba giao diện, khung không che nút, không giật khi cuộn, đứng yên khi giảm chuyển động.

## Requirements (FR)
- **FR-001**: Hệ thống PHẢI chỉ có ba lựa chọn giao diện: Tron, Gothic, Victoria.
- **FR-002**: Mỗi giao diện PHẢI có cảnh nền, khung, kiểu chữ và chuyển động riêng, không chỉ khác màu.
- **FR-003**: Lựa chọn cũ PHẢI tự chuyển: Tối thành Tron, Sáng và Ấm thành Victoria.
- **FR-004**: Bìa album PHẢI giữ màu thật ở cả ba giao diện.
- **FR-005**: Đổi giao diện PHẢI không làm nhạc đang phát dừng lại.
- **FR-006**: Mọi chuyển động trang trí PHẢI đứng yên khi máy bật giảm chuyển động hoặc khi trang không hiện trên màn hình.
- **FR-007**: Mọi chữ có dấu tiếng Việt PHẢI hiện đúng ở kiểu chữ của từng giao diện.
- **FR-008**: Kiểu chữ PHẢI nằm sẵn trong app, không gọi ra trang ngoài.

## Success criteria (SC)
- **SC-001**: Nhìn ảnh chụp một trang bất kỳ, người trong nhà nói đúng đó là giao diện nào.
- **SC-002**: Cuộn danh sách 2.940 bài không giật hơn bản đang chạy.
- **SC-003**: Đọc được tên mọi phòng ở khoảng cách tay cầm điện thoại, cả ba giao diện.
- **SC-004**: Đổi giao diện thấy kết quả trong một giây.

## Assumptions
- Áp dụng cho cả app, không chỉ Trang chủ. (default)
- Tron là giao diện mặc định. (default)
- Người đang dùng Sáng hoặc Ấm chuyển sang Victoria. (default)
- Hình vẽ của Ghi chú, AI, Truyện tranh và Hệ thống nhuộm theo giao diện; bìa và hình phim giữ màu. (default)
- Trong bản mẫu, chữ tải từ Google Fonts. Khi làm thật, ba kiểu chữ miễn phí Chakra Petch, Grenze Gotisch và Alegreya được tải về và để sẵn trong app. (default)

## Agent Task Assignment
| Task | Agent (CLI) | Lý do chọn | Status |
|---|---|---|---|
| T1 | Claude | Đụng màu của mọi trang | done |
| T2 | Claude | Cùng mã giao diện với T1 | done |
| T3 | Claude | Phải nhìn từng trang ở ba giao diện | done |
| T4 | Claude | Bài kiểm tra phải đi cùng thay đổi | done |

## Affected
- `frontend/src/theme.ts`, `frontend/index.html`, `frontend/src/styles/tokens.css`.
- `frontend/src/ui/coverColor.ts`, `coverColor.check.ts`, `useCoverColor.ts`: hằng số màu phải khớp token.
- `frontend/src/ui/chart.css`, `frontend/src/nowplaying/NowPlaying.css`, `frontend/src/pages/RequestLogPage.css`, `frontend/src/paper/paper.css`, `frontend/src/paper/alive.ts`.
- `frontend/src/shell/Settings.tsx`, `frontend/src/i18n/vi.json`, `en.json`.
- `frontend/scripts/fe-ui-check.mjs`, `fe-check.mjs`, `design-gate.mjs`: đang chạy theo tên dark, light, warm.

## Risks
- Hoa văn nhiều nét có thể làm chậm điện thoại. Khung là một tệp hình dùng lại; T4 đo khi cuộn.
- Người thích nền trắng sẽ không còn lựa chọn đó.
- Chữ Gothic khó đọc ở cỡ nhỏ, nên chỉ dùng cho tên phòng và tiêu đề.
- Thêm ba kiểu chữ làm lần mở đầu nặng hơn. Mỗi giao diện chỉ tải chữ của nó.

## Render brief
1. (có sẵn) Mở app: đọc lựa chọn đã lưu trước khi vẽ. (thêm) Tên cũ đổi sang tên mới.
2. (thêm) Vẽ màu và khung ngay; cảnh nền và chữ của riêng giao diện đó hiện sau.
3. (thêm) Bấm tên giao diện khác: màu, khung, nền và chữ đổi cùng lúc, nhạc vẫn phát.
4. (chặn) Chữ hoặc cảnh nền tải lỗi: dùng chữ của máy và nền một màu, mọi nút vẫn bấm được.

## Self-review
- Phủ yêu cầu: ba giao diện ở T1, hoa văn ở T2, cả app ở T3, canh lỗi ở T4.
- `design-gate.mjs` đạt cho cả ba bố cục ở ba giao diện. Chưa thử: iPhone thật và tốc độ trên điện thoại.
- Khi làm thật (23/12/2026): Tron, Gothic, Victoria chạy ở mọi trang, luật FE-A17 canh. Bỏ màu nhấn lấy từ bìa ngoài màn hình đang phát, để khung và nút giữ màu của giao diện. Hoa văn nằm ở `frontend/src/styles/worlds/`, vẽ bằng `frontend/scripts/worlds-art.py`. Đĩa lớn cho màn hình đang phát chưa làm, phải có bản mẫu trước.

- Thêm cùng ngày theo lời chủ nhà: giao diện thứ tư **Noir** là bản Tối ban đầu (không khung chạm, màu theo bìa nhạc). FR-001 thành bốn lựa chọn, FR-003 đổi: Tối thành Noir. Khung của ba giao diện kia vẽ lại cho rõ nét, có ánh sáng một phía.
- Thêm cùng ngày theo lời chủ nhà: giao diện thứ năm **Cyberpunk** (vàng cảnh báo trên nền tím đen, phố mưa có bảng hiệu tự vẽ, cửa vát góc). FR-001 thành năm lựa chọn. Màn hình dựng dọc có bố cục riêng (FE-A21), hộp thoại luôn ở giữa (FE-A20), tên phòng là bảng lật về Trang chủ (FE-A19).
- Thêm cùng ngày theo lời chủ nhà: **Dune** (sa mạc, đá cắt bậc), **Neomorphism** (nền xám nhạt, thứ bấm được thì nổi, thứ đang chọn thì lún), **Wuxia** (cuộn tranh sơn thủy, trục gỗ, tua đỏ, nét cọ dưới lời chào), **GTA 5** (khung truyện đen viền trắng, hoàng hôn, năm ngôi sao). FR-001 thành chín lựa chọn; Tùy chỉnh bày 6, còn lại ở cửa sổ riêng. Tên phòng chỉ còn chữ, không thẻ.
- Thêm cùng ngày theo lời chủ nhà: **Mediterranean**, **European**, **Asian**, **American**, **African** (năm nơi, `regions.css`). FR-001 thành mười bốn lựa chọn.
- Thêm cùng ngày theo lời chủ nhà: **Microsoft**, **macOS**, **GNOME** (ba màn hình máy tính, `desktops.css`). FR-001 thành mười bảy lựa chọn.
- Thêm 24/12/2026 theo lời chủ nhà: **Liquid Glass** (tấm kính trên nền giọt màu, thanh nổi) và **Golden Gate** (cầu thép đỏ cam trong sương, mỗi khung có dáng cầu), cùng ở `glass-gate.css`. FR-001 thành mười chín lựa chọn. Kính chỉ làm mờ thật ở Trang chủ để không giật.
- Thêm 24/12/2026 theo lời chủ nhà: **Miami** (phố Ocean Drive ban ngày: khách sạn màu kẹo, mái hiên sọc, khung thay màu hồng, bạc hà, vàng chanh, máy bay kéo băng rôn bay vào một lần) và **Retro** (phòng khách thập niên 1970: khung gỗ óc chó, mỗi cánh cửa một màu đồ gia dụng, năm sọc uốn góc, kim dò đài chạy một lần), cùng ở `miami-retro.css`. FR-001 thành hai mươi mốt lựa chọn. Retro viết tên cửa bằng chữ thường, riêng "AI" giữ chữ hoa.
- Thêm 24/12/2026 theo lời chủ nhà: **Chill** (căn phòng buổi tối: mưa trên kính, đèn thành phố nhoè, mèo ngủ trên cửa Nhạc, dây bóng đèn sáng dần một lần; trên điện thoại chỉ có mèo) và **Minimalism** (nền trắng, chữ đen canh trái, không khung không thẻ, ảnh trên Trang chủ đen trắng và hiện màu khi rê chuột, một chấm đỏ duy nhất sau lời chào và dưới trang đang mở), cùng ở `chill-minimal.css`. FR-001 thành hai mươi ba lựa chọn.
- Thêm 24/12/2026 theo lời chủ nhà (hai ảnh tổng hợp phong cách thiết kế, YouTube, và trang learn-anything.xyz): **Skeuomorphism, Glassmorphism, Web Brutalism, Neobrutalism, Y2K, Frutiger Aero, Flat Design, Claymorphism, Vernacular Web, Aqua, Windows Aero, YouTube** (không dùng logo) và **Atlas** (nét của learn-anything.xyz: nền đen xanh, chấm sao, ảnh tan thành chấm; quả cầu tự vẽ). Tổng cộng ba mươi sáu. CSS ở `frontend/src/styles/movements.css`, hình ở `frontend/src/styles/worlds/`. Cửa có nền là ảnh khai màu thật sau chữ bằng `--plate`, `--name-plate`, `--line-plate` để phép kiểm độ đọc rõ dùng được.
- Thêm 24/12/2026 theo lời chủ nhà (kho hiệu ứng Fragma UI, giấy phép MIT, 270 thành phần): **bộ sưu tập 80 giao diện** suy ra từ kho đó, tổng cộng 118 cùng với hai giao diện vẽ tay thêm cùng ngày: **Baroque** (sảnh thếp vàng dưới ánh nến: rèm nhung, cột xoắn, đèn chùm; khung chạm vỏ sò) và **Indochine** (biệt thự tường vàng, cửa chớp xanh, gạch bông, quạt trần; khung gỗ mây tre, bông sen), cùng ở `rooms.css`. Cảnh nền là ảnh tĩnh chụp từ thành phần gốc rồi tô lại; thành phần dùng ảnh người khác thì không lấy. Mỗi giao diện là một dòng trong `frontend/scripts/gallery/specs.mjs`; `build.mjs` sinh `public/looks/g-*.css`, tự chỉnh tương phản và dừng nếu không đạt. CSS chỉ tải khi chọn, nên app không nặng thêm. Nơi chọn thành phòng trưng bày: 12 kệ theo chủ đề, nút nhảy tới kệ, tìm không dấu, ảnh chụp thật từng giao diện. Luật FE-A24 và FE-A25 canh. Sửa kèm: bảng Tùy chỉnh trên máy tính từng dài quá màn hình khi danh sách âm thanh về muộn, nay tự cuộn.

## Origin
- **Draft:** `wiki/sources/draft/231226-theme-worlds-fe.md`
- **Commit:** _(filled by verify-before-commit)_
- **Date promoted:** _(filled by verify-before-commit)_
