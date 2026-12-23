---
type: draft
title: Refactor frontend theo luật đo được (RULES.md + fe-check)
status: proposed
tags: [frontend, refactor, performance, accessibility, rules, fe]
timestamp: 2026-12-21
task:
---

# 211226-fe-refactor-fe
**Type:** draft
**Status:** proposed
**Tags:** frontend, refactor, performance, accessibility, rules, fe
**Proposed:** 2026-12-21
**Nhánh:** `kiluz/fe-refactor` (worktree `C:\Users\olive\orca\cozyroom-fe`), đi từ `kiluz/release-1128` cộng bộ UI B/W chưa commit (commit baseline `0bd3cc5`)
**Sequence diagram:** chưa render. Mục `## Render brief` ở cuối đủ để render `llmwiki/html/211226-fe-refactor-fe-seq.html` (việc render có thể giao cho CLI rẻ theo `propose` bước 7).

## What
Refactor toàn bộ frontend theo từng bước nhỏ. Mỗi thay đổi phải truy về một luật trong `frontend/RULES.md`, và mỗi luật có lý do nghiệp vụ, ngưỡng và check máy (`frontend/scripts/fe-check.mjs`). Thứ tự làm: luật và check trước, rồi sửa những gì check báo đỏ theo mức ảnh hưởng tới gia đình (nặng nhất trước), cuối cùng mới tới refactor cấu trúc như tách `index.css`. Không viết lại toàn bộ một lần.

## Context
- **Luật mới và bằng chứng** (đã commit trong nhánh này): `frontend/RULES.md` có 47 luật. Ngưỡng nằm trong `frontend/scripts/fe-budgets.json`. Số đo baseline ở `frontend/audit/2026-12-20/summary.md` và `results.json`. Audit 953 luật cũ ở `frontend/audit/2026-12-20/rules-audit.md`: 17,5% đo được, 77,1% là khẩu vị, 5,4% bị số đo hoặc bug phủ định.
- **Ba bug tuần này** là lý do có các luật S/D. (1) Mỗi dòng Tracks gắn một FavoritePill tự fetch: fix `2cfd9ad`, wiki [[FavoritePlaylistPill]]. (2) Overlay now-playing đóng nhưng vẫn nhận click: fix `4759d64`, wiki [[NowPlayingUI]]. (3) Bản dịch lyrics ghép theo chỉ số dòng: fix `161963a`, wiki [[LyricsAutoTranslate]]. fe-check đã được chạy trên build của `161963a` và bắt lại được bug 1 (2.938 request `/api/v1/playlists`) lẫn bug 2 (18 điểm bị lớp vô hình chặn): `frontend/audit/2026-12-20/detector-validation-161963a/`.
- **Bố cục frontend:** [[frontend-component-map]] (map component). URL theo [[UrlPathStandard]] (`routes.ts` là nguồn duy nhất). Mobile theo [[MobileUI]]. i18n theo [[I18n]]. Service worker: [[SW blank page postmortem]]. Audio nền iOS: [[AudioReliability]].
- **Hạ tầng liên quan** ([[K3s infra topology]], `sources/draft/180726-stream-observability-infra.md`): frontend chạy 3 replica. Đo ngày 2026-12-21 thấy pod `frontend-766f7b8bc7-4v4nn` trên node `rhein-k8s-s2-2698bv3-k620-8-128` trả bundle 2,1 MB trong 23–50 s, trong khi hai pod trên node chính chỉ mất khoảng 1 ms. Qua `https://music.giatbh.io.vn`, 6/12 lần tải bundle mất 26–48 s.
- **Backend đang được viết lại bằng Rust song song** (nhánh `kiluz/rust-backend`, cùng hợp đồng HTTP). Frontend phải chạy với cả hai backend.
- **Tài liệu đang mâu thuẫn**, sẽ sửa ở T10: PRODUCT.md ghi "sole user is the owner" và "accessibility not a compliance target", trong khi thực tế người dùng là cả gia đình. [[MobileUI]] ghi breakpoint 640 px, còn DESIGN.md và PRODUCT.md ghi 900 px. [[NowPlayingUI]] ghi `registerType: 'prompt'`, còn code dùng `autoUpdate`.

## Global constraints
Mọi task đều mang theo các ràng buộc sau:
- **Chỉ sửa frontend.** PRODUCT.md: "Frontend changes must stay scoped to `frontend/src` and must not require backend/DB/infra changes to ship." Ngoại lệ duy nhất là `nginx.conf` và `Dockerfile.frontend`, vì đây là container frontend (T2).
- **Không đụng database.** CLAUDE.md: "TUYỆT ĐỐI KHÔNG ĐƯỢC ĐỤNG VÀO DATABASE".
- **Không đổi hợp đồng HTTP** (FE-R04): không thêm, bỏ hay đổi endpoint, query param, header hoặc dạng JSON mà frontend đang gọi.
- **Cổng trước merge mỗi task:** `node frontend/scripts/fe-check.mjs --ratchet frontend/scripts/fe-known-failures.json` không có fail mới. Mọi ảnh `--compare` lệch > 1% phải được người xem. Build trong Docker (`docker build --target builder -f Dockerfile.frontend .`) phải pass. `tsc --noEmit` không được có thêm lỗi; baseline có 1 lỗi có sẵn ở `TrendingChartMode.tsx:596`.
- **Trước khi refactor, rename hay move bất kỳ thứ gì trong `frontend/src/`:** chạy skill `frontend-index` (CLAUDE.md). Khi sửa file dùng chung (`AppRoutes.tsx`, `Sidebar.tsx`, `PlayerContext.tsx`, `api.ts`, `index.css`): chạy `impact-check` rồi `safe-change`.
- **Không viết lại toàn bộ một lần.** Mỗi task là một PR nhỏ, deploy được độc lập, và revert được độc lập.
- **Bằng chứng hoàn thành là số đo và ảnh có người xem** (FE-V02). AI tự chấm không tính.
- Commit bằng Windows git với `-c user.name=rheinmir -c user.email=rheinmir@gmail.com`, kết thúc message bằng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Non-goals
- Không đổi nhận diện thị giác (bộ B/W, font, layout). Thay đổi nhìn thấy được chỉ được phép khi một luật đòi hỏi (ví dụ tương phản FE-A01), và phải qua FE-V01.
- Không thêm tính năng mới.
- Không đổi framework (vẫn React 18, Vite, react-query, react-router 6). Không đưa vào Tailwind hay CSS-in-JS.
- Không sửa backend Go hay Rust, không sửa k8s manifest. Việc pod chậm trên node s2 thuộc hạ tầng, chỉ được nêu thành câu hỏi (Assumptions).
- Không deploy trong SPEC này. Deploy từng task theo quy trình `deploy-k8s-frontend` sau khi chủ nhà duyệt.
- Không sửa skill global. `frontend/rules-hallmark-proposal.md` chỉ là đề xuất.

## Approaches
**A. Cổng trước, sửa theo tác động, cấu trúc sau** (CHỌN)
Luật và check có trước (đã xong T0). Sau đó mỗi task sửa một nhóm vi phạm, xếp theo mức gia đình bị ảnh hưởng. Tách CSS và component đi sau cùng, khi diff ảnh và ratchet đã đủ để bảo vệ.
- Ưu điểm: Mỗi bước có số trước/sau, nên biết chắc bước đó có ích. Phần nặng nhất (trắng trang 20–30 s, Tracks đơ 0,6 s) được sửa sớm. Rủi ro hồi quy được ratchet và diff ảnh chặn.
- Nhược điểm: Kéo dài nhiều PR. Trong thời gian đó `index.css` vẫn lộn xộn.

**B. Viết lại frontend từ đầu** (hệ design mới, component library mới)
- Ưu điểm: Code sạch ngay.
- Nhược điểm: Big-bang, điều đã bị loại từ đầu. Mất hành vi đã sửa qua nhiều sự cố (audio iOS, gapless, SW). Không có baseline để so. Rủi ro hồi quy cao nhất, trong khi backend cũng đang được viết lại song song.

**C. Cấu trúc trước** (tách `index.css` và tổ chức lại component, rồi mới tới hiệu năng)
- Ưu điểm: Các sửa đổi sau dễ làm hơn.
- Nhược điểm: Gia đình không nhận được gì trong nhiều tuần. Tách 5.974 dòng CSS khi chưa có diff ảnh là rủi ro vỡ giao diện lớn nhất. Coverage cho thấy 56% byte CSS không khớp phần tử nào trên các route đã đo, nhưng trạng thái hover/open chưa được đo hết, nên xoá theo coverage lúc này là đoán.

**Chọn A**, vì đây là phương án duy nhất mà mỗi bước có số đo chứng minh giá trị, đúng nguyên tắc "mọi quyết định có lý do nghiệp vụ" của chủ nhà, và cho phép sửa lỗi nặng nhất trước.

## Plan
Pha 0: luật và check
- [x] **T0** — `frontend/RULES.md`, `fe-check.mjs`, `fe-budgets.json`, baseline `frontend/audit/2026-12-20/`, `fe-known-failures.json`, đề xuất hallmark. Truy vết: FE-R01, FE-R02, FE-R03.
- [ ] **T1** — Viết các check còn `[cần viết]`, gồm `frontend/scripts/fe-static.mjs` và mở rộng fe-check:
  - `fe-static.mjs`: component trong `.map()` không fetch hay gắn listener (FE-D07); số chữ JSX viết cứng (FE-I04); số màu literal trong CSS (FE-A06); selector `opacity:0` thiếu `visibility`/`pointer-events` (FE-S02); `runtimeCaching` chỉ khớp endpoint đọc (FE-M05); `position:fixed` + `bottom:0` thiếu `safe-area-inset` (FE-M03); chạy mọi `*.check.ts` (FE-D06).
  - fe-check: luồng mở/đóng queue panel, RadialNav, FavoritePill dropdown và dialog (FE-S02); Esc và trả focus (FE-S03); bước cuộn Tracks (FE-P13); chế độ `--sw` (FE-M04); khổ 320 px (FE-M02).

Pha 1: sửa theo tác động (nặng nhất trước)
- [ ] **T2** — Bật gzip cho JS/CSS/JSON/SVG trong `nginx.conf` của container frontend. Truy vết: FE-P12, giảm FE-P11 và FE-P07. Lý do: 17–33% số lần mở app phải chờ 21–32 s vì bundle 2,1 MB đi qua pod chậm, và gzip giảm số byte chở đi khoảng 3,3 lần.
- [ ] **T3** — Windowing cho Tracks, rồi tới Albums và Artists. Truy vết: FE-P13, FE-P01, FE-P02, FE-P03. Lý do: mỗi lần mở Tracks, main thread bị chặn 0,58–0,71 s.
- [ ] **T4** — Kỷ luật dữ liệu: `/api/v1/playlists` dùng chung một query; lyrics không fetch 2 lần; trending `history` không gọi trùng; không gửi `POST /lastfm/now-playing` khi chỉ khôi phục bài đang dừng (chờ câu trả lời Q2). Truy vết: FE-D01, FE-D04, FE-D07.
- [ ] **T5** — Tách code theo route (`React.lazy` cho các trang dùng recharts, react-pdf, hls.js, react-markdown, TrendingChartMode). Truy vết: FE-P05; với trending còn có FE-P02 và FE-P03. Lý do: mỗi trang hiện tải 644 KB gzip nhưng chỉ chạy 15–23% số code đó.
- [ ] **T6** — Truy cập và ngôn ngữ: token màu cho `.lang-opt`, `.lang-sep`, `.player-hint`, `.ebook-card-meta`, `.no-cover`, chữ trên nền màu bìa trong NPO; vùng chạm của nút lọc Comics và nút AI; `<html lang>` đồng bộ với i18n. Truy vết: FE-A01, FE-A04, FE-A06, FE-I03.
- [ ] **T7** — Sửa mọi overlay mà T1 phát hiện chưa inert, và dừng animation vô hạn khi app đứng yên. Truy vết: FE-S02, FE-S03, FE-P10.

Pha 2: cấu trúc
- [ ] **T8** — Tách `index.css` (5.974 dòng) thành CSS theo component/route, import từ chính component đó. Xoá CSS chết chỉ khi coverage hợp nhất (sau khi T1 đã đo thêm các trạng thái open/hover) xác nhận không dùng và diff ảnh ≤ 1%. Truy vết: FE-P06, FE-V01, FE-A06.
- [ ] **T9** — Gom các `fetch(` rải rác (58 chỗ, 24 trong `api.ts`) về hook react-query theo domain, giữ nguyên URL. Truy vết: FE-D01, FE-R04.
- [ ] **T10** — Đồng bộ tài liệu: PRODUCT.md (người dùng là gia đình, mục tiêu a11y), [[MobileUI]] (breakpoint), [[NowPlayingUI]] (`registerType`), DESIGN.md (trỏ về RULES.md, phần khẩu vị thành Phụ lục A). Thêm wiki concept cho RULES sau khi commit. Truy vết: FE-R05.

## Requirements (FR)
- **FR-001**: Hệ thống PHẢI có `fe-check.mjs` đo được 15 route × 2 viewport và thoát mã 1 khi vượt một ngưỡng `fail` trong `fe-budgets.json` (T0, xong).
- **FR-002**: Hệ thống PHẢI có chế độ ratchet, trong đó lỗi đã biết chỉ qua được khi số đo không tăng (T0, xong).
- **FR-003**: Hệ thống PHẢI kiểm tĩnh được FE-D07, FE-I04, FE-A06 (literal), FE-S02 (CSS), FE-M05, FE-M03, FE-D06 (T1).
- **FR-004**: fe-check PHẢI mở và đóng mọi overlay chính, rồi kiểm bẫy click và focus sau khi đóng (T1).
- **FR-005**: Container frontend PHẢI trả JS/CSS đã nén gzip (T2).
- **FR-006**: Danh sách Tracks, Albums và Artists PHẢI chỉ render những dòng đang hiện cộng vùng đệm, trong khi tìm kiếm, lọc, Play và FavoritePill vẫn hoạt động như cũ (T3).
- **FR-007**: Một lần mở trang PHẢI không gọi trùng cùng GET, và PHẢI không gửi request ghi khi người dùng chưa thao tác (T4).
- **FR-008**: Các trang dùng thư viện nặng PHẢI được tải theo route, và trang nhạc PHẢI không tải code của các trang đó (T5).
- **FR-009**: Chữ PHẢI đạt WCAG AA ở cả ba theme, vùng chạm PHẢI ≥ 24 px, và `<html lang>` PHẢI theo ngôn ngữ đang chọn (T6).
- **FR-010**: Mọi overlay đã đóng PHẢI unmount hoặc `inert`, và Esc PHẢI trả focus về nút đã mở (T7).
- **FR-011**: CSS PHẢI nằm cạnh component dùng nó, và không còn một file CSS toàn cục gần 6.000 dòng (T8).
- **FR-012**: Mọi request dữ liệu PHẢI đi qua hook dùng chung, với cùng URL, method và dạng JSON như hiện tại (T9).
- **FR-013**: Tài liệu PHẢI hết mâu thuẫn về người dùng, breakpoint và `registerType` (T10).

## Success criteria (SC)
Đo theo trải nghiệm của gia đình. Bằng chứng máy ghi trong ngoặc.
- **SC-001**: Mở app sau một lần deploy: trang có nội dung trong ≤ 3 s ở ít nhất 95% số lần mở. Baseline: 5–10/30 lần tải mất 21–32 s, các lần còn lại 0,4–2,7 s. (FE-P07, FE-P11 qua 3 lần chạy fe-check liên tiếp. Đạt mức 95% cần cả T2 lẫn câu trả lời Q1.)
- **SC-002**: Mở tab Bài hát (khoảng 2.900 bài) rồi bấm Play ngay: bài phát không bị khựng, app không đơ quá 200 ms. Baseline: app đơ 0,58–0,71 s mỗi lần mở, tổng thời gian chặn 0,8–1,25 s. (FE-P02 ≤ 200 ms, FE-P03 ≤ 300 ms, FE-P01 ≤ 3.000 node; baseline 64.913 node.)
- **SC-003**: Cuộn từ đầu tới cuối danh sách Bài hát mà không giật. Baseline: chưa đo (check có từ T1). (Long task khi cuộn ≤ 200 ms.)
- **SC-004**: Mở một trang không làm app gửi lặp cùng một yêu cầu, và Last.fm không báo "đang nghe" khi chưa ai bấm Play. Baseline: trang playlists gọi `/api/v1/playlists` 2–9 lần tuỳ lần đo; lyrics 2 lần; trending `history` lặp 5 lần; `POST /lastfm/now-playing` gửi ngay khi tải. (FE-D01 = 0, FE-D04 = 0.)
- **SC-005**: Dữ liệu JS mỗi người phải tải lại sau mỗi lần deploy giảm ít nhất 45%, từ 644 KB xuống ≤ 350 KB gzip với trang nhạc. (FE-P05.)
- **SC-006**: Mọi chữ đọc được ở cả ba theme, và mọi nút trên điện thoại đủ lớn để không bấm trượt. Baseline: 4–11 đoạn chữ không đạt tương phản mỗi trang trên desktop (0–6 trên mobile), theme sáng cũng lỗi; 9 nút nhỏ hơn 24 px (Comics, AI). (FE-A01, FE-A04, FE-A06 = 0.)
- **SC-007**: Sau khi đóng bất kỳ overlay, menu hay dialog nào, mọi nút trên trang vẫn bấm được ngay lần đầu. Baseline: NPO đạt (0 điểm bị chặn); các overlay khác chưa đo. (FE-S01 = 0 sau mọi luồng đóng của T1.)
- **SC-008**: Gia đình không thấy giao diện thay đổi ngoài ý muốn: mọi khác biệt so với bản đang chạy đều đã được chủ nhà xem. (FE-V01, ảnh tham chiếu 2026-12-20.)
- **SC-009**: Frontend chạy với backend Go và backend Rust mà không sửa dòng nào. (FE-R04: fe-check D01–D05 giống nhau khi `--base` trỏ vào từng backend.)

## Assumptions
- Người dùng là gia đình chủ nhà, dùng Chrome trên macOS và PWA trên iPhone. Mobile được đo bằng Chromium giả lập 390×844, không throttle CPU, vì Playwright WebKit chưa cài trên máy đo. `(default)`
- Ngưỡng JS là 350 KB gzip, chưa đối chiếu với đo thời gian mở thật trên iPhone của gia đình. `(default, find-out-later)`: hiệu chỉnh khi có số đo trên thiết bị thật.
- Windowing dùng `@tanstack/react-virtual` (thêm một dependency nhỏ, cùng hệ với react-query) thay vì tự viết. `(default)`
- CSS tách thành file `.css` thường cạnh component, import trực tiếp (Vite tự gom). Không dùng CSS Modules, để tránh phải đổi tên class trong JSX trong cùng PR. `(default)`
- Ảnh tham chiếu cho diff là bộ chụp ngày 2026-12-20, lưu local trong worktree (18 MB, đã gitignore). Dữ liệu thật thay đổi nên diff sẽ có nhiễu, và người xem quyết định. `(default)`
- Thứ tự T2 → T3 → T4 → T5 → T6 → T7 theo mức ảnh hưởng đo được. T1 chạy song song với T2/T3 vì T1 không đổi UI. `(default)`
- Q1 `[CẦN LÀM RÕ: Pod frontend trên node rhein-k8s-s2 trả bundle mất 23–50 s, và Cloudflare cũng route vào pod này. Anh muốn (a) ghim frontend về node chính bằng nodeAffinity hoặc giảm replica, (b) điều tra đường mạng giữa hai node, hay (c) để nguyên và chỉ dựa vào gzip (T2)? Đây là thay đổi hạ tầng ngoài phạm vi frontend, nhưng SC-001 không đạt được nếu không xử lý.]`
- Q2 `[CẦN LÀM RÕ: Khi mở app, nếu có bài đang dừng được khôi phục, app gửi "now playing" lên Last.fm dù chưa ai bấm Play. Đây là lỗi (sửa ở T4) hay hành vi anh muốn giữ?]`
- Q3 `[CẦN LÀM RÕ: Tương phản WCAG AA có là cổng bắt buộc (fail) không? Nếu có, một số chữ xám của bộ B/W, như nút Light/Warm/EN ở sidebar và chữ "Chọn bài hát để bắt đầu phát", sẽ phải sáng hơn và nhìn hơi khác bản hiện tại. Trong nhà có ai đọc kém hay dùng VoiceOver không?]`

## Agent Task Assignment
| Task | Agent (CLI) | Lý do chọn | Status |
|------|------|------|------|
| T0 Luật + check + baseline | Claude Code (opus) | Phải phán đoán luật nào có lý do nghiệp vụ và hiệu chỉnh check trên dữ liệu thật | done |
| T1 Check còn thiếu | Claude Code (sonnet) | Mở rộng script có sẵn theo mẫu rõ ràng; cần chạy thật trên localhost | pending |
| T2 gzip nginx | infra-engineer (Claude Code sonnet) | Đụng `nginx.conf` và container. Persona infra biết quy trình build/deploy và không được đụng mount DB | pending |
| T3 Windowing | music-engineer (Claude Code opus) | Đụng TracksPage, FavoritePill, PlayerContext (dùng chung). Phải giữ đúng hành vi Play, lọc, cuộn | pending |
| T4 Kỷ luật dữ liệu | music-engineer + social-engineer (Claude Code sonnet) | playlists/lyrics/trending thuộc hai domain. Sửa trong hook dùng chung | pending |
| T5 Code-split route | Claude Code (sonnet) | Sửa cơ học trong `AppRoutes.tsx`, nhưng là file dùng chung nên cần impact-check | pending |
| T6 A11y + lang | Claude Code (sonnet) | Sửa token CSS và attribute; diff ảnh do người xem | pending |
| T7 Overlay inert + animation | Claude Code (sonnet) | Làm theo lỗi mà check T1 báo | pending |
| T8 Tách index.css | OpenCode / CLI rẻ, Claude review | Phần lớn là chuyển khối CSS sang file mới; diff ảnh và coverage gác. Claude chỉ review | pending |
| T9 Gom fetch về hook | Claude Code (sonnet) | Phải giữ nguyên hợp đồng HTTP cho cả hai backend | pending |
| T10 Đồng bộ tài liệu | Claude Code (haiku) | Sửa văn bản theo danh sách mâu thuẫn đã có | pending |

## Affected
| File / Symbol | How it changes |
|---|---|
| `nginx.conf` | T2: thêm `gzip on` + `gzip_types` |
| `frontend/src/pages/TracksPage.tsx`, `AlbumsPage.tsx`, `ArtistsPage.tsx` | T3: windowing |
| `frontend/src/components/FavoritePill.tsx`, `LyricsView.tsx`, `PlayerContext.tsx`, `pages/PlaylistsPage.tsx`, `pages/TrendingChartMode.tsx` | T4: query dùng chung, bỏ fetch trùng, bỏ now-playing khi khôi phục |
| `frontend/src/AppRoutes.tsx` | T5: `React.lazy` + `Suspense` |
| `frontend/src/index.css`, `frontend/index.html`, `frontend/src/i18n/i18n.ts` | T6: token màu, `lang` |
| `frontend/src/components/PlayerBar.tsx`, `RadialNav.tsx`, `QueueList.tsx`, `DialogContext.tsx` | T7: inert/unmount, Esc |
| `frontend/src/index.css` → `frontend/src/**/*.css` | T8 |
| `frontend/src/api.ts` + các trang có `fetch(` | T9 |
| `PRODUCT.md`, `DESIGN.md`, wiki `MobileUI.md`, `NowPlayingUI.md` | T10 |

## Risks
- Windowing có thể làm vỡ khôi phục vị trí cuộn (`useScrollRestoration`), tìm bằng Ctrl+F trên trình duyệt, và dropdown của FavoritePill (nằm trong dòng sẽ bị unmount khi cuộn qua).
- Lazy route có thể gây màn hình trống ngắn khi chuyển trang lần đầu. Nếu service worker precache không chứa chunk mới thì chunk hỏng sau deploy (xem [[SW blank page postmortem]]); cần FE-M04 (T1) trước T5.
- Tách CSS có thể đổi thứ tự cascade, làm style của trang khác vỡ âm thầm. Diff ảnh là chốt chặn.
- Bỏ now-playing khi khôi phục có thể đổi hành vi mà chủ nhà đang dựa vào (Q2).
- Tương phản cao hơn làm đổi cảm giác của bộ B/W (Q3).

## Self-review
1. **Phủ yêu cầu:** Mỗi yêu cầu trong brief đều có task: luật (T0), check (T0/T1), sửa theo tác động (T2–T7), cấu trúc (T8/T9), tương thích hai backend (Global constraints, FR-012, SC-009), không big-bang (Approaches A, Global constraints).
2. **Placeholder:** Không còn TBD/TODO. Các check chưa viết đều đã mô tả cách viết trong T1.
3. **Truy vết:** Mỗi task ghi luật FE-xxx trong RULES.md, và mỗi SC có baseline lấy từ `frontend/audit/2026-12-20/`.

## Render brief
Mỗi task là một sequence. `legacy` = hành vi hiện tại, `add` = thêm/đổi, `block` = chặn/fail.
- **T2 gzip:** Browser → Cloudflare → cloudflared → Service frontend → Pod s2 (`legacy`: 2,1 MB raw, 23–50 s) → (`add`) nginx gzip 656 KB → cloudflared → Browser. Prose: chặng pod → cloudflared đi qua đường mạng chậm giữa hai node. Nén ở origin giảm số byte đi qua chặng đó khoảng 3,3 lần. Nguyên nhân gốc vẫn còn (Q1).
- **T3 windowing:** TracksPage → react-query `['tracks','all']` (`legacy`) → render 2.900 dòng (`block`: 64.913 node, task 0,58–0,71 s) → (`add`) virtualizer chỉ render khoảng 30 dòng + vùng đệm → người dùng cuộn → virtualizer thay dòng. Prose: dữ liệu vẫn tải một lần như cũ, chỉ phần render đổi.
- **T4 dữ liệu:** FavoritePill/PlaylistsPage → (`add`) `usePlaylists()` một query → một request. PlayerContext khôi phục bài → (`block`) không gửi now-playing → chỉ gửi khi `play` thật.
- **T5 code-split:** AppRoutes → (`add`) `React.lazy(AIStatsPage | TrendingPage | EbookReaderPage | VideoPlayerPage | AIAssistantPage)` → chunk riêng chỉ tải khi vào route.
- **T6–T7:** fe-check → trang → báo lỗi FE-A01/A04/S02 → sửa token, kích thước, `inert` → fe-check xanh → diff ảnh → người xem.
- **T8:** index.css → (`add`) `components/X.css` import trong `X.tsx` → coverage + diff ảnh gác từng bước chuyển.

## Notes
- [[FavoritePlaylistPill]] · [[NowPlayingUI]] · [[MobileUI]] · [[I18n]] · [[UrlPathStandard]] · [[frontend-component-map]] · [[SW blank page postmortem]] · [[AudioReliability]] · [[LyricsAutoTranslate]] · [[K3s infra topology]]
- Đề xuất thay skill hallmark: `frontend/rules-hallmark-proposal.md` (chưa áp dụng).
- 23/12/2026: chủ nhà chọn thiết kế lại ("Một tay" + "Bìa") thay cho việc giữ nguyên giao diện; đã deploy từ nhánh `kiluz/fe-bia`. Chi tiết trong `wiki/log.md`.

## Origin
- **Draft:** `wiki/sources/draft/211226-fe-refactor-fe.md`
- **Evidence:** `frontend/RULES.md`, `frontend/audit/2026-12-20/` (nhánh `kiluz/fe-refactor`)
- **Commit:** _(filled by `verify-before-commit`)_
- **Date promoted:** _(filled by `verify-before-commit`)_
