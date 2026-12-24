---
type: draft
title: Trang chủ gom chức năng vào bốn khung của căn phòng
status: implemented
tags: [frontend, home, theme]
timestamp: 2026-12-24
---

# 241226-home-corners-fe
**Type:** draft
**Status:** implemented, đã lên web 24/12/2026.

## Origin
- **Yêu cầu của chủ nhà:** lịch sử trò chuyện 24/12/2026: "gom mấy cái bức tranh lại thành 1 dạng wrapper", "cứ bung hết ra như này mai mốt thêm chức năng làm gì đủ hiểu ko", "thêm theme modernism".

## Bốn khung
| Khung | Dành cho | Cửa bên trong |
|---|---|---|
| Nook | nghe, xem, đọc | Nhạc, Phim, Sách, Truyện tranh |
| Window | tin bên ngoài | Nhật Báo, GitHub, arXiv, Top 10 |
| Desk | viết, hỏi | Ghi chú, Form, Trợ lý AI |
| Cabinet | máy móc | Hệ thống |

Khung là lớp mỏng có tên; mỗi cửa là một thẻ riêng mang viền của giao diện (chủ nhà, 25/12/2026: "thẻ từng mục cũ vẫn đẹp hơn"). Chức năng mới là một cửa nữa trong khung hợp với nó, khai ở `PLACES` trong `frontend/src/shell/rooms.ts`. Quá số cửa khung nhận (`holds`) thì cửa cuối ghi "+N" và mở bảng đủ các cửa. Trang chủ vì vậy không dài ra.

## Canh
- FE-A26 trong `frontend/RULES.md`: chất đầy cửa mà khung vẫn giữ chiều cao, mọi cửa ≥ 44 px và thấy tên. Đo trên 6 giao diện x 5 cỡ màn hình.
- FE-A25 đo tên khung và tên cửa ở mọi giao diện.

## Giao diện Modernism
Khoá `modernism`, tổng cộng 119 giao diện. Nơi phải khai một giao diện mới: [[231226-theme-worlds-fe]].
