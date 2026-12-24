/* Shared by the four levels: the bar on top, the numbers of a try, checking and remembering answers. */
Object.assign(ICONS, {
  undo: ['<path d="M8.500 5L4.500 9l4 4"/><path d="M5 9h9a5 5 0 0 1 0 10H9"/>', false], redo: ['<path d="M15.500 5l4 4-4 4"/><path d="M19 9h-9a5 5 0 0 0 0 10h5"/>', false],
  paste: ['<rect x="5" y="5.500" width="14" height="14.500" rx="2"/><path d="M9 7.500V4h6v3.500z"/><path d="M8.500 12h7M8.500 15.500h4.500"/>', false], keys: ['<rect x="3" y="6.500" width="18" height="11" rx="2"/><path d="M6.500 10h.01M10 10h.01M13.500 10h.01M17 10h.01M8 14h8"/>', false],
  back: ['<path d="M9 6l-6 6 6 6"/><path d="M3.500 12H20"/>', false],
})
const LEVELS = [['1-o-nhap.html', 'Ô nhập'], ['2-dang-ky.html', 'Đăng ký du lịch'], ['3-yeu-cau-mua.html', 'Yêu cầu mua'], ['4-bang-nhap.html', 'Bảng nhập']]
const lookBtn = () => `<button class="b-look set-theme" data-look="${look()}" data-do="sheet" data-arg="look" aria-label="Giao diện: ${themeName(look())}"><i></i><span>${themeName(look())}</span></button>`
const levelTop = i => () => `<header class="room-bar"><span class="room-name">Biểu mẫu</span><nav class="room-tabs" aria-label="Bốn cấp nhập liệu">${LEVELS.map(([f, t], k) => `<a class="room-tab" href="${f}${location.search}"${k === i ? ' aria-current="page"' : ''}>${k + 1}. ${t}</a>`).join('')}</nav>${lookBtn()}</header>`

/* ── numbers of one try: real ones, counted while the page is used ── */
const M = { t0: 0, t1: 0, mouse: 0, keys: 0, cells: 0, errs: 0 }
const hit = kind => { const t = performance.now(); if (!M.t0) M.t0 = t; M.t1 = t; if (kind) M[kind]++; showM() }
const counted = e => e.target.closest?.('.app-main, .g-pop, .g-sug') && !e.target.closest('[data-nocount]')
addEventListener('pointerdown', e => { if (counted(e)) hit('mouse') }, true)
addEventListener('keydown', e => { if (!e.repeat && !['Control', 'Shift', 'Alt', 'Meta'].includes(e.key) && counted(e)) hit('keys') }, true)
const secs = () => (M.t1 - M.t0) / 1000
const time_ = s => s < 60 ? `${NF_(s, s < 10 ? 1 : 0)} giây` : `${Math.floor(s / 60)} phút ${Math.round(s % 60)} giây`
const NF_ = (n, d = 1) => n.toLocaleString('vi-VN', { maximumFractionDigits: d })
const FIG = { time: ['Thời gian', () => time_(secs())], mouse: ['Thao tác chuột', () => NF_(M.mouse)], keys: ['Thao tác bàn phím', () => NF_(M.keys)], errs: ['Lỗi dữ liệu', () => `${NF_(M.errs)} ô`], cells: ['Dữ liệu đã nhập', () => `${NF_(M.cells)} ô`], speed: ['Tốc độ nhập', () => secs() >= 1 && M.cells ? `${NF_(M.cells / secs())} ô/giây` : '0 ô/giây'] }
const figures = keys => `<dl class="m-figs">${keys.map(k => `<div><dt>${FIG[k][0]}</dt><dd data-m="${k}">${FIG[k][1]()}</dd></div>`).join('')}</dl>`
addEventListener('load', () => $('.room-tab[aria-current]')?.scrollIntoView({ inline: 'center', block: 'nearest' }))
let mq; function showM() { mq ??= requestAnimationFrame(() => { mq = null; $$('[data-m]').forEach(e => { const v = FIG[e.dataset.m][1](); if (e.textContent !== v) e.textContent = v }) }) }
const strip = keys => `<section class="m-strip" data-nocount aria-label="Số đo lần thử này"><h2>Lần thử này</h2>${figures(keys)}<button class="ui-btn ui-btn--ghost" data-do="again0">${icon('refresh')}Đo lại</button></section>`
DO.again0 = () => { Object.assign(M, { t0: 0, t1: 0, mouse: 0, keys: 0, cells: 0 }); showM() }

/* ── answers: kept while the page is redrawn ── */
const A = {}
const keepA = t => { if (!t.name) return; if (t.type === 'radio') A[t.name] = t.value; else if (t.type === 'checkbox') A[t.name] = $$(`[name="${t.name}"]`).filter(b => b.checked).map(b => b.value); else if (t.type !== 'file') A[t.name] = t.value }
for (const ev of ['input', 'change']) document.addEventListener(ev, e => keepA(e.target))
const putA = (root = document) => $$('input[name],select[name],textarea[name]', root).forEach(t => { const v = A[t.name]; if (t.type === 'number' && v === undefined) { keepA(t); return } if (v === undefined || t.type === 'file') return; if (/radio|checkbox/.test(t.type)) t.checked = [v].flat().includes(t.value); else t.value = v })
const BAD = {
  email: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : 'Email cần có dạng ten@vidu.vn.',
  phone: v => /^(\+84|0)\d{9,10}$/.test(v.replace(/[\s.-]/g, '')) ? '' : 'Số điện thoại có 10 hoặc 11 số, bắt đầu bằng 0.',
  link: v => /^https?:\/\/[^\s.]+\.\S+$/.test(v) ? '' : 'Link cần bắt đầu bằng https://',
}
/** What is wrong with one answer, or ''. */
function wrong(x) {
  const v = A[x.id], none = v === undefined || v === '' || v?.length === 0 || (x.type === 'number' && x.need && x.min === undefined && v === ''), f = $(`#v-${x.id} input[type=file]`)
  if (x.type === 'file' ? !f?.files.length : none) return x.need ? (['one', 'many', 'yesno', 'drop', 'scale', 'stars'].includes(x.type) ? 'Chọn một câu trả lời.' : 'Điền câu này rồi mới đi tiếp được.') : ''
  if (x.type === 'number') { if (x.min !== undefined && +v < x.min) return `Ít nhất là ${x.min}.`; if (x.maxv !== undefined && +v > x.maxv) return `Nhiều nhất là ${x.maxv}.` }
  return BAD[x.type]?.(v) ?? x.test?.(v) ?? ''
}
function mark(x, m = wrong(x)) { const el = $(`#v-${x.id}`); if (!el) return m; el.classList.toggle('bad', !!m); $('.f-err', el).textContent = m; const i = $('input,textarea,select', el); m ? i?.setAttribute('aria-invalid', 'true') : i?.removeAttribute('aria-invalid'); return m }
/** Checks a list of questions, marks each, goes to the first wrong one. */
function checkAll(list) { const bad = list.filter(x => mark(x)); M.errs = bad.length; showM(); if (bad.length) { const el = $(`#v-${bad[0].id}`); el.scrollIntoView({ block: 'center', behavior: 'smooth' }); $('input,textarea,select', el)?.focus({ preventScroll: true }) } return !bad.length }
/* a field is judged when it is left, never while it is being typed; a wrong one turns right at once */
let ALLQ = () => []
/* While the pointer is down nothing may move: an error line that pushes the page down made the click miss its button. */
let held = false; const later = []
document.addEventListener('pointerdown', () => { held = true }, true)
for (const ev of ['pointerup', 'pointercancel']) document.addEventListener(ev, () => setTimeout(() => { held = false; later.splice(0).forEach(f => f()) }), true)
document.addEventListener('focusout', e => { const x = e.target.name && ALLQ().find(y => y.id === e.target.name); if (!x || (A[x.id] ?? '') === '' || /radio|checkbox/.test(e.target.type)) return; const f = () => $(`#v-${x.id}`) && mark(x); held ? later.push(f) : f() })
const dateVi = s => s ? new Date(s + (s.length === 10 ? 'T00:00' : '')).toLocaleDateString('vi-VN', { weekday: 'short', day: 'numeric', month: 'numeric', year: 'numeric' }) : ''
const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10) }
