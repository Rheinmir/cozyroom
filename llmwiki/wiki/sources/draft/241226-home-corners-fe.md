---
type: draft
title: Trang chủ gom chức năng vào bốn khung của căn phòng
status: implemented
tags: [frontend, home, theme]
timestamp: 2026-12-24
---

# 241226-home-corners-fe
**Type:** draft
**Status:** implemented, đã lên web 24/12/2026; căn phòng 25/12/2026.

## Origin
- **Yêu cầu của chủ nhà:** lịch sử trò chuyện 25/12/2026: "biến nook thành từng công trình thật ấn vào mới show bộ thẻ", "dựng góc phòng"; 24/12/2026: "gom mấy cái bức tranh lại thành 1 dạng wrapper", "cứ bung hết ra như này mai mốt thêm chức năng làm gì đủ hiểu ko", "thêm theme modernism".

## Bốn khung
| Khung | Dành cho | Cửa bên trong |
|---|---|---|
| Nook | nghe, xem, đọc | Nhạc, Phim, Sách, Truyện tranh |
| Window | tin bên ngoài | Nhật Báo, GitHub, arXiv, Top 10 |
| Desk | viết, hỏi | Ghi chú, Form, Trợ lý AI |
| Cabinet | máy móc | Hệ thống |

Từ 25/12/2026 trang chủ là bức tranh một căn phòng; bốn khung thành bốn góc của phòng (chủ nhà: "dựng góc phòng"). Bấm một góc thì tranh phóng lại gần và thẻ của góc đó hiện ra; góc đang mở nằm trong địa chỉ (`/?goc=nook`) nên Quay lại đóng nó, và từ một phòng quay về thì nó vẫn mở. Chức năng mới là một thẻ nữa trong góc hợp với nó, khai ở `PLACES` trong `frontend/src/shell/rooms.ts`; trang chủ không dài ra.

- Tranh: `frontend/src/pages/hub/room-{day,night,dune}.webp`, vẽ bằng `frontend/scripts/room-art/make.sh`. Vị trí bảng tên và vùng bấm: `SPOTS` trong `frontend/src/pages/hub/room.ts`.
- Bảng thẻ: `Sheet` với `side`, ngoại lệ thứ ba của FE-A20.

## Canh
- FE-A26 trong `frontend/RULES.md`: bốn bảng tên nguyên vẹn và bấm được, chất chín thẻ vào một góc mà trang chủ vẫn một màn hình. Đo trên 6 giao diện x 5 cỡ màn hình.
- FE-A21, FE-A25 đo tranh, bảng tên và thẻ ở mọi giao diện.

## Giao diện Modernism
Khoá `modernism`, tổng cộng 119 giao diện. Nơi phải khai một giao diện mới: [[231226-theme-worlds-fe]].

### Thêm ngày 25/12/2026: thẻ của chủ nhà
- Dưới các thẻ của mỗi góc có nút "Thêm mới"; góc nào đã có thẻ tự thêm thì có thêm nút "Sửa thẻ".
- `frontend/src/links/`: `links.ts` (dữ liệu), `LinkTile.tsx` (thẻ), `LinkEditor.tsx` (khung nhập), `picture.ts` (làm nhỏ ảnh, chọn màu nền). Dịch vụ: `forms/links.go`. Luật FE-A29.

## 25/12/2026: mỗi giao diện một căn nhà
Bốn bức chung được thay bằng 120 bức riêng, vẽ bằng `frontend/scripts/room-art/rooms.sh` từ bảng `rooms.mjs`. Luật và phép kiểm: FE-A30.

Đổi giao diện: nền, khung và căn nhà đổi trong cùng một khung hình (`ready()` và `put()` trong `frontend/src/theme.ts`). Luật và phép kiểm: FE-A31.

## 25/12/2026: một giao diện cho mọi app trong nhà
Cookie `home_look` trên tên miền chung nói đang mặc giao diện nào và theo số báo ngày nào; app nào trong nhà cũng đọc và ghi nó. Luật và phép kiểm: FE-A32.

## 25/12/2026: rê chuột vào một góc
Đồ vật của góc có viền, thẻ nở từ bảng tên ra chỗ trống bên cạnh; thẻ và đồ vật của nó sáng cùng lúc. Viền lấy từ mô hình căn nhà (`frontend/scripts/room-art/things.sh`). Luật và phép kiểm: FE-A33.
