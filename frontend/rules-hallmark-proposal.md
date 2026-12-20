# Đề xuất thay thế skill global `hallmark` (bản nháp, chưa áp dụng)

Trạng thái: **DRAFT**. Chưa đụng vào `~/.agents/skills/hallmark/` hay `~/.claude/skills/`. Chủ nhà quyết định có đưa vào dùng global hay không.
Ngày: 2026-12-21 · Nguồn bằng chứng: `frontend/audit/2026-12-20/rules-audit.md` (audit 953 luật cũ) và `frontend/audit/2026-12-20/summary.md` (số đo bản đang chạy).

## 1. Vì sao phải thay

Theo audit, `hallmark` có 403 luật. Chỉ 78 luật (19%) đo được và gắn với kết quả cho người dùng. 318 luật (79%) là khẩu vị, và 7 luật bị chính các sự cố tuần này phủ định:

- **"Xong" của hallmark là do agent tự chấm.** Cổng hoàn thành gồm slop test 58/58 và 6 trục self-critique ≥ 3 (RULE-01, W11). SKILL.md tự ghi phần này là "agent tự chấm theo rubric, không phải runtime-enforced". UICrit đo được rằng chỉ 13% lời phê UI của model là đúng, nên cổng này không chứng minh được gì.
- **Không có luật nào về chi phí runtime:** số DOM node, long task, số request, kích thước bundle. Sự cố app treo vì mỗi dòng (2.938 dòng) tự gọi `/api/v1/playlists` lọt qua mọi gate của hallmark. Tab Tracks 64.913 node và long task 0,6 s cũng vậy.
- **Không có luật nào nói overlay đã đóng phải vô hại.** Recipe modal đóng bằng "opacity → 0", và nhiều skill khuyên "animate only transform and opacity". Lớp `opacity:0` vẫn nhận click chính là sự cố overlay now-playing tuần này.
- **Các luật khẩu vị mâu thuẫn nhau giữa các skill**: em-dash bị bắt buộc ở chỗ này và bị cấm ở chỗ khác; Instrument Serif vừa là font mục tiêu vừa là font bị cấm; khung cửa sổ giả bị bắt buộc ở minimalist-ui và bị cấm ở hallmark. Luật mâu thuẫn nhau thì không thể dùng làm cổng.

Hướng thay: hallmark chuyển từ "sàn thẩm mỹ" sang **sàn đo được**. Mọi UI vẫn đứng trên nó, nhưng "xong" được định nghĩa bằng số đo và ảnh có người duyệt. Phần thẩm mỹ chuyển thành các "style pack" tuỳ chọn.

## 2. Bản SKILL.md đề xuất (nội dung thay thế)

```markdown
---
name: hallmark
description: "Sàn frontend mặc định: mọi việc chạm UI (build, audit, redesign, refactor) phải qua các cổng ĐO ĐƯỢC — hiệu năng (DOM, long task, request, bundle), an toàn tương tác (không lớp vô hình chặn click, overlay đóng phải inert), kỷ luật fetch dữ liệu, truy cập (tương phản, focus, vùng chạm), PWA/iOS, i18n, và diff ảnh có người duyệt. Luật nào cũng có lý do nghiệp vụ + ngưỡng + check. Thẩm mỹ là style pack tuỳ chọn, không phải cổng. Gọi khi: 'thiết kế', 'giao diện', 'làm UI', 'redesign', 'audit UI', 'refactor frontend', 'sao trang chậm/đơ/bấm không ăn'."
version: 2.0.0-draft
---

## WHAT

### Purpose
Giúp mọi thay đổi UI giữ được những gì người dùng thật cảm nhận: mở nhanh, bấm là ăn, không đơ, đọc được, đúng dữ liệu. Bằng chứng hoàn thành là số đo và ảnh diff đã có người xem. Lời agent tự chấm không được tính.

### Non-goals
- Không chấm thẩm mỹ. Không có "slop test" làm cổng.
- Không vẽ chart/diagram (chuyển sang skill `diagram`).
- Không xoá file/route/component khi chưa được xác nhận (giữ nguyên RULE-10..13 cũ).

### Input / Output
| | Field | Ý nghĩa |
|---|---|---|
| In | `RULES.md` của dự án (nếu có) | luật của dự án; thắng luật mặc định của skill khi mâu thuẫn |
| In | `fe-budgets.json` (nếu có) | nguồn số duy nhất của ngưỡng |
| Out | thay đổi code + output check (trước/sau) | "xong" = không có fail mới so với ratchet |
| Out | ảnh diff trước/sau của các route bị chạm | người xem, không phải agent |

### Rules
- RULE-01 (MUST): Luật nào cũng có đủ 4 phần: lý do nghiệp vụ (ai, máy nào, hỏng gì), metric, ngưỡng, check. Thiếu lý do thì luật đó vào style pack.
- RULE-02 (MUST): Trước khi sửa UI, chạy check của dự án (hoặc `templates/fe-check.mjs`) để lấy số baseline. Sau khi sửa, chạy lại. Báo cáo phải kèm cả hai số.
- RULE-03 (MUST): Không có fail mới, và không lỗi đã biết nào tệ hơn (ratchet).
- RULE-04 (MUST): Danh sách có thể vượt 100 phần tử phải windowing hoặc phân trang. Component render theo từng dòng không tự fetch và không gắn listener lên document/window.
- RULE-05 (MUST): Overlay/drawer/sheet/dialog khi đóng phải unmount hoặc `inert` + `visibility:hidden`. `opacity:0` một mình không đủ. Check: lưới `elementFromPoint` không trúng phần tử nào có opacity hiệu dụng < 0,05.
- RULE-06 (MUST): Dữ liệu dùng chung lấy qua một query cache chung. Một lần tải trang không gọi trùng cùng một GET. Không gửi request ghi khi người dùng chưa thao tác.
- RULE-07 (MUST): Ghép hai danh sách từ server theo khoá, không theo vị trí, và có test cho trường hợp lệch độ dài và lệch thứ tự.
- RULE-08 (MUST): Tương phản WCAG AA ở mọi theme mà app hỗ trợ. Màu lấy từ token (đây là RULE-03 cũ, giữ lại vì nó có lý do đo được: màu viết cứng làm vỡ theme khác). Focus phải nhìn thấy được. Vùng chạm ≥ 24 px (fail) và ≥ 44 px (warn) trên mobile. Ô nhập ≥ 16 px trên iOS.
- RULE-09 (MUST): Không tràn ngang ở 320/375/390/414/768 px (RULE-05 cũ, giữ lại vì đo được).
- RULE-10 (MUST): Không bịa số liệu hay nội dung (RULE-02 cũ, giữ nguyên).
- RULE-11 (MUST): Ảnh diff vượt ngưỡng thì phải có người xem trước khi merge/deploy. Agent không tự duyệt ảnh. Agent không được viết điểm tự chấm vào báo cáo như thể đó là bằng chứng.
- RULE-12 (MUST): Mỗi bug UI được sửa phải kèm một check sẽ đỏ nếu bug quay lại.
- RULE-13..16 (MUST): Safety rail giữ nguyên RULE-10..13 cũ (không xoá file khi chưa xác nhận, sửa tại chỗ, không chép nguyên văn tài liệu, nói trước file sẽ sửa).

### Ngưỡng mặc định (khi dự án chưa có fe-budgets.json)
| Metric | Ngưỡng | Nguồn |
|---|---|---|
| DOM node / route | ≤ 3.000 (mục tiêu 1.400) | Lighthouse DOM size |
| Long task lớn nhất khi tải | ≤ 200 ms | INP "good" |
| TBT khi tải | ≤ 300 ms (mục tiêu 200) | Lighthouse |
| Request API khi tải | ≤ 25, GET trùng = 0 | sự cố request storm |
| JS lần đầu (gzip) | ≤ 350 KB | ngân sách dự án; xem lại theo thiết bị thật |
| LCP / CLS | ≤ 2,5 s / ≤ 0,1 | Core Web Vitals "good" |
| JS/CSS được nén ở origin | 100% | — |
| Lớp vô hình chặn click | 0 | sự cố overlay |
| Tương phản | WCAG AA | WCAG 1.4.3 |
| Vùng chạm | ≥ 24 px fail, ≥ 44 px warn | WCAG 2.5.8 / Apple HIG |

### Failure boundaries
- Dự án không chạy được browser headless thì báo `partial`, nêu rõ metric nào chưa đo. Không thay số đo bằng nhận xét của agent.
- Brief chỉ nói về thẩm mỹ ("đẹp hơn", "premium hơn") thì làm theo style pack, nhưng vẫn phải qua mọi cổng đo được. Báo cáo ghi rõ phần thẩm mỹ chưa được kiểm chứng.

## HOW
| Step | Type | Action | Exit |
|---|---|---|---|
| W01 | deterministic | Đọc `RULES.md` + `fe-budgets.json` của dự án; nếu không có thì dùng bảng mặc định | ngưỡng |
| W02 | deterministic | Chạy check, lưu baseline (số + ảnh) | baseline |
| W03 | judgment | Thiết kế/sửa: nếu brief có phần thẩm mỹ, nạp style pack được chọn | thay đổi code |
| W04 | deterministic | Chạy lại check với `--ratchet` và `--compare` | fail mới = 0 |
| W05 | effect | Báo cáo: bảng số trước/sau, đường dẫn ảnh diff cần người xem, danh sách luật `[cần viết]` bị chạm | handoff |

### Style packs (tuỳ chọn, KHÔNG phải cổng)
`references/style/` chứa toàn bộ nội dung thẩm mỹ cũ: macrostructures, themes, genres, typography, color, motion, microinteractions, hero-enrichment, custom-craft, slop-test (đổi tên thành "style checklist"), variety memory, study, preview 6 bullet. Chỉ nạp khi brief có yêu cầu thẩm mỹ. Kết quả của style pack là gợi ý, không phải cổng.
```

## 3. Bảng chuyển đổi từ hallmark 1.1 sang bản đề xuất

| hallmark 1.1 | Đề xuất | Lý do |
|---|---|---|
| RULE-01 pre-emit self-critique 6 trục (cổng) | Bỏ khỏi cổng. Còn là gợi ý trong style pack | AI tự chấm, UICrit 13% |
| RULE-02 honest copy | Giữ (RULE-10) | Có hậu quả thật: dữ liệu bịa làm người dùng hiểu sai |
| RULE-03 locked tokens | Giữ, gắn vào tương phản ở mọi theme (RULE-08) | Lỗi thật: `#fff` cứng làm Spinner biến mất ở theme sáng |
| RULE-04 cấm chrome vẽ lại | Chuyển sang style pack | Khẩu vị |
| RULE-05 mobile 320–768 | Giữ (RULE-09), máy kiểm `scrollWidth` | Đo được |
| RULE-06 cấm italic header | Chuyển sang style pack | "AI tell" là khẩu vị |
| RULE-07 4 checkpoint frontend-design | Chuyển sang style pack | Khẩu vị |
| RULE-08 variety memory | Chuyển sang style pack | Với app dùng hằng ngày, giữ nhất quán quan trọng hơn đổi mới |
| RULE-09 chart sang `diagram` | Giữ ở Non-goals | Định tuyến, không phải luật |
| RULE-10..13 safety rail | Giữ nguyên | Tránh mất code |
| Slop test 58 gate (W11) | Bỏ khỏi cổng. Thành "style checklist" tuỳ chọn | Agent tự chấm, không đo được |
| Preview 6 bullet + CTA "lock the system" | Style pack | Thủ tục thẩm mỹ |
| `design.md` khoá hệ | Giữ như tài liệu token. Ngưỡng nằm ở `fe-budgets.json` | Token có lý do (theme); còn lại tuỳ chọn |
| (không có) | Thêm RULE-02..07, RULE-11, RULE-12 | Bao đúng 3 sự cố tuần này và các lỗi đo được |

## 4. Cách áp dụng nếu chủ nhà đồng ý

1. Sao lưu `~/.agents/skills/hallmark/` thành `hallmark-v1/` (không xoá).
2. Thay `SKILL.md` bằng khối ở mục 2. Chuyển `references/*` thẩm mỹ vào `references/style/`.
3. Thêm `templates/fe-check.mjs` và `templates/fe-budgets.json`, chép từ `frontend/scripts/` của cozyroom và bỏ phần route riêng (route table thành tham số).
4. Cập nhật các skill tham chiếu tới slop test / 58 gate làm cổng (`design-prim`, `prd-grade-fe`, `propose` mục "fill design default từ hallmark") để chúng dùng cổng đo được.
5. Chạy thử trên một dự án khác cozyroom trước khi bật cho mọi dự án.

## 5. Rủi ro

- Các dự án landing page/marketing thật sự cần phần thẩm mỹ, nên style pack phải còn đầy đủ. Đề xuất này chỉ hạ nó khỏi vị trí cổng, không xoá.
- Check headless trên Chromium không thay được kiểm tay trên iPhone (safe-area, audio nền, WebKit). Các luật đó phải ghi rõ là `[tay]`.
- Ngưỡng mặc định là điểm xuất phát. Mỗi dự án phải tự hiệu chỉnh bằng số đo của chính nó (FE-R01).
