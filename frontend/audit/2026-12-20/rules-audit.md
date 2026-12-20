# Audit luật thiết kế frontend — cozyroom (2026-12-20)

Phạm vi: 7 skill global (`hallmark`, `design-taste-frontend`, `high-end-visual-design`, `minimalist-ui`, `redesign-existing-projects`, `qc-uiux`, `visual-qa`) và các nguồn trong repo (`DESIGN.md`, `PRODUCT.md`, `.impeccable/*`, 8 trang `llmwiki/wiki/concepts`). Chỉ đọc, không sửa nguồn nào.

**Phân loại**
- **(a)** đo được VÀ gắn với kết quả cho gia đình (ghi rõ metric).
- **(b)** khẩu vị, không có lý do nghiệp vụ (chống "slop", cấm font, bảng màu cụ thể, motion trang trí…). Luật nghiệp vụ nhưng chưa có số đo được đánh dấu **(b→a)**.
- **(c)** bị số đo/bug tuần này phủ định, hoặc lẽ ra đã gây ra / không chặn được chúng (hiệu ứng overlay không yêu cầu inert, khuyến khích render tất cả, AI tự chấm).

**Cách đếm.** Mỗi bullet / gate / mục có tên = 1 luật. Luật gần trùng gộp thành nhóm, cột `n` = số luật trong nhóm. Đếm theo từng file, nên luật lặp ở nhiều file (vd. "cấm hover-only" có ở 3 file hallmark) được đếm ở mỗi file. Catalogue hallmark không đếm (H-105). 45 `ignoreValues` của `.impeccable` gom thành 6 luật miễn trừ.

**Bằng chứng dùng để chấm**
1. Bug 1: mỗi dòng Tracks (~2.900) mount một FavoritePill, mỗi cái tự gọi `/api/v1/playlists` và tự gắn listener lên `document`. Kết quả là bão request và app treo.
2. Bug 2: overlay now-playing khi đóng có `opacity:0`, nhưng con của nó vẫn `pointer-events:auto`. Lớp vô hình đó nuốt hover/click trên mọi trang.
3. Bug 3: bản dịch lyrics ghép theo chỉ số dòng chứ không theo nội dung, nên hiện sai bản dịch.
4. Đo được: Tracks render toàn bộ ~2.900 dòng, khoảng 65k DOM node, long task ~0,5 s, không có virtualization.
5. UICrit: chỉ 13% lời phê UI của model là đúng, nên AI tự chấm không phải là cổng.

---

## 1. Bảng tổng hợp

| Nguồn | n | (a) | (b) | (c) | nhóm có b→a |
|---|---:|---:|---:|---:|---:|
| hallmark (SKILL + 11 reference đã đếm) | 403 | 78 | 318 | 7 | 21 |
| design-taste-frontend | 194 | 16 | 172 | 6 | 5 |
| high-end-visual-design | 32 | 2 | 25 | 5 | 1 |
| minimalist-ui | 40 | 0 | 36 | 4 | 0 |
| redesign-existing-projects | 112 | 4 | 102 | 6 | 3 |
| qc-uiux | 36 | 16 | 10 | 10 | 1 |
| visual-qa | 29 | 19 | 7 | 3 | 0 |
| DESIGN.md | 38 | 8 | 29 | 1 | 5 |
| PRODUCT.md | 9 | 3 | 4 | 2 | 2 |
| .impeccable (config + design.json) | 23 | 3 | 19 | 1 | 1 |
| llmwiki concepts (8 trang) | 37 | 18 | 13 | 6 | 5 |
| **Tổng** | **953** | **167 (17,5%)** | **735 (77,1%)** | **51 (5,4%)** | **44** |

Nhận xét:
- **Trong 953 luật, không luật nào nhắc đến virtualization, ngân sách request/route, số DOM node, hay yêu cầu "overlay đã đóng phải `inert`".** (Đã grep `virtuali|windowing|inert|elementFromPoint|long task`, không có kết quả đúng nghĩa.)
- Nhóm (a) tập trung ở `visual-qa`, `qc-uiux` và các trang wiki viết sau sự cố (`SW blank page postmortem`, `UrlPathStandard`, `AudioReliability`). Các skill "thẩm mỹ" gần như toàn (b).
- Nhiều luật (b) mâu thuẫn trực tiếp với nhau giữa các skill (§3).

---

## 2. Bảng theo nguồn

### 2.1 hallmark (`~/.agents/skills/hallmark`)

**SKILL.md (59: a7 · b48 · c4)**

| id | luật (trích) | § | n | lớp | lý do / metric |
|---|---|---|---:|---|---|
| H-01 | "Pre-emit self-critique… score 1–5 on six axes" (+ slop-test §Pre-emit) | RULE-01 | 1 | c | AI tự chấm (UICrit 13%) |
| H-02 | "Honest copy — no fabricated content" | RULE-02 | 1 | b | app không có copy marketing |
| H-03 | "Locked tokens — no mid-render improvisation" | RULE-03 | 1 | a | lint: màu literal ngoài token = 0. Bug thật: `#fff` cứng làm Spinner/CozyroomMark biến mất ở light theme (DESIGN.md) |
| H-04 | "Re-drawn chrome forbidden" | RULE-04 | 1 | b | khẩu vị |
| H-05 | "verified at 320 / 375 / 414 / 768 px" | RULE-05 | 1 | a | `scrollWidth ≤ clientWidth` ở 4 khổ (iPhone) |
| H-06 | "no italic headers" | RULE-06 | 1 | b | "AI tell" |
| H-07 | 4 checkpoint frontend-design | RULE-07 | 4 | b | khẩu vị |
| H-08 | "Variety memory… design-variety.py" | RULE-08 | 1 | b | đa dạng trang không phải nhu cầu |
| H-09 | Chart → skill `diagram` | RULE-09 | 1 | b | quy trình |
| H-10 | Không xoá file/route; nêu file trước khi sửa | RULE-10/11/13 | 3 | a | git diff: xoá = 0 khi chưa duyệt; app đang chạy thật |
| H-11…17 | Không chép docs; pre-flight; hỏi Audience/Use/Tone ("Pick an extreme"); genre ("music, dark mode"→atmospheric); đa dạng macro/theme/nav/footer; xoay vòng log.json; route theme; thang enrichment | RULE-12, §0–§4 | 17 | b | quy trình/khẩu vị landing page |
| H-18 | Preview ghi "Slop test · 58 / 58 ✓" | §5 | 1 | c | agent tự khai pass |
| H-19 | Cỡ hero, eyebrow tắt, OKLCH, 4pt, cặp font, 3 easing, "Cut motion" | §6 Build | 7 | b | khẩu vị |
| H-20 | Stamp, log.json, tokens.css, exports, design.md | §6 | 5 | b | artefact |
| H-21 | "full eight states" | §6 | 1 | b→a | B-01 |
| H-22 | "silent success… optimistic update + Undo" | §6 | 1 | b→a | B-02 |
| H-23 | "Support `prefers-reduced-motion`" | §6 | 1 | b→a | B-03 |
| H-24 | ":focus-visible… ≥3:1… never animate the ring" | §6 | 1 | a | contrast vòng focus (bàn phím trên Chrome desktop) |
| H-25 | "Never clobber an existing global stylesheet" | §6 | 1 | a | `index.css` ~6.000 dòng: số dòng bị xoá = 0 khi chưa duyệt, kèm screenshot diff |
| H-26 | "Animate `transform` and `opacity` only" | §6 | 1 | c | không đòi trạng thái ẩn phải `inert`/`visibility:hidden`, nên mờ về opacity 0 sinh ra đúng bug 2 |
| H-27 | "run the output through the 58-gate slop test" | §7; §Validation "agent tự chấm… không phải runtime-enforced" | 1 | c | skill tự thừa nhận là tự chấm |
| H-28 | Component-scope (8 state + preview) và `study` | §Component, §study | 7 | b | quy trình / không áp dụng |

**slop-test.md (59 gate gồm 38a: a11 · b48)**

| id | luật | § | n | lớp | lý do / metric |
|---|---|---|---:|---|---|
| H-30 | Gate 1–13, 15–24, 27, 29–33, 37–38a, 42–47, 54, 57 (cấm font, gradient tím, 3 cột, card-in-card, `#000/#fff`, hero căn giữa, transition-all, bounce, toast, chroma ≥0.005, accent ≤5%, spacing, Lottie, ≤3 font, nav/footer "AI", metric bịa…) | nhiều § | 40 | b | khẩu vị landing page. Gate 7 xung đột với `paper-white #ffffff` |
| H-33 | Gate 14 "animating width, height, top…" | Microinteractions | 1 | a | số layout/paint trong animation (trace) |
| H-35 | Gate 25 measure 45–75ch | Implementation | 1 | b→a | B-04 |
| H-36 | Gate 26 (focus/active/disabled), 39 (input states) | Implementation, Input | 2 | b→a | B-01 |
| H-37 | Gate 28 video: autoplay có tiếng / lazy LCP | Hero enrichment | 1 | a | LCP |
| H-39 | Gate 34, 49–53 (không cuộn ngang 320–1920, nhãn bấm không 2 dòng, `minmax(0,1fr)`…) | Layout-safety, Mobile | 6 | a | đo `scrollWidth` / số dòng nhãn |
| H-40 | Gate 35, 36, 55, 56 | Layout-safety, Typography | 4 | b | gate 56 (sticky bleed) là b→a: B-09 |
| H-42 | Gate 40–41 contrast theo nền thực tế | Contrast | 2 | a | WCAG ratio |
| H-44 | Gate 48 token | Token | 1 | a | như H-03 |
| H-45 | Gate 58 "Unbounded text wrap in a table/list row" | Mobile | 1 | b→a | B-05 (dòng Tracks) |

**anti-patterns.md (57: a6 · b51)**

| id | luật | § | n | lớp | lý do / metric |
|---|---|---|---:|---|---|
| H-46 | 14 Critical + 16 Major + 8 Minor (purple hero, Inter, Specimen, AI nav/footer, italic, eyebrow, "Shadow-glow on dark", glass, emoji, quotes, `z-index: 9999`…) | Critical/Major/Minor | 38 | b | khẩu vị. "Shadow-glow on dark" ngược Light-Not-Color Rule của DESIGN.md |
| H-47 | "Sound-on autoplay", "Lazy-loaded LCP" | Critical | 2 | a | LCP (dẫn p75 720 so với 364 ms) |
| H-48 | "Hover-only affordances" | Major | 1 | a | Playwright `hasTouch`: mọi hành động tới được mà không cần hover |
| H-49 | Token improvisation, nhãn bấm 2 dòng | Major | 2 | a | như H-03, H-39 |
| H-50 | "Unbounded text wrap in table/list rows" | Major | 1 | b→a | B-05 |
| H-51 | 11 microinteraction tell (transition-all, scale-105, cursor dot, confirm, fade-up…) | Microinteraction tells | 11 | b | khẩu vị |
| H-52 | "Toasts that shift layout" | Microinteraction tells | 1 | a | CLS = 0 |
| H-53 | "Spinners that flash" | Microinteraction tells | 1 | b→a | B-06 |

**typography.md (37: a4 · b33) · color.md (26: a6 · b20)**

| id | luật | § | n | lớp | lý do / metric |
|---|---|---|---:|---|---|
| H-54 | Cặp font, "Commit to extremes", tỉ lệ, 2+1, "Banned defaults: Inter, Roboto…", catalog, weight, heading, bans | typography Principles…Bans | 30 | b | cấm font là khẩu vị |
| H-55 | "`font-display: swap`", fallback metrics "to prevent CLS" | Required features | 2 | a | CLS < 0,1 |
| H-56 | "Minimum 16px… Below 14px…"; "below 10px anywhere" | Body text, Bans | 2 | a | cỡ chữ computed nhỏ nhất trên mobile. DESIGN.md: body 14, label 11, petal 9px (I-06) |
| H-57 | tabular/oldstyle nums, "Proper typographic punctuation: — …" | Required features | 3 | b | ngược lệnh cấm em-dash (T-33) |
| H-58 | "OKLCH only", "One accent… 3%", tint greys, palette, dark-mode recipe, cấm `#000/#fff`, xám 0 chroma, gradient, "Alpha transparency as the definition of a colour", 3 stop, accent | color Principles, Palette, Dark mode, Bans | 19 | b | khẩu vị. Text tier rgba của DESIGN.md bị cấm |
| H-59 | Bảng contrast 4.5/3/3/4.5 + emulator | color Contrast | 5 | a | WCAG |
| H-61 | "Grey text on coloured background" | color Bans | 1 | b→a | đo contrast (H-59) |
| H-62 | "Red–green pairing as the only signal" | color Bans | 1 | a | emulator deuteranopia trên RequestLog/AIStats |

**motion.md (25: a3 · b21 · c1)**

| id | luật | § | n | lớp | lý do / metric |
|---|---|---|---:|---|---|
| H-63 | "Animate only `transform` and `opacity`" | Principles | 1 | c | như H-26 |
| H-64 | Duration, easing, một chuỗi khi load, reveal-once, modal scale-in, cấm `ease`/`linear`/parallax/cursor… | Easings…Bans | 17 | b | khẩu vị |
| H-65 | "Reduced motion is non-optional" | Principles | 1 | b→a | B-03 |
| H-66 | "Cap total stagger at ~500ms" | Page-load | 1 | b→a | B-08 |
| H-67 | "Use IntersectionObserver, never `scroll` event listeners" | Scroll-linked | 1 | a | số listener scroll trên window/document = 0 |
| H-68 | "Use the popover API or `inert` to manage focus" | State transitions | 1 | a | tab order bỏ qua menu đã đóng. Chỉ nói focus, không nói pointer |
| H-69 | Cấm animate width/height/top/left | Bans | 1 | a | như H-33 |
| H-70 | "`will-change` set preemptively" | Bans | 1 | b→a | B-08 |
| H-71 | "Infinite loops (other than functional loaders)" | Bans | 1 | b→a | B-07 (equalizer rAF) |

**interaction-and-states.md (53: a17 · b36)**

| id | luật | § | n | lớp | lý do / metric |
|---|---|---|---:|---|---|
| H-72 | Bảng 8 trạng thái | The eight states | 1 | b→a | B-01 |
| H-73 | Focus ring ≥3:1, không `outline:none` trơn; cấm (trùng) hover-only, bỏ focus ring, chạm <44 | Focus rings, Bans | 7 | a | contrast, axe, `hasTouch` |
| H-74 | "Minimum 44×44 CSS px" | Hit targets | 1 | a | rect ≥44px trên mobile (nút ★ FavoritePill) |
| H-75 | Forms, checklist input, `<dialog>`, căn giữa, cách đóng, undo>confirm, loading/empty, cấm khác | Forms…Bans | 31 | b | quy ước. Loading/empty là b→a qua B-01 |
| H-76 | Input "no-layout-shift rule" | Input field states | 1 | a | CLS khi validate = 0 |
| H-78 | "Set `inert` on the page content behind a modal" | Modals and overlays | 1 | a | nền không focus được khi modal **mở**. Không nói gì về modal **đã đóng** |
| H-80 | Popover API, anchor, "Never… inside `overflow: hidden`", lật khi gần mép | Dropdowns | 4 | b | 2 luật sau là b→a: B-10 |
| H-85 | Contrast discipline: 4 lỗi, APCA/WCAG, `--color-accent-ink`, "any rule that overrides `background-color` must also state the… `color`" | Contrast discipline | 7 | a | đúng lớp bug light-theme DESIGN.md đã gặp |

**responsive.md (33: a17 · b16) · layout-and-space.md (19: a1 · b18)**

| id | luật | § | n | lớp | lý do / metric |
|---|---|---|---:|---|---|
| H-86 | 7 mục "Mobile — non-negotiable"; hover phải có tương đương touch; nhãn không wrap; `dvh`; không `100vw`; `env(safe-area-inset-*)`; lazy dưới fold; `width/height` ảnh; cấm (trùng) `vh`/`100vw`/hover-only | Mobile…Images, Bans | 17 | a | cuộn ngang, CLS, số request ảnh, screenshot iPhone (player không nằm dưới home indicator) |
| H-92 | Mobile-first, breakpoint rem 40/60/90, clamp, bảng→card, srcset, i18n, cấm khác | Principles…Bans | 16 | b | quy ước. Xung đột với 900px |
| H-93 | "Asymmetry reads as intentional", "Varied spacing", "Break the grid", 4pt, depth, 7 lệnh cấm | layout Principles…Bans | 18 | b | khẩu vị. Thang z-index là b→a (B-09) |
| H-94 | `html, body { overflow-x: clip }` | Page-edge clipping | 1 | a | không cuộn ngang |

**microinteractions.md (15, mẫu: a5 · b9 · c1) · contract.md (11: a1 · b9 · c1) · copy.md (9, mẫu: b9)**

| id | luật | § | n | lớp | lý do / metric |
|---|---|---|---:|---|---|
| H-95 | Menu motion bật mặc định + 5 "Hard rules for default-on motion" | When to ship motion | 6 | b | khẩu vị |
| H-96 | "Optimistic update with rollback" | Recipes | 1 | b→a | B-02 |
| H-97 | "Close: 220ms… scale 1.0 → 0.98, opacity → 0" | Recipes › Modal open / close | 1 | c | đóng chỉ bằng opacity, không đòi `inert`/`visibility`. Đúng cơ chế bug 2 |
| H-98 | Focus, hit target, không dựa vào màu, "No flashing above 3 Hz", phím tương đương | Accessibility ground truth | 5 | a | đo được (3 Hz áp dụng cho equalizer) |
| H-99 | reduced-motion, `aria-live` | Accessibility ground truth | 2 | b→a | B-03 |
| H-100 | Token một chỗ, tên theo vai trò, quy ước framework; không bịa copy/brand/style | contract Output, Scope | 9 | b | quy ước |
| H-101 | "An existing global stylesheet is append-only" | contract Output | 1 | a | như H-25 |
| H-103 | "Hallmark is a *taste* skill. It will not… Build logic — state management, data fetching" | contract Scope and limits | 1 | c | tự xưng là "SÀN design… mọi UI đứng trên nó" nhưng loại trừ đúng tầng chứa cả 3 bug |
| H-104 | Nút, lỗi, empty, loading, giọng 7 tone, câu mở bị cấm | copy.md | 9 | b | cấu trúc lỗi là b→a (B-01) |

**H-105 (không đếm):** 14 file catalogue (`component-cookbook`, `macrostructures`, `hero-enrichment`, `custom-craft`, `assets`, `study`, `custom-theme`…, ~290 KB) gồm 21 macrostructure, 50 archetype, 20 theme cho landing page, coi cả khối là (b). Luật (a) duy nhất lấy mẫu được là "never `loading="lazy"` on the hero" (`assets.md` L264), trùng H-47.

### 2.2 design-taste-frontend (`SKILL.md`, 194: a16 · b172 · c6)

| id | luật (trích) | § | n | lớp | lý do / metric |
|---|---|---|---:|---|---|
| T-01 | Design Read, 3 dial "Baseline 8/6/4", map design system, stack "Default to Server Components"/`next/font`, icon whitelist, emoji | §0–§3.D (trừ 3.B) | 19 | b | quy trình/khẩu vị. Stack là Vite, không phải Next |
| T-05 | "NEVER use `useState` to track continuous values"; global state | §3.B | 2 | b | luật đầu là b→a: B-11 |
| T-08a | "ALWAYS use `min-h-[100dvh]`" | §3.E | 1 | a | như H-86 |
| T-08b | Breakpoint, `max-w-7xl`, grid thay flex-math | §3.E | 3 | b | quy ước |
| T-09 | "check `package.json`" trước khi import | §3.F | 1 | a | build pass |
| T-10 | "Discouraged… Inter", "Serif… very discouraged", cấm Fraunces/Instrument Serif, descender | §4.1 | 6 | b | khẩu vị. Ngược M-02 |
| T-11 | "LILA RULE", khoá màu, "PREMIUM-CONSUMER PALETTE BAN" (hex), anti-center, card, "SHAPE CONSISTENCY LOCK" | §4.2–§4.4 | 10 | b | bảng màu cụ thể |
| T-14a | "BUTTON CONTRAST CHECK", "FORM CONTRAST CHECK", "CTA BUTTON WRAP BAN" | §4.5 | 3 | a | WCAG 4.5:1; đếm dòng |
| T-14b | Skeleton, empty, error, tactile, "NO DUPLICATE CTA INTENT"; label trên input | §4.5–§4.6 | 7 | b | b→a qua B-01 |
| T-16 | 15 "Hard Rules" layout (hero ≤20 từ, `pt-24`, eyebrow ≤1/3, zigzag, bento…) | §4.7 | 15 | b | landing page |
| T-17 | "Image-generation tool first", picsum, "Even minimalist sites need real images" | §4.8 | 7 | b | không áp dụng. Picsum còn thêm request ra ngoài |
| T-18a | "No data-dump sections… 20-row table"; "Long lists need a different UI component… Card grid with image + label per item… Carousel… Marquee" | §4.9 | 2 | c | đẩy list dài sang component nặng hơn cho mỗi item, không nhắc virtualization. Với 2.900 track thì làm DOM/request tệ hơn |
| T-18b | "COPY SELF-AUDIT (mandatory before ship)" | §4.9 | 1 | c | AI tự chấm |
| T-18c | Số giả chính xác, quote ≤3 dòng, "Page Theme Lock", một giọng văn | §4.9–§4.11 | 10 | b | landing page |
| T-21a | "Motion claimed, motion shown… the page must actually move" | §5 | 1 | c | bắt buộc phải có motion |
| T-21b | Glass, magnetic, perpetual micro-interactions, marquee ≤1, sticky-stack… | §5 | 7 | b | khẩu vị |
| T-22a | Cấm `addEventListener("scroll")`, `scrollY` trong state, rAF chạm React state | §5.D | 3 | a | đếm listener; số commit/giây khi cuộn |
| T-22b | Motion `layout`, stagger | §5.D | 2 | b | quy ước |
| T-23a | "Animate ONLY `transform` and `opacity`" | §6.A | 1 | c | như H-26 |
| T-23b | `will-change` hạn chế | §6.A | 1 | b | nhỏ |
| T-24 | "MUST honor `prefers-reduced-motion`" | §6.B | 4 | b→a | B-03 |
| T-25 | "Dark Mode (mandatory…)", §8 protocol, "No pure `#000000`" | §6.C, §8 | 8 | b | khẩu vị |
| T-26 | "LCP < 2.5s, INP < 200ms, CLS < 0.1. Run Lighthouse" | §6.D | 4 | a | CWV, metric (a) tốt nhất của skill |
| T-27 | Grain trên pseudo `pointer-events-none`; "Be aware of bundle size" | §6.E "DOM Cost" | 2 | b→a | B-12. Mục tên "DOM Cost" nhưng không nói gì về số DOM node |
| T-28 | Thang z-index | §6.F | 1 | b→a | B-09 |
| T-29 | Định nghĩa dial, gồm "`transition: all 0.3s`" ở MOTION 4–7 | §7 | 3 | b | ngược hallmark gate 10 |
| T-31 | AI tells §9.A–E + 31 "Production-Test Tells" §9.F | §9.A–F | 52 | b | khẩu vị landing page |
| T-33 | "EM-DASH BAN… COMPLETELY banned" | §9.G | 1 | b | ngược H-57 |
| T-34a | "Do not change information architecture… page slugs"; "Honor existing accessibility wins"; "Never modify… URL structure" | §11.C, §11.F | 3 | a | test legacy redirect (W-17), diff contrast/axe trước và sau |
| T-34b | Mode, audit, levers ("Typography refresh" đầu tiên), cây quyết định, block library, Liquid Glass | §11, §12, App. C | 12 | b | thứ tự ưu tiên là khẩu vị |
| T-36 | "NOT for: Dashboards / dense product UI… Data tables" | §13 | 1 | a | pass/fail: route list/table/dashboard thì không áp skill. Cozyroom phần lớn là loại này |
| T-37 | "FINAL PRE-FLIGHT CHECK… Core Web Vitals plausibly hit" | §14 | 1 | c | ~60 ô tự tick; "plausibly" nghĩa là không đo |

### 2.3 high-end-visual-design (32: a2 · b25 · c5)

| id | luật | § | n | lớp | lý do / metric |
|---|---|---|---:|---|---|
| V-01 | "$150k+ agency-level", "NEVER generate the exact same layout… twice" | §1 | 2 | b | khẩu vị |
| V-02a | Cấm font, icon nét dày, viền 1px xám, "Edge-to-edge sticky navbars" | §2 | 4 | b | khẩu vị |
| V-02b | "Banned Motion: … Instant state changes without interpolation" | §2 | 1 | c | bắt mọi thay đổi trạng thái phải có transition. Trên 2.900 dòng là chi phí, và không yêu cầu inert |
| V-03a | Archetype vibe/layout + mobile override | §3 | 3 | b | khẩu vị |
| V-03b | "always use `min-h-[100dvh]`" | §3 | 1 | a | như H-86 |
| V-04 | "Double-Bezel", "Button-in-Button", `py-24`–`py-40`, eyebrow pill | §4 | 4 | b | khẩu vị |
| V-05a | `transition-all duration-700`, hamburger morph, stagger, magnetic hover | §5 | 4 | b | khẩu vị. Mâu thuẫn hallmark gate 10 |
| V-05b | "menu should open as a massive, screen-filling overlay… `backdrop-blur-3xl`" | §5.A | 1 | c | overlay toàn màn hình, không có yêu cầu nào cho trạng thái đóng (lớp bug 2) |
| V-05c | "Elements never appear statically on load… `blur-md`… 800ms+" | §5.C | 1 | c | mọi phần tử đều animate kèm filter blur, ngược long-task/LCP |
| V-05d | "Never use `window.addEventListener('scroll')`" | §5.C | 1 | a | như H-67 |
| V-06a | "Animate exclusively via `transform` and `opacity`" | §6 | 1 | c | như H-26 |
| V-06b | Blur chỉ trên fixed/sticky; grain `pointer-events-none`; z-index | §6 | 3 | b | blur là b→a (B-07) |
| V-07 | Execution protocol (roll the dice, Double-Bezel cho "all major cards") | §7 | 5 | b | khẩu vị |
| V-08 | "PRE-OUTPUT CHECKLIST… reads as '$150k agency build'" | §8 | 1 | c | AI tự chấm |

### 2.4 minimalist-ui (40: a0 · b36 · c4)

| id | luật | § | n | lớp | lý do / metric |
|---|---|---|---:|---|---|
| M-01 | Cấm Inter/Roboto, Lucide/Heroicons, `shadow-md`, nền màu chính, gradient, `rounded-full`, emoji, Acme, "Elevate" | §2 | 9 | b | khẩu vị |
| M-02 | Font đích (gồm `'Instrument Serif'`) | §3 | 4 | b | T-10 cấm chính Instrument Serif |
| M-03 | Canvas "Pure White `#FFFFFF`", pastel `#FDEBEC`… | §4 | 5 | b | bảng màu cụ thể. Hallmark cấm `#fff` |
| M-04 | Bento `1px solid #EAEAEA`, CTA `#111111`, tag pill, accordion, kbd, "Faux-OS Window Chrome… three small… circles" | §5 | 6 | b | chrome giả mâu thuẫn trực tiếp với hallmark RULE-04 |
| M-05 | Icon Phosphor, minh hoạ ink, ảnh grain, nền có chiều sâu | §6 | 4 | b | khẩu vị |
| M-06a | Scroll entry; "Lists and grid items enter with a cascade delay (`calc(var(--index) * 80ms)`). Never mount everything at once"; "Animate exclusively via transform and opacity" | §7 | 3 | c | với 2.900 dòng, delay index×80 ms ≈ 232 s. "Never mount everything at once" chỉ có nghĩa stagger, không phải virtualization. Luật opacity: như H-26 |
| M-06b | Card hover shadow, blob nền | §7 | 2 | b | khẩu vị |
| M-07a | "Add scroll-entry animations to all major content blocks" | §8 bước 5 | 1 | c | như M-06a |
| M-07b | Các bước protocol còn lại | §8 | 6 | b | khẩu vị |

### 2.5 redesign-existing-projects (112: a4 · b102 · c6)

| id | luật (trích) | § | n | lớp | lý do / metric |
|---|---|---|---:|---|---|
| R-01 | Scan → Diagnose → Fix, "Do not rewrite from scratch"; Color & Surfaces ("Add subtle noise, grain", mesh gradient…) | How This Works, Color | 14 | b | khẩu vị |
| R-02 | "Introduce Medium (500) and SemiBold (600)", thay Inter, `text-wrap: balance`… | Typography | 8 | b | ngược hallmark §Weights |
| R-04a | "`height: 100vh`… Replace with `min-height: 100dvh`" | Layout | 1 | a | như H-86 |
| R-04b | Bất đối xứng, masonry, "Dashboard always has a left sidebar…", dòng bảng dài | Layout | 15 | b | luật dòng bảng là b→a: B-05 |
| R-05a | "Missing focus ring" | Interactivity | 1 | a | như H-73 |
| R-05b | "Add smooth transitions (200-300ms) to all interactive elements"; "Switch to `transform` and `opacity`" | Interactivity | 2 | c | transition trên mọi phần tử, không đòi inert (lớp bug 2) |
| R-05c | Hover, active, skeleton, empty, error, dead link, nav active, `scroll-behavior: smooth` | Interactivity | 8 | b | b→a qua B-01 |
| R-06a | "All blog post dates identical. Randomize dates to appear real." | Content | 1 | c | bảo hiện dữ liệu giả, cùng lớp với bug 3 |
| R-06b | Nội dung, component, icon, code quality (trừ import), strategic omissions (cookie, legal, 404…) | Content…Strategic Omissions | 39 | b | khẩu vị / không áp dụng cho homelab |
| R-09a | "Import hallucinations"; "check the project's dependency file" | Code Quality, Rules | 2 | a | build pass |
| R-11a | "Smooth scroll with inertia"; "Staggered entry… Never mount everything at once" | Motion Upgrades | 2 | c | can thiệp scroll và stagger mọi thứ, như M-06a |
| R-11b | Variable font, mask reveal, parallax, spotlight border, glass… | Upgrade Techniques | 13 | b | khẩu vị |
| R-12 | "Fix Priority: 1. Font swap — biggest instant improvement" | Fix Priority | 1 | c | 7 bước ưu tiên không có hiệu năng hay đúng dữ liệu, trong khi cả 3 bug đều nằm ở đó |
| R-13b | Giữ stack, "Do not break existing functionality. Test after every change", Tailwind version… | Rules | 5 | b | "Test after every change" là b→a: B-13 |

### 2.6 qc-uiux (36: a16 · b10 · c10)

| id | luật | § | n | lớp | lý do / metric |
|---|---|---|---:|---|---|
| Q-01 | Tách đắt/rẻ; "KHÔNG gọi LLM trong hook" | RULE-01 | 1 | a | hook 0 token, tất định |
| Q-02 | "Verdict advisory, engine đo gác cứng" | RULE-02 | 1 | a | đúng hướng với UICrit |
| Q-03 | "Đọc CSS là MÙ hình học — mọi nhận định… phải ĐO rect thật" | RULE-03 | 1 | a | getBoundingClientRect |
| Q-04 | Không dẫm skill khác | RULE-04 | 1 | b | quy trình |
| Q-05 | "Chức năng trước thẩm mỹ… lấy theo mục YẾU NHẤT" | RULE-05 | 1 | a | tác vụ hoàn thành được (app treo thì fail) |
| Q-06 | "console `error`, `pageerror`, response `>= 400`, `requestfailed`" | RULE-06 | 1 | a | đúng hướng, nhưng bão request trả 200 nên lọt. Cần thêm đếm request (B-14) |
| Q-07 | "a11y là luật, không phải gu… ~30% WCAG tự-động" | RULE-07 | 1 | a | contrast, tap-target |
| Q-08 | Contrast, tap-target ≥24 (khuyến 44/48), focus-visible, missing-label | Mục 1 | 4 | a | engine `DESIGN_AUDIT` |
| Q-09 | Visual hierarchy "mắt LLM" | Mục 2 | 3 | c | LLM chấm |
| Q-10 | Consistency: spacing/màu/shadow/typography, bảng drift | Mục 3 | 4 | c | chủ yếu LLM chấm, điểm /10 |
| Q-11a | Dark-mode readability (contrast-aa), hình học vỡ (overlap/misalign), tràn ngang | Mục 4 | 3 | a | engine |
| Q-11b | "feedback thiếu", "dark-pattern" | Mục 4 | 2 | c | LLM chấm |
| Q-12 | "ĐIỂM/10" cho mỗi mục | WHAT/Purpose | 1 | c | điểm số do LLM sinh |
| Q-13 | "Chạy lại engine… (đỏ→xanh)" | W05 | 1 | a | exit code |
| Q-14a | list-checklist #4 header không wrap, #8 tap target/focus | references/list-control-checklist.md | 2 | a | đo được |
| Q-14b | list-checklist #1–3, 5–7, 9–11 (một hệ màu/row, sort bucket, overflow popover…) | như trên | 9 | b | 11 lỗi "hay gặp cho list/table" nhưng không có virtualization, DOM node hay request theo dòng, tức là trượt đúng lỗi list thật của tuần này |

### 2.7 visual-qa (29: a19 · b7 · c3)

| id | luật | § | n | lớp | lý do / metric |
|---|---|---|---:|---|---|
| A-01 | "THỨ GÌ TÍNH ĐƯỢC thì PHẢI để MÁY tính" | RULE-01 | 1 | a | nguyên tắc đúng nhất trong toàn bộ nguồn |
| A-02 | "KHÔNG ROUTE NÀO ĐƯỢC LÀ VÙNG MÙ" (modal, error, empty, loading) | RULE-02 | 1 | a | phủ state. Chưa liệt kê state "overlay đã đóng" |
| A-03 | Theme là trạng thái; phủ mọi theme; đổi đúng đường app; đọc source | RULE-03–06 | 4 | a | light/dark/vinyl; DESIGN.md có bug light-theme thật |
| A-04 | "LOGIN HỎNG = GATE PHẢI CHẾT" | RULE-07 | 1 | a | pass/fail (với cozyroom thì là cổng owner password) |
| A-05 | "USER BÁO LỖI + MÁY BÁO SẠCH ⇒ MÁY SAI" | RULE-08 | 1 | a | áp thẳng cho bug 2 (xem A-16c) |
| A-06 | Khử ngẫu nhiên (`animation/transition:none`) | RULE-09 | 1 | a | baseline ổn định. Lưu ý: tắt transition có thể đổi trạng thái cuối của overlay |
| A-07 | Selector hẹp | RULE-10 | 1 | a | gate không tự phá app |
| A-08 | Chạy được từ repo sạch | RULE-11 | 1 | a | pass/fail |
| A-09 | "BẰNG CHỨNG > LỜI"; "ĐỌC HẾT" | RULE-12, 13 | 2 | a | file ảnh + một dòng FINDINGS cho mỗi route |
| A-10 | "'Máy OK' ≠ 'UI đẹp'… không phải cớ để bỏ bước đọc ảnh" | RULE-14 | 1 | c | giữ mắt agent làm cổng thứ hai (UICrit) |
| A-11 | Ngưỡng | RULE-15 | 1 | a | baseline 0 + duyệt tay |
| A-12 | "CSS thì ĐO, đừng ĐOÁN" (`getComputedStyle`) | RULE-16 | 1 | a | đo |
| A-13 | "Đừng làm MÙ máy để 'hết lỗi'" | RULE-17 | 1 | a | toàn vẹn gate |
| A-14 | Không dùng bóng outset trong `overflow:hidden` | RULE-18 | 1 | b | thẩm mỹ |
| A-15 | playwright-core, cấm `networkidle`, không dẫm computer-use | RULE-19–21 | 3 | b | tooling |
| A-16a | `contrast-aa` (AAA cho mọi text node), `row-misalign` | §3 bất biến | 2 | a | đo |
| A-16b | `monochrome-surface`, `rogue-slab`, `shadow-clipped` | §3 bất biến | 3 | b | ép khẩu vị đơn sắc bằng máy |
| A-16c | `overlap`: hai control chồng ≥4px | §3; `assets/route-shots.mjs` L214/243/264: `+cs.opacity < 0.15) return` | 1 | c | engine **bỏ qua phần tử có opacity < 0.15**, nên mù hoàn toàn với lớp overlay vô hình nuốt click (bug 2). Cần thêm hit-test `elementFromPoint` |
| A-17 | Tầng 3 "đọc đủ N ảnh theo rubric" | §4 | 1 | c | agent chấm ảnh |
| A-18 | Baseline pixel-diff ngưỡng 0 | §2 | 1 | a | pixel diff |

### 2.8 DESIGN.md (38: a8 · b29 · c1)

| id | luật | § | n | lớp | lý do / metric |
|---|---|---|---:|---|---|
| D-01 | "The One Accent Rule. Paper White is the only accent" | Colors › Named Rules | 1 | b | khẩu vị ("Midnight Deck") |
| D-02 | "The No-Accent-Token Rule… `var(--accent)`… silently resolves to nothing" | Colors | 1 | a | lint `var(--accent)` = 0; bug từng ship (UI vô hình) |
| D-03 | "Data Needs Color Rule (narrowed)" | Colors | 1 | b (b→a) | B-15 |
| D-04 | "Genre Tile Color Rule" | Colors | 1 | b | khẩu vị (giống Apple Music) |
| D-05 | "Vinyl Screen Color Rule" (peach `#fdf3f2`, cam) | Colors | 1 | b | ảnh tham chiếu của owner |
| D-06a | Light theme: "Accent does not flip"; "`--border` exists now"; "Chart marks must key off `--text`"; "literal `#fff`… will vanish" | Light Theme | 4 | a | đều rút ra từ bug. Metric: contrast ở cả 2 theme, lint `#fff` literal, lint var chưa định nghĩa |
| D-06b | "Smoke, not stark white" `--bg #eef0f2` | Light Theme | 1 | b (b→a) | B-16 |
| D-07 | Space Grotesk / Geist / Geist Mono; body 14px, label 11px | Typography | 3 | b | cỡ chữ là b→a (B-17) |
| D-08 | "The Mono-Means-Machine Rule" | Typography | 1 | b | khẩu vị |
| D-09 | Sidebar 220/56, player 72/56, "Mobile breakpoint is `900px`", 1920/2560/3840 | Layout | 3 | b | xung đột với MobileUI (≤640px) |
| D-10 | Elevation "lift with a soft ambient glow"; "Light-Not-Color Rule"; "Do give interactive elements a hover glow + slight lift" | Elevation, Do's | 3 | b (b→a) | lý do là "owner asked for tactile", tức là sở thích. B-18 (paint/INP trên list dài; không có tác dụng trên touch) |
| D-11 | Thang radius | Shapes | 1 | b | khẩu vị |
| D-12 | Button, card, input focus "inset hairline brightens… rather than an outline ring", nav, sidebar hội thoại | Components | 5 | b | focus input là b→a (B-19) |
| D-13a | Chart grid/tooltip "Never a hardcoded dark-only hex — those vanished in light theme" | Charts › Chart chrome | 2 | a | contrast ở 2 theme |
| D-13b | Chart-Palette Rule, axis, thanh capsule, heat, treemap | Charts | 5 | b | khẩu vị |
| D-14 | Text tiers: "Ghost Text (`rgba(255,255,255,0.32)`)… tertiary" | Colors › Neutral | 1 | c | đã đo: 0,32 trên `#050505` ra **2,73:1** (trên `#0e0e0e` là 2,85:1), trượt WCAG AA 4,5:1 và cả 3:1. Dim 0,55 = 6,26:1 thì đạt |
| D-15 | "Don't touch backend/DB/k8s config" | Don'ts | 1 | a | diff ngoài `frontend/src` = 0; bảo vệ dữ liệu thật |
| D-16 | Icon Spotify là placeholder | Don'ts | 1 | b | branding |
| D-17 | "Creative North Star: The Midnight Deck"; "Operator-console density… dense list views" | Overview | 2 | b | khẩu vị. Có nói "dense list views" nhưng không có giới hạn DOM/virtualization nào |

### 2.9 PRODUCT.md (9: a3 · b4 · c2)

| id | luật | § | n | lớp | lý do / metric |
|---|---|---|---:|---|---|
| P-01 | "The sole user is the owner/operator" | Users | 1 | c | sai so với thực tế (gia đình, iPhone PWA). Mọi quyết định dựa trên giả định này đều lệch mục tiêu |
| P-02 | "Success means the owner can find, play, read, and manage their own library from one place" | Product Purpose | 1 | b (b→a) | B-20 |
| P-03 | "frontend-only — do not modify backend…" | Capabilities and Constraints | 1 | a | như D-15 |
| P-04 | "desktop breakpoint at 900px, separate mobile nav — preserve it" | Capabilities and Constraints | 1 | b | xung đột với MobileUI 640px |
| P-05 | "Preserve the owner's real data"; "Refine… rather than replacing its identity"; "Treat scale/traffic-handling correctness… as a genuine product value"; "scoped to `frontend/src`" | Product Principles | 4 | a2 · b2 | Preserve data và scope là (a). Refine là (b). **Scale correctness là b→a quan trọng nhất (B-14)**: đúng nguyên tắc mà bug 1 vi phạm, nhưng không có con số nào |
| P-06 | "No accessibility standard… not a compliance target" | Accessibility | 1 | c | bị phủ định: gia đình dùng điện thoại, Ghost text 2,73:1, label 9px được miễn trừ |

### 2.10 .impeccable (23: a3 · b19 · c1)

| id | luật | § | n | lớp | lý do / metric |
|---|---|---|---:|---|---|
| I-01 | Detector `design-system-color` | config.json `detector` | 1 | b | máy đo được, nhưng thứ nó bảo vệ là khẩu vị đơn sắc |
| I-02 | 19 miễn trừ `LANG_COLORS` (TrendingChartMode) | `ignoreValues` | 1 | b | DESIGN.md §Charts nói các giá trị này "now dead", tức config cũ chưa dọn |
| I-03 | 14 miễn trừ `AVATAR_GRADIENTS` / `PLAYLIST_GRADIENTS` "pre-existing" | `ignoreValues` | 1 | b | khẩu vị |
| I-04 | 10 miễn trừ màu trạng thái/chart (AIStats, RequestLog, fallback) | `ignoreValues` | 1 | b (b→a) | B-15 |
| I-05 | Miễn trừ `side-tab` (borderLeft đỏ/xanh) | `ignoreValues` | 1 | b | trạng thái chỉ bằng màu (B-15) |
| I-06 | Miễn trừ `design-system-font-size` "9px… radial-petal-label… out of scope" | `ignoreValues` | 1 | c | tắt một kiểm tra đo được, đúng trên nav điện thoại, với lý do "pre-existing" |
| I-07a | design.json: No-Accent-Token, "Don't reference var(--accent)", "Don't touch backend" | `narrative.rules/donts` | 3 | a | như D-02, D-15 |
| I-07b | design.json: các luật/dos/donts còn lại (bản sao DESIGN.md) | `narrative` | 11 | b | như D-01, D-08, D-10, D-13b |
| I-08 | Token `ease-standard cubic-bezier(0.4,0,0.2,1)`, 3 shadow, breakpoint | `extensions` | 3 | b | khẩu vị |

### 2.11 llmwiki concepts (37: a18 · b13 · c6)

| id | luật | file § | n | lớp | lý do / metric |
|---|---|---|---:|---|---|
| W-01 | "At `≤640px`… mobile-native three-layer design" | MobileUI §What was built | 1 | b | lệch với 900px của DESIGN/PRODUCT |
| W-02 | Sheet "always in DOM, `opacity: 0; pointer-events: none` when closed" | MobileUI §Now-playing sheet | 1 | c | **đây là mẫu của bug 2**: `pointer-events:none` trên cha không chặn được con đặt `pointer-events:auto`. Thiếu `inert` / `visibility:hidden` / unmount |
| W-03 | "iOS-style spring 0.35s" | MobileUI | 1 | b | khẩu vị |
| W-04 | "Touch-to-reveal overlay controls… `opacity: 0; pointer-events: none`… reveal for 3 s" | MobileUI §Touch-to-reveal | 1 | c | nút đóng/back vô hình, cùng cơ chế bật/tắt pointer-events như bug 2 |
| W-05 | `.npo-back-zone` "trong suốt… 50% chiều rộng" | MobileUI §Left-Zone | 1 | c | vùng chạm vô hình full-height nằm đè lên nội dung, cùng lớp bug 2. Còn mâu thuẫn với W-13 (35%) |
| W-06 | Media Session API | MobileUI | 1 | a | `navigator.mediaSession.metadata` được set; điều khiển từ màn hình khoá iPhone |
| W-07 | PWA manifest, InstallBanner | MobileUI §PWA | 1 | b | quy ước |
| W-08 | SPA fallback `spaHandler` | MobileUI | 1 | a | reload deep link trả 200 |
| W-09 | "60 vertical capsule bars… mirrored… `requestAnimationFrame`" | NowPlayingUI §1 | 1 | b (b→a) | B-07 |
| W-10 | "Heavily blurred (80px)… dynamic gradient tint" | NowPlayingUI §2 | 1 | b (b→a) | B-07 |
| W-11 | Lyrics "distance-based opacity" | NowPlayingUI §3 | 1 | b | khẩu vị |
| W-12 | Settings overlay toggle | NowPlayingUI §3 | 1 | b | quy ước |
| W-13 | "Removed the… tab bar… Replaced with invisible tap zones… Right/Left 35%"; badge `z-index: 3` | NowPlayingUI §Update 2026-05-19 | 1 | c | vùng chạm vô hình phải vá z-index mới bấm được badge. Mâu thuẫn với MobileUI "Tab Bar luôn hiển thị" |
| W-14 | "Changed `registerType`… to `'prompt'`" + UpdateBanner | NowPlayingUI §PWA update banner | 1 | c | SW postmortem nguyên nhân gốc 1: SW cũ "build với `registerType: 'prompt'`" phục vụ `index.html` chết, gây trang trắng |
| W-15…21 | "No raw path strings… Use `ROUTES.x`"; `isRoute()` exact; `LEGACY_REDIRECTS` giữ `:id/?query/#hash` (W-17); overlay = `?np=`, "Back, Esc and the close button close it" (W-18); alias `/api/v1` giữ auth; hub ">= 4.5:1"; gotchas prefix | UrlPathStandard §Rules, §Gotchas | 8 | a | lint đường dẫn literal = 0; test redirect (bookmark và icon PWA của gia đình); Back trên iOS đóng overlay; `TestAliasKeepsAuth`; contrast. W-18 không nói overlay khi đóng phải inert |
| W-22 | "Default language: VI" | I18n §Setup | 1 | a | `lang=vi` ở lần render đầu; gia đình đọc tiếng Việt |
| W-23 | Chuỗi qua `t()`; Comics/Ebooks/Videos để ngoài phạm vi | I18n | 2 | b (b→a) | B-21 |
| W-24 | Nút đổi ngôn ngữ bằng cờ emoji | I18n | 1 | b | khẩu vị |
| W-25 | "Cụm nút `FavoritePill.tsx` hiển thị bên phải của mỗi dòng bài hát" (Album, Nghệ sĩ, Tìm kiếm, Playlists) | FavoritePlaylistPill §Component | 1 | c | **spec của bug 1**: component tự fetch và tự gắn listener, nhân theo số dòng, không có nguồn dữ liệu dùng chung |
| W-26 | Star "toggle trạng thái yêu thích ngay lập tức" | FavoritePlaylistPill | 1 | b (b→a) | B-02 |
| W-27 | Gate mật khẩu owner cho ghi vĩnh viễn | FavoritePlaylistPill §Gate | 1 | a | test: ghi khi không có mật khẩu bị từ chối |
| W-28 | Dropdown tách Local / Permanent | FavoritePlaylistPill | 1 | b | quy ước |
| W-29…31 | "`curl -sv https://domain/sw*.js \| grep "Cache-Control"` — phải ra `no-store`"; đổi tên `swN.js`; "Không bao giờ chỉ dựa vào CF purge" | SW postmortem §Cách áp dụng | 3 | a | pass/fail, chống trang trắng |
| W-32…34 | Listener `error` cho audio + retry khi NETWORK_ERROR; `exec.CommandContext`; metric `StreamErrorsTotal` | AudioReliability §4 | 3 | a | số lần mất tiếng giữa bài; `hs_stream_errors_total`; không còn ffmpeg "ma" |
| W-35 | "Re-run before any refactor" + map import | frontend-component-map | 1 | b (b→a) | B-22 |

---

## 3. Mâu thuẫn chéo và khoảng trống

**Các nguồn tự mâu thuẫn với nhau**, đây là bằng chứng nhóm (b) là khẩu vị:
- Em-dash: H-57 yêu cầu "—", T-33 cấm hoàn toàn.
- Instrument Serif: M-02 dùng làm target, T-10 cấm.
- Khung OS giả: M-04 bắt buộc, H-04 cấm.
- `transition: all`: T-29 và V-05a dùng, hallmark gate 10 cấm.
- Độ đậm 500/600: R-02 khuyên, hallmark §Weights cấm.
- `#fff` và màu alpha: DESIGN.md dùng, H-58 cấm.
- Glow trên nền tối: D-10 làm thành luật, H-46 coi là anti-pattern.
- Breakpoint mobile: 640px (W-01) so với 900px (D-09, P-04).
- Tab bar trên NPO: MobileUI nói luôn hiển thị, W-13 nói đã bỏ.

**Bug không luật nào chặn:**
- Bug 1 và 65k node: không có luật virtualization, ngân sách request, request trùng, DOM node hay long task. T-26 chỉ là "plausibly". Q-06 không bắt được request trả 200.
- Bug 2: H-78 chỉ đòi `inert` cho nền khi modal *mở*. H-97 và W-02 cho trạng thái đóng chỉ là opacity/pointer-events. A-16c bỏ qua phần tử opacity < 0,15.
- Bug 3: không luật nào về tính đúng của dữ liệu hiển thị. H-103 còn tự loại trừ tầng này.

## 4. Top 5 quan trọng nhất

1. **(c) Overlay đóng không bị buộc phải inert.** Gồm W-02 (MobileUI: "always in DOM, `opacity: 0; pointer-events: none`"), H-26/H-63/T-23a/V-06a ("Animate only transform and opacity"), H-97 (công thức đóng modal "opacity → 0"), và A-16c (engine bỏ qua opacity < 0,15). Đây chính là bug 2: luật thiết kế bảo animate opacity, công cụ đo thì không nhìn thấy lớp mờ. Luật thay thế: trạng thái đóng phải `inert` + `visibility:hidden` (hoặc unmount). Test: khi overlay đóng, `document.elementFromPoint` tại lưới 5×5 điểm trên mọi route phải trả về phần tử thuộc trang, không thuộc overlay.
2. **(c) Component tự fetch, nhân theo dòng, không có giới hạn list.** Gồm W-25 (FavoritePill "bên phải của mỗi dòng bài hát"), T-18a ("Long lists need a different UI component… Card grid with image + label per item"), M-06a/R-11a ("Never mount everything at once" hiểu là stagger, không phải virtualization). Đây là bug 1 và vụ 65k node. Metric: request/route (`/music/tracks` ≤ N, 0 GET trùng), DOM node ≤ ~3.000, không long task > 50 ms khi load và cuộn.
3. **(c) AI tự chấm được dùng làm cổng.** H-01 (critique 6 trục), H-18/H-27 (slop test 58/58, mà chính SKILL.md thừa nhận "agent tự chấm theo rubric, không phải runtime-enforced"), T-37 ("Core Web Vitals plausibly hit"), V-08 ("reads as $150k agency build"), Q-09/Q-10/Q-12 (điểm /10 do LLM chấm). Với UICrit 13% đúng, các ô này không chứng minh được gì. Cần hạ tất cả xuống "tham khảo" và chỉ giữ cổng là số đo.
4. **(a) Mẫu cần nhân rộng: cổng đo của visual-qa / qc-uiux / wiki sau sự cố.** Gồm A-01 ("THỨ GÌ TÍNH ĐƯỢC thì PHẢI để MÁY tính"), A-05 ("USER BÁO LỖI + MÁY BÁO SẠCH ⇒ MÁY SAI"), Q-02/Q-03/Q-05, W-29 (`curl… Cache-Control` = `no-store`), W-17 (legacy redirect). Mỗi luật có lệnh pass/fail và gắn với một sự cố thật. Nhưng phải vá hai điểm mù đã thấy: engine bỏ qua opacity < 0,15, và RULE-06 không đếm request.
5. **(c) Mô hình người dùng sai.** P-01 ("sole user is the owner") và P-06 ("not a compliance target") trong khi người dùng thật là cả gia đình trên iPhone. Hệ quả đo được: D-14 Ghost text 2,73:1 trượt AA; I-06 miễn trừ label 9px trên nav điện thoại; H-74 (≥44px) chưa từng được áp. Sửa PRODUCT.md trước, vì mọi phân loại "có lý do nghiệp vụ" đều phụ thuộc vào câu "ai dùng".

---

## 5. Ứng viên (b→a): thêm metric thì chuyển thành (a)

| # | Luật (id) | Metric đề xuất |
|---|---|---|
| B-01 | 8 trạng thái / loading-empty-error (H-21, H-36, H-72, H-75, T-14b, R-05c, H-104) | Playwright mock API 500 / rỗng / chậm 3 s trên mọi route: không trang trắng, không spinner vô hạn, có thông điệp và hành động |
| B-02 | Optimistic update + rollback (H-22, H-96), star FavoritePill (W-26) | INP < 200 ms khi bấm ★; API trả 500 thì UI rollback trong 1 s |
| B-03 | Reduced motion (H-23, H-65, H-99, T-24) | `emulateMedia({reducedMotion:'reduce'})` thì `document.getAnimations()` không có animation nào > 150 ms |
| B-04 | Độ dài dòng 45–75ch (H-35) | đo ký tự/dòng trong trình đọc ebook/notes ở 375 và 1440 px |
| B-05 | Dòng bảng/list không wrap vô hạn (H-45, H-50, R-04b) | phương sai chiều cao dòng Tracks = 0 (đây cũng là điều kiện để virtualize với chiều cao cố định) |
| B-06 | Spinner chớp (H-53) | spinner hiện < 150 ms thì fail |
| B-07 | Vòng lặp vô hạn / blur (H-71, V-06b, W-09, W-10) | trace 10 s trên Now Playing (CPU 4× throttle): frame rớt < 5%, main thread bận < 30% |
| B-08 | Cap stagger, will-change (H-66, H-70) | nội dung ổn định ≤ 500 ms; số compositor layer ≤ ngưỡng |
| B-09 | Thang z-index, sticky bleed (H-93, T-28, H-40 gate 56) | lint z-index thuộc thang; hit-test `elementFromPoint` (như Top 1) |
| B-10 | Dropdown không bị cắt, lật ở mép (H-80, Q-14b #6) | rect dropdown FavoritePill nằm trọn trong viewport khi mở ở dòng cuối |
| B-11 | Không `useState` cho giá trị liên tục (T-05) | React Profiler: commit/giây khi cuộn/kéo ≤ 10 |
| B-12 | Bundle (T-27) | ngân sách KB gzip cho mỗi route chunk trong CI |
| B-13 | "Do not break existing functionality. Test after every change" (R-13b) | smoke suite (play, search, mở overlay, đóng overlay, ghi playlist) pass |
| B-14 | Scale correctness là giá trị sản phẩm (P-05); mở rộng Q-06 | số request/route, 0 request trùng, DOM node/route, long task ≤ 50 ms, trên CI |
| B-15 | Màu trạng thái (D-03, I-04, I-05) | screenshot giả lập deuteranopia: fail/ok vẫn phân biệt được (có chữ/icon) |
| B-16 | Light theme "Smoke, not stark white" (D-06b) | chênh độ sáng card so với canvas ≥ ngưỡng (vd. ΔL ≥ 3%) |
| B-17 | Cỡ chữ body 14 / label 11 (D-07) | cỡ chữ computed nhỏ nhất trên route mobile ≥ 12 px (gộp với H-56) |
| B-18 | Hover glow + lift (D-10) | INP và thời gian paint khi hover qua 50 dòng Tracks; không tốn gì trên touch |
| B-19 | Focus input bằng inset hairline (D-12) | contrast chỉ báo focus ≥ 3:1 (WCAG 2.4.13) |
| B-20 | "Success means… find, play, read" (P-02) | thời gian từ cold load tới lần phát đầu tiên trên iPhone; tỉ lệ script tác vụ thành công |
| B-21 | i18n qua `t()` (W-23) | lint chuỗi hardcode = 0 trên các trang trong phạm vi |
| B-22 | Component map (W-35) | thêm cột "tác dụng phụ theo instance" (fetch/listener) và cảnh báo khi component có tác dụng phụ được render trong list |
