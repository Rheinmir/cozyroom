/* A table for typing many rows, with the habits of Excel. No library. Used by level 3 (small) and level 4 (full).
   new Grid({ cols, rows, use, changed, status, label }) → .el goes into the page.
   One hidden field always sits on the active cell and holds the focus: typing starts there, so Telex/VNI and
   input methods work from the first letter, and copy/paste are the real ones of the browser. */
const NF = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 3 }), money = n => NF.format(n)
/** "1.250.000", "1,250,000 ₫", "1.250,5", "0.125" → a number; anything else → NaN (the text is kept and marked). */
function num(raw) {
  let s = String(raw).replace(/vnđ|vnd|₫|đ|\s/gi, ''); if (!/^[-+]?[\d.,]+$/.test(s) || !/\d/.test(s)) return NaN
  const d = s.lastIndexOf('.'), k = s.lastIndexOf(',')
  if (d >= 0 && k >= 0) s = d > k ? s.split(',').join('') : s.split('.').join('').replace(',', '.')
  else if (d >= 0 || k >= 0) { const p = d >= 0 ? '.' : ','; s = /^[-+]?[1-9]\d{0,2}([.,]\d{3})+$/.test(s) ? s.split(p).join('') : s.replace(p, '.') }
  return Number(s)
}
/** The text Excel puts on the clipboard: tabs, line ends, and quotes around a cell that holds either. */
function tsv(t) {
  t = t.replace(/\r\n?/g, '\n').replace(/\n$/, ''); if (!t.includes('"')) return t.split('\n').map(l => l.split('\t'))
  const out = [[]]; let i = 0
  while (i <= t.length) {
    let v = ''
    if (t[i] === '"') { i++; while (i < t.length) { if (t[i] === '"') { if (t[i + 1] === '"') { v += '"'; i += 2; continue } i++; break } v += t[i++] } }
    while (i < t.length && t[i] !== '\t' && t[i] !== '\n') v += t[i++]
    out.at(-1).push(v.replace(/\n/g, ' ')); if (t[i] === '\n') out.push([]); i++
  }
  return out
}
const flat = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase()
let rowId = 0

class Grid {
  constructor(o) {
    Object.assign(this, { use: () => {}, changed: () => {}, status: () => {}, label: 'Bảng', rows: [], q: '', filt: {}, bad: false, past: [], next: [], locked: false, act: { r: 0, c: 0 }, anc: { r: 0, c: 0 }, head: { r: 0, c: 0 }, ed: null, ms: 0 }, o)
    this.touch = matchMedia('(pointer: coarse)').matches
    const e = this.el = document.createElement('div'); e.className = 'g'
    e.innerHTML = `<div class="g-box"><div class="g-canvas" role="grid" aria-label="${esc(this.label)}" aria-colcount="${this.cols.length}">
      <div class="g-head" role="row"><button type="button" class="g-no g-all" aria-label="Chọn cả bảng">#</button>${this.cols.map((c, i) => `<div class="g-th${c.num || c.calc ? ' n' : ''}" role="columnheader" data-h="${i}"><span>${c.t}</span><button type="button" class="g-fx" data-f="${i}" aria-label="Sắp xếp và lọc cột ${c.t}">${icon('chevron-down')}</button></div>`).join('')}<i></i></div>
      <div class="g-rows"></div><div class="g-sel" hidden></div><div class="g-copied" hidden></div><div class="g-fill" hidden></div><div class="g-act" hidden><b class="g-grip" title="Kéo để điền tiếp"></b></div>
      <input class="g-in" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Ô đang chọn"><p class="g-tip" hidden></p></div></div>
      <div class="g-none" hidden><p>Không có dòng nào khớp.</p><button type="button" class="ui-btn ui-btn--soft">Bỏ lọc</button></div>`
    const S = s => e.querySelector(s); this.box = S('.g-box'); this.canvas = S('.g-canvas'); this.headEl = S('.g-head'); this.body = S('.g-rows'); this.in = S('.g-in'); this.tip = S('.g-tip'); this.o = { sel: S('.g-sel'), cut: S('.g-copied'), fill: S('.g-fill'), act: S('.g-act') }; this.none = S('.g-none')
    this.box.addEventListener('scroll', () => { this.top = this.box.scrollTop; this.left = this.box.scrollLeft; this.sug(null); this.draw() }, { passive: true })
    new ResizeObserver(() => this.size()).observe(this.box)
    this.mouse(); this.keys(); this.none.querySelector('button').onclick = () => this.clearFilters()
    this.load(o.rows ?? [])
  }
  /* ── data ── */
  row(v = {}) { return { id: ++rowId, ...Object.fromEntries(this.cols.filter(c => !c.calc).map(c => [c.k, v[c.k] ?? ''])) } }
  load(rows) { this.rows = rows.map(r => this.row(r)); this.past = []; this.next = []; this.filt = {}; this.q = ''; this.bad = false; this.view = this.rows; this.check(); this.go(0, 0, false, true); this.box.scrollTop = 0; this.size(); this.changed() }
  val(r, c) { const k = this.cols[c]; return k.calc ? k.calc(r) : r[k.k] }
  show(r, c) { const v = this.val(r, c); return typeof v === 'number' ? money(v) : v ?? '' }
  clean(c, raw) { const k = this.cols[c], s = String(raw ?? '').replace(/\u00a0/g, ' ').trim(); if (s === '') return ''; if (k.num) { const n = num(s); return Number.isFinite(n) ? n : s } if (k.list) return k.list.find(x => flat(x) === flat(s)) ?? s; return k.up ? s.toUpperCase() : s }
  empty(r) { return this.cols.every(k => k.calc || r[k.k] === '') }
  check() {
    const seen = new Map(); this.bads = 0; this.sum = 0; this.filled = 0
    this.rows.forEach((r, i) => { r.e = null; r.n = i + 1; if (this.empty(r)) return; this.filled++
      for (const k of this.cols) { if (k.calc) { this.sum += k.calc(r) || 0; continue } let m = k.must && r[k.k] === '' ? k.must : r[k.k] === '' ? '' : k.bad?.(r[k.k]) ?? ''
        if (!m && k.once && r[k.k] !== '') { const d = seen.get(r[k.k]); if (d) m = `Trùng mã với dòng ${d}`; else seen.set(r[k.k], i + 1) }
        if (m) { (r.e ??= {})[k.k] = m; this.bads++ } } })
  }
  /** Every change goes through here, so each one can be taken back as a whole. */
  change(cells, { rows, keep } = {}) {
    if (this.locked) return
    const t = performance.now(), op = { cells: cells.map(([r, k, v]) => [r, k, r[k], v]).filter(x => x[2] !== x[3]), a: rows ? this.rows : null, b: rows ?? null, s: this.mark() }
    if (!op.cells.length && !rows) return
    this.past.push(op); if (this.past.length > 300) this.past.shift(); this.next = []; this.set(op, 1); if (keep) keep(); this.ms = performance.now() - t; this.typed?.(op.cells.filter(x => x[3] !== '').length); if (op.cells.some(x => this.cols.some(c => c.num && c.k === x[1]))) this.use('calc'); if (this.bads) this.use('valid'); return op
  }
  set(op, way) { for (const [r, k, a, b] of op.cells) r[k] = way > 0 ? b : a; const rows = way > 0 ? op.b : op.a; if (rows) this.rows = rows; this.check(); if (rows) this.look(); this.draw(true); this.changed() }
  mark() { return structuredClone([this.act, this.anc, this.head]) }
  undo() { this.stop(); const op = this.past.pop(); if (!op) return; this.next.push(op); this.set(op, -1); [this.act, this.anc, this.head] = structuredClone(op.s); this.use('undo'); this.fix(); this.see(); this.draw() }
  redo() { this.stop(); const op = this.next.pop(); if (!op) return; this.past.push(op); this.set(op, 1); this.use('undo'); this.fix(); this.see() }
  /* ── rows shown: search, filters, only the wrong ones ── */
  look() {
    const q = flat(this.q), f = Object.entries(this.filt), on = q || f.length || this.bad
    this.view = !on ? this.rows : this.rows.filter(r => r.fresh === this.lookNo || ((!this.bad || r.e) && (!q || this.cols.some((_, c) => flat(this.show(r, c)).includes(q) || flat(this.val(r, c)).includes(q))) && f.every(([c, v]) => v.has(this.show(r, +c)))))
    this.fix()
  }
  refilter() { this.lookNo = (this.lookNo ?? 0) + 1; this.look(); this.go(0, this.act.c, false, true); this.box.scrollTop = 0; this.draw(true); this.changed() }
  clearFilters() { this.q = ''; this.filt = {}; this.bad = false; this.refilter() }
  fix() { const n = Math.max(0, this.view.length - 1); for (const p of [this.act, this.anc, this.head]) p.r = Math.min(p.r, n) }
  sort(c, d) {
    const v = r => this.val(r, c), full = this.rows.filter(r => !this.empty(r)), rest = this.rows.filter(r => this.empty(r)), cmp = new Intl.Collator('vi', { numeric: true }).compare
    full.sort((a, b) => { const x = v(a), y = v(b), ex = x === '' || x == null, ey = y === '' || y == null; return ex || ey ? ex - ey : d * (typeof x === 'number' && typeof y === 'number' ? x - y : cmp(String(x), String(y))) })
    this.change([], { rows: [...full, ...rest] }); this.use('data')
  }
  picked() { const { r0, r1 } = this.range(); return this.view.slice(r0, r1 + 1) }
  insert(where = 1, n = 1) { const p = this.view[where < 0 ? this.range().r0 : this.range().r1], i = p ? this.rows.indexOf(p) + (where > 0 ? 1 : 0) : this.rows.length, add = Array.from({ length: n }, () => Object.assign(this.row(), { fresh: this.lookNo })); this.change([], { rows: [...this.rows.slice(0, i), ...add, ...this.rows.slice(i)] }); const r = this.view.indexOf(add[0]); this.go(Math.max(0, r), 0); this.use('rows') }
  append() { const add = Object.assign(this.row(), { fresh: this.lookNo }); this.change([], { rows: [...this.rows, add] }); this.go(this.view.length - 1, 0); this.use('rows') }
  dup() { const p = this.picked(); if (!p.length) return; const i = this.rows.indexOf(p.at(-1)) + 1, add = p.map(r => Object.assign(this.row(r), { fresh: this.lookNo })); this.change([], { rows: [...this.rows.slice(0, i), ...add, ...this.rows.slice(i)] }); this.typed?.(0); const r = this.view.indexOf(add[0]); this.go(r, 0); this.head = { r: r + add.length - 1, c: this.cols.length - 1 }; this.draw(); this.use('rows') }
  del() { const p = new Set(this.picked()); if (!p.size) return; const left = this.rows.filter(r => !p.has(r)); this.change([], { rows: left.length ? left : [this.row()] }); this.go(Math.min(this.range().r0, this.view.length - 1), this.act.c); this.use('rows'); toast(`Đã xóa ${p.size} dòng`, true) }
  /* ── clipboard ── */
  grid(raw) { const { r0, r1, c0, c1 } = this.range(), out = []; for (let r = r0; r <= r1; r++) { const l = []; for (let c = c0; c <= c1; c++) { const v = this.val(this.view[r], c); l.push(raw ? v ?? '' : this.show(this.view[r], c)) } out.push(l) } return out }
  static text(m) { return m.map(l => l.map(v => { const s = String(v); return /[\t\n"]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }).join('\t')).join('\r\n') }
  static html(m) { return `<table>${m.map(l => `<tr>${l.map(v => typeof v === 'number' ? `<td x:num="${v}">${v}</td>` : `<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</table>` }
  whole() { return [this.cols.map(c => c.t), ...this.view.filter(r => !this.empty(r)).map(r => this.cols.map((_, c) => this.val(r, c) ?? ''))] }
  paste(text) {
    if (this.locked) return
    let m = tsv(text), skip = 0, header = false; const R = this.range(), C = this.cols
    if (m.length > 1 && m[0].filter(x => C.some(c => flat(c.t) === flat(x.trim()))).length >= Math.min(2, m[0].length)) { m = m.slice(1); header = true }
    if (!m.length) return
    const cells = [], w = Math.max(...m.map(l => l.length)), one = m.length === 1 && w === 1, H = R.r1 - R.r0 + 1, W = R.c1 - R.c0 + 1
    const tall = one || (H % m.length === 0 && H > m.length) ? H : m.length, wide = one || (W % w === 0 && W > w) ? W : w
    const add = Array.from({ length: Math.max(0, R.r0 + tall - this.view.length) }, () => Object.assign(this.row(), { fresh: this.lookNo })), at = i => this.view[R.r0 + i] ?? add[R.r0 + i - this.view.length]
    for (let i = 0; i < tall; i++) for (let j = 0; j < wide; j++) { const c = R.c0 + j, v = m[i % m.length][j % w]; if (v === undefined) continue; if (c >= C.length) { skip++; continue } if (C[c].calc) continue; cells.push([at(i), C[c].k, this.clean(c, v)]) }
    const b0 = this.bads, op = this.change(cells, add.length ? { rows: [...this.rows, ...add] } : {}); this.use('clip'); if (!op) return
    this.anc = { r: R.r0, c: R.c0 }; this.act = { ...this.anc }; this.head = { r: R.r0 + tall - 1, c: Math.min(C.length - 1, R.c0 + wide - 1) }; this.draw(); const bad = this.bads - b0; if (bad > 0) this.use('recover')
    toast(`Đã dán ${money(cells.length)} ô${add.length ? `, thêm ${money(add.length)} dòng` : ''}${header ? ', bỏ dòng tiêu đề' : ''}${skip ? `, bỏ ${money(skip)} ô thừa cột` : ''}${bad > 0 ? `. ${money(bad)} ô cần sửa` : ''}`, true)
  }
  wipe() { const { r0, r1, c0, c1 } = this.range(), cells = []; for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) if (!this.cols[c].calc) cells.push([this.view[r], this.cols[c].k, '']); this.change(cells); if (cells.length > 1) this.use('bulk') }
  /* ── fill: copy down, or go on with a series ── */
  series(v, c, i) { // value number i after the list v
    const n = v.length, a = v.map(Number)
    if (n > 1 && this.cols[c].num && v.every(x => typeof x === 'number')) { const d = a[1] - a[0]; if (a.every((x, j) => !j || Math.abs(x - a[j - 1] - d) < 1e-9)) return a[n - 1] + d * (i + 1) }
    if (this.cols[c].once) { const m = v.map(x => String(x).match(/^(.*?)(\d+)$/)); if (m.every(x => x && x[1] === m[0][1])) { const k = m.map(x => +x[2]), d = n > 1 ? k[1] - k[0] : 1; if (k.every((x, j) => !j || x - k[j - 1] === d)) { const y = k[n - 1] + d * (i + 1); if (y >= 0) return m[0][1] + String(y).padStart(m[0][2].length, '0') } } }
    return v[i % n]
  }
  fillTo(t) { // t: the range after the drag, t.way: down, up, right, left
    const R = this.range(), cells = [], C = this.cols, get = (r, c) => this.view[r][C[c].k]
    if (t.way === 'down' || t.way === 'up') for (let c = R.c0; c <= R.c1; c++) { if (C[c].calc) continue; const v = []; for (let r = R.r0; r <= R.r1; r++) v.push(get(r, c)); if (t.way === 'up') v.reverse(); const n = t.way === 'down' ? t.r1 - R.r1 : R.r0 - t.r0; for (let i = 0; i < n; i++) cells.push([this.view[t.way === 'down' ? R.r1 + 1 + i : R.r0 - 1 - i], C[c].k, this.series(v, c, i)]) }
    else for (let r = R.r0; r <= R.r1; r++) { const n = t.way === 'right' ? t.c1 - R.c1 : R.c0 - t.c0; for (let i = 0; i < n; i++) { const c = t.way === 'right' ? R.c1 + 1 + i : R.c0 - 1 - i; if (!C[c].calc && !C[R.c0].calc) cells.push([this.view[r], C[c].k, this.clean(c, get(r, R.c0))]) } }
    this.change(cells); this.anc = { r: t.r0, c: t.c0 }; this.head = { r: t.r1, c: t.c1 }; this.act = { ...this.anc }; this.draw(); this.use('fill')
  }
  fillDown() { let { r0, r1, c0, c1 } = this.range(); const cells = [], from = r0 === r1 ? r0 - 1 : r0; if (from < 0) return; for (let c = c0; c <= c1; c++) if (!this.cols[c].calc) for (let r = from + 1; r <= r1; r++) cells.push([this.view[r], this.cols[c].k, this.view[from][this.cols[c].k]]); this.change(cells); this.use('fill') }
  /* ── selection ── */
  range() { const { anc: a, head: h } = this; return { r0: Math.min(a.r, h.r), r1: Math.max(a.r, h.r), c0: Math.min(a.c, h.c), c1: Math.max(a.c, h.c) } }
  go(r, c, ext, quiet) { r = Math.max(0, Math.min(this.view.length - 1, r)); c = Math.max(0, Math.min(this.cols.length - 1, c)); this.head = { r, c }; if (!ext) { this.act = { r, c }; this.anc = { r, c } } else if (!quiet) this.use('select'); if (!quiet) { this.see(); this.draw() } }
  all() { this.anc = { r: 0, c: 0 }; this.act = { r: 0, c: 0 }; this.head = { r: this.view.length - 1, c: this.cols.length - 1 }; this.draw(); this.use('select') }
  line(r, r2 = r) { this.anc = { r, c: 0 }; this.act = { r, c: 0 }; this.head = { r: r2, c: this.cols.length - 1 }; this.draw(); this.use('select') }
  column(c, c2 = c) { this.anc = { r: 0, c }; this.act = { r: 0, c }; this.head = { r: this.view.length - 1, c: c2 }; this.draw(); this.use('select') }
  /** Ctrl + arrow: to the edge of the filled block, as in Excel */
  edge(p, dr, dc) { const full = (r, c) => { const v = this.view[r] && this.val(this.view[r], c); return v !== '' && v != null }, ok = (r, c) => r >= 0 && c >= 0 && r < this.view.length && c < this.cols.length; let { r, c } = p; const run = full(r, c) && ok(r + dr, c + dc) && full(r + dr, c + dc); while (ok(r + dr, c + dc)) { if (run && !full(r + dr, c + dc)) break; r += dr; c += dc; if (!run && full(r, c)) break } return { r, c } }
  see() { const { r, c } = this.head, b = this.box, y = r * this.RH, h = b.clientHeight - this.HH; if (y < b.scrollTop) b.scrollTop = y; else if (y + this.RH > b.scrollTop + h) b.scrollTop = y + this.RH - h + 2; const x = this.xs[c], x2 = this.xs[c + 1], L = this.xs[0]; if (x - L < b.scrollLeft) b.scrollLeft = x - L; else if (x2 > b.scrollLeft + b.clientWidth) b.scrollLeft = Math.min(x - L, x2 - b.clientWidth + 2) }
  /* ── typing ── */
  start(mode, value) { if (this.locked) return; const { r, c } = this.act, k = this.cols[c]; if (k.calc) { toast('Cột này tự tính từ số lượng và đơn giá'); this.sync(); return } this.ed = { mode, r, c }; if (value === undefined) { const v = this.view[r][k.k]; this.in.value = typeof v === 'number' ? String(v).replace('.', ',') : v } this.in.classList.add('on'); this.place(); if (value === undefined) { this.in.focus({ preventScroll: true }); this.in.setSelectionRange(this.in.value.length, this.in.value.length) } this.offer(); this.tip.hidden = true }
  stop(save = true, spread) {
    const e = this.ed; if (!e) return; this.ed = null; this.in.classList.remove('on'); this.sug(null); if (!save) { this.sync(); return }
    const row = this.view[e.r], k = this.cols[e.c], v = this.clean(e.c, this.in.value), cells = []
    if (spread) { const R = this.range(); for (let r = R.r0; r <= R.r1; r++) for (let c = R.c0; c <= R.c1; c++) if (!this.cols[c].calc) cells.push([this.view[r], this.cols[c].k, this.clean(c, this.in.value)]); this.use('bulk') } else cells.push([row, k.k, v])
    if (!spread && k.from) { const hit = k.from.find(x => x[k.k] === v); if (hit) for (const o of this.cols) if (!o.calc && o !== k && row[o.k] === '' && hit[o.k] !== undefined) cells.push([row, o.k, hit[o.k]]) }
    if (this.change(cells)) this.use('edit'); this.sync()
  }
  offer() { const k = this.cols[this.ed.c], src = k.list?.map(x => [x]) ?? k.from?.map(x => [x[k.k], x[k.also]]); if (!src) return; const q = flat(this.in.value), hit = src.filter(x => !q || x.some(y => flat(y).includes(q))).slice(0, 7); this.sug(hit.length && !(hit.length === 1 && flat(hit[0][0]) === q) ? hit : null) }
  sug(list) { document.querySelector('.g-sug')?.remove(); this.sg = null; if (!list) return; const b = this.in.getBoundingClientRect(), d = document.createElement('div'); d.className = 'g-sug'; d.setAttribute('role', 'listbox'); d.innerHTML = list.map((x, i) => `<button type="button" role="option" data-i="${i}" tabindex="-1"><b>${esc(x[0])}</b>${x[1] ? `<span>${esc(x[1])}</span>` : ''}</button>`).join(''); document.body.append(d); const h = d.offsetHeight, up = b.bottom + h > innerHeight - 8 && b.top > h; d.style.cssText = `left:${Math.max(8, Math.min(b.left, innerWidth - d.offsetWidth - 8))}px;top:${up ? b.top - h - 2 : b.bottom + 2}px`; this.sg = { d, list, i: -1 }; d.onpointerdown = e => { const x = e.target.closest('button'); if (!x) return; e.preventDefault(); this.in.value = list[+x.dataset.i][0]; this.sug(null); this.step(1, 0) } }
  sugMove(n) { const g = this.sg; g.i = (g.i + n + g.list.length) % g.list.length;[...g.d.children].forEach((b, i) => b.setAttribute('aria-selected', i === g.i)) }
  /** After Enter or Tab: next cell, inside the selected block when there is one; a new row after the last one. */
  step(dr, dc) {
    this.stop(); const R = this.range(), many = R.r0 !== R.r1 || R.c0 !== R.c1; let { r, c } = this.act
    if (many) { do { r += dr; c += dc; if (r > R.r1) { r = R.r0; c++ } if (r < R.r0) { r = R.r1; c-- } if (c > R.c1) { c = R.c0; r++ } if (c < R.c0) { c = R.c1; r-- } if (r > R.r1) r = R.r0; if (r < R.r0) r = R.r1 } while (this.cols[c].calc && R.c0 !== R.c1); this.act = { r, c }; const h = this.head; this.head = this.act; this.see(); this.head = h; this.draw(); return }
    if (dc) { this.tc ??= c; do { c += dc; if (c >= this.cols.length) { c = 0; r++ } if (c < 0) { c = this.cols.length - 1; r-- } } while (this.cols[c].calc); if (r < 0) return } else { if (dr > 0 && this.tc != null) c = this.tc; this.tc = null; r += dr }
    if (r >= this.view.length) { if (this.locked || this.empty(this.view[this.view.length - 1])) r = this.view.length - 1; else { this.append(); r = this.view.length - 1 } }
    this.go(r, c)
  }
  on() { return this.live }
  keys() {
    const i = this.in; let made = false
    i.addEventListener('focus', () => { this.live = true; this.draw() }); i.addEventListener('blur', () => { if (this.ed && !document.hidden) this.stop(); this.live = false; this.draw() })
    i.addEventListener('input', () => { if (this.locked) { this.sync(); return } if (!this.ed) { const v = i.value; this.start('type', v); if (!this.ed) return } this.offer() })
    i.addEventListener('copy', e => this.copyEvent(e)); i.addEventListener('cut', e => { if (this.ed) return; this.copyEvent(e); this.wipe() })
    i.addEventListener('paste', e => { if (this.ed) return; e.preventDefault(); this.paste(e.clipboardData.getData('text/plain')) })
    i.addEventListener('dblclick', () => { if (!this.ed) this.start('edit') })
    i.addEventListener('keydown', e => {
      if (e.isComposing || e.key === 'Process') return
      const mod = e.ctrlKey || e.metaKey, K = e.key, low = K.toLowerCase(), arrow = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[K], stop = () => { e.preventDefault(); e.stopPropagation() }
      if (this.ed) {
        if (this.sg && arrow?.[0]) { stop(); this.sugMove(arrow[0]); return }
        if (K === 'Enter' || K === 'Tab') { stop(); if (this.sg?.i >= 0) i.value = this.sg.list[this.sg.i][0]; if (mod) { this.stop(true, true); return } const d = e.shiftKey ? -1 : 1; this.use('keys'); K === 'Enter' ? this.step(d, 0) : this.step(0, d); return }
        if (K === 'Escape') { stop(); if (this.sg) this.sug(null); else this.stop(false); return }
        if (K === 'F2') { stop(); this.ed.mode = this.ed.mode === 'type' ? 'edit' : 'type'; return }
        if (arrow && this.ed.mode === 'type' && !e.shiftKey && !mod) { stop(); this.stop(); this.go(this.act.r + arrow[0], this.act.c + arrow[1]) }
        return
      }
      if (arrow) { stop(); this.tc = null; const p = e.shiftKey ? this.head : this.act, t = mod ? this.edge(p, ...arrow) : { r: p.r + arrow[0], c: p.c + arrow[1] }; this.use('keys'); this.go(t.r, t.c, e.shiftKey); return }
      if (K === 'Enter' || K === 'Tab') { stop(); if (mod) return; const d = e.shiftKey ? -1 : 1; this.use('keys'); K === 'Enter' ? this.step(d, 0) : this.step(0, d); return }
      if (K === 'F2') { stop(); this.start('edit'); return }
      if (K === 'Delete' || K === 'Backspace') { stop(); this.wipe(); return }
      if (K === 'Home' || K === 'End') { stop(); const c = K === 'Home' ? 0 : this.cols.length - 1, p = e.shiftKey ? this.head : this.act; this.go(mod ? (K === 'Home' ? 0 : this.view.length - 1) : p.r, c, e.shiftKey); return }
      if (K === 'PageDown' || K === 'PageUp') { stop(); const n = Math.max(1, Math.floor((this.box.clientHeight - this.HH) / this.RH) - 1), p = e.shiftKey ? this.head : this.act; this.go(p.r + (K === 'PageDown' ? n : -n), p.c, e.shiftKey); return }
      if (K === 'Escape') { stop(); if (this.cp) { this.cp = null; this.draw() } else (this.leave ?? (() => i.blur()))(); return }
      if (K === ' ' && (e.shiftKey || mod)) { stop(); e.shiftKey ? this.line(this.act.r) : this.column(this.act.c); return }
      if (!mod || e.altKey) return
      if (low === 'a') { stop(); this.all() } else if (low === 'z') { stop(); e.shiftKey ? this.redo() : this.undo() } else if (low === 'y') { stop(); this.redo() } else if (low === 'd') { stop(); this.fillDown() } else if (low === 'f' && this.find) { stop(); this.find() }
    })
  }
  copyEvent(e) { if (this.ed) return; e.preventDefault(); const m = this.grid(true); e.clipboardData.setData('text/plain', Grid.text(m)); e.clipboardData.setData('text/html', Grid.html(m)); this.cp = this.range(); this.draw(); this.use('clip') }
  /* ── mouse and finger ── */
  at(x, y) { const b = this.canvas.getBoundingClientRect(), r = Math.floor((y - b.top - this.HH) / this.RH); let c = this.cols.length - 1; while (c > 0 && x - b.left < this.xs[c]) c--; return { r: Math.max(0, Math.min(this.view.length - 1, r)), c } }
  drag(e, move, done) { // follows the pointer, and rolls the table when it comes near an edge
    let x = e.clientX, y = e.clientY, t; const roll = () => { const b = this.box.getBoundingClientRect(), v = (p, a, z) => p < a ? -Math.min(24, (a - p) / 3 + 2) : p > z ? Math.min(24, (p - z) / 3 + 2) : 0, dy = v(y, b.top + this.HH, b.bottom - 6), dx = v(x, b.left + this.xs[0], b.right - 6); if (dx || dy) { this.box.scrollBy(dx, dy); move(this.at(x, y)) } t = requestAnimationFrame(roll) }
    const mv = m => { x = m.clientX; y = m.clientY; move(this.at(x, y)) }, end = () => { cancelAnimationFrame(t); removeEventListener('pointermove', mv); removeEventListener('pointerup', end); removeEventListener('pointercancel', end); done?.() }
    addEventListener('pointermove', mv); addEventListener('pointerup', end); addEventListener('pointercancel', end); t = requestAnimationFrame(roll)
  }
  grab() { if (!this.touch) this.in.focus({ preventScroll: true }) }
  mouse() {
    this.canvas.addEventListener('pointerdown', e => {
      const t = e.target; if (e.button || t === this.in) return
      if (t.closest('.g-grip')) { e.preventDefault(); this.stop(); this.fillDrag(e); return }
      if (t.closest('.g-fx, .g-more')) { if (e.pointerType !== 'touch') { e.preventDefault(); const i = t.closest('.g-fx')?.dataset.f, r = t.closest('.g-r')?.dataset.r, B = t.closest('button').getBoundingClientRect(); this.stop(); this.menu(i, r, B) } return }   // on the press: saving the cell redraws the rows, and a click would lose its button
      const no = t.closest('.g-no'), th = t.closest('.g-th'), cell = t.closest('.g-c'); if (!no && !th && !cell) return
      if (e.pointerType === 'touch') return   // a finger scrolls; its tap comes as a click
      e.preventDefault(); this.stop(); this.tc = null; const p = this.at(e.clientX, e.clientY)
      if (t.closest('.g-all')) this.all()
      else if (th) { const c0 = e.shiftKey ? this.anc.c : p.c; this.column(c0, p.c); this.drag(e, m => { this.head.c = m.c; this.draw() }) }
      else if (no) { const r0 = e.shiftKey ? this.anc.r : p.r; this.line(r0, p.r); this.drag(e, m => { this.head.r = m.r; this.draw() }) }
      else { this.go(p.r, p.c, e.shiftKey); let was = p; this.drag(e, m => { if (m.r !== was.r || m.c !== was.c) { was = m; this.head = m; this.use('select'); this.draw() } }) }
      this.grab()
    })
    this.canvas.addEventListener('click', e => {
      const t = e.target, b = t.closest('.g-fx, .g-more')
      if (b) { if (e.pointerType === 'touch' || !e.detail) this.menu(b.dataset.f, b.closest('.g-r')?.dataset.r, b.getBoundingClientRect()); return }
      if (e.pointerType !== 'touch') return
      if (t.closest('.g-all')) { this.all(); return } const p = this.at(e.clientX, e.clientY)
      if (t.closest('.g-no')) this.line(p.r); else if (t.closest('.g-th')) this.column(p.c); else if (t.closest('.g-c')) { if (this.ext) { this.go(p.r, p.c, true); return } if (!this.ed && p.r === this.act.r && p.c === this.act.c && this.o.act.hidden === false && this.tapped) this.start('edit'); else { this.stop(); this.go(p.r, p.c) } this.tapped = true }
    })
    this.canvas.addEventListener('dblclick', e => { if (e.target.closest('.g-c')) this.start('edit') })
    this.canvas.addEventListener('contextmenu', e => { const c = e.target.closest('.g-c, .g-no'); if (!c || !this.rowMenu || e.target === this.in) return; e.preventDefault(); const p = this.at(e.clientX, e.clientY), R = this.range(); if (p.r < R.r0 || p.r > R.r1) this.go(p.r, p.c); this.rowMenu({ getBoundingClientRect: () => new DOMRect(e.clientX, e.clientY, 0, 0) }) })
    this.o.act.querySelector('.g-grip').addEventListener('dblclick', e => { e.stopPropagation(); const R = this.range(); let r = R.r1; const near = R.c0 > 0 ? R.c0 - 1 : R.c1 + 1; while (this.view[r + 1] && this.val(this.view[r + 1], near) !== '' && !this.empty(this.view[r + 1])) r++; if (r > R.r1) this.fillTo({ ...R, r1: r, way: 'down' }) })
  }
  menu(col, row, B) { const from = { getBoundingClientRect: () => B }; if (col !== undefined) { this.colMenu?.(+col, from); return } const r = +row, R = this.range(); if (r < R.r0 || r > R.r1 || R.c1 - R.c0 < this.cols.length - 1) this.line(r); this.rowMenu?.(from) }
  fillDrag(e) {
    if (this.locked) return
    const R = this.range(); let t = null
    this.drag(e, p => { const d = { down: p.r - R.r1, up: R.r0 - p.r, right: p.c - R.c1, left: R.c0 - p.c }, way = Object.keys(d).reduce((a, b) => d[b] > d[a] ? b : a); t = d[way] <= 0 ? null : { ...R, way, ...(way === 'down' ? { r1: p.r } : way === 'up' ? { r0: p.r } : way === 'right' ? { c1: p.c } : { c0: p.c }) }; this.o.fill.hidden = !t; if (t) this.rect(this.o.fill, t) }, () => { this.o.fill.hidden = true; if (t) this.fillTo(t); this.grab() })
  }
  /* ── drawing: only the rows on screen exist in the page, so 10.000 rows cost the same as 20 ── */
  size() {
    const phone = innerWidth < 900; this.RH = phone ? 46 : 40; this.HH = 44; const no = phone ? 44 : 52, more = 46, W = this.box.clientWidth; if (!W) return
    const w = this.cols.map(c => phone ? c.wp ?? c.w : c.w), extra = W - no - more - w.reduce((a, b) => a + b, 0); const g = this.cols.findIndex(c => c.grow); if (extra > 0) w[g] += extra; else if (!phone) w[g] = Math.max(128, w[g] + extra)   // a little too wide: the name gives way, so the total is never cut
    this.xs = [no]; w.forEach(x => this.xs.push(this.xs.at(-1) + x)); this.W = this.xs.at(-1) + more; const s = this.canvas.style; s.width = this.W + 'px'; s.setProperty('--rh', this.RH + 'px'); s.setProperty('--hh', this.HH + 'px'); s.setProperty('--cols', `${no}px ${w.map(x => x + 'px').join(' ')} ${more}px`); this.draw(true)
  }
  rect(el, { r0, r1, c0, c1 }) { const x = this.xs[c0], y = this.HH + r0 * this.RH; el.style.cssText = `transform:translate(${x}px,${y}px);width:${this.xs[c1 + 1] - x}px;height:${(r1 - r0 + 1) * this.RH}px` }
  draw(all) {
    if (!this.xs) return
    const n = this.view.length, top = this.box.scrollTop, a = Math.max(0, Math.floor(top / this.RH) - 6), b = Math.min(n, Math.ceil((top + this.box.clientHeight) / this.RH) + 6), R = this.range(), sig = [a, b, R.r0, R.r1, R.c0, R.c1].join()
    if (all || sig !== this.sig) {
      this.sig = sig; this.canvas.style.height = this.HH + n * this.RH + 'px'; this.canvas.setAttribute('aria-rowcount', n)
      let h = ''
      for (let r = a; r < b; r++) { const x = this.view[r], on = r >= R.r0 && r <= R.r1
        h += `<div class="g-r" role="row" data-r="${r}" style="transform:translateY(${r * this.RH}px)"><div class="g-no${on ? ' on' : ''}${x.e ? ' bad' : ''}" role="rowheader"${x.e ? ` title="Dòng ${x.n}: ${Object.keys(x.e).length} ô cần sửa"` : ''}>${x.n}</div>`
        for (let c = 0; c < this.cols.length; c++) { const k = this.cols[c], bad = x.e?.[k.k], v = this.show(x, c); h += `<div class="g-c${k.num || k.calc ? ' n' : ''}${k.calc ? ' calc' : ''}${bad ? ' bad' : ''}" role="gridcell"${bad ? ` title="${esc(bad)}" aria-invalid="true"` : ''}><span>${esc(v)}</span></div>` }
        h += `<button type="button" class="g-more" tabindex="-1" aria-label="Việc với dòng ${x.n}">${icon('more-horizontal')}</button></div>` }
      this.body.innerHTML = h
      this.headEl.querySelectorAll('.g-th').forEach((e, c) => { e.classList.toggle('on', c >= R.c0 && c <= R.c1); e.classList.toggle('filtered', !!this.filt[c]) })
    }
    const o = this.o, many = R.r0 !== R.r1 || R.c0 !== R.c1; this.none.hidden = n > 0; o.act.hidden = !n; o.sel.hidden = !n || !many; o.cut.hidden = !this.cp || !n
    if (n) { if (many) this.rect(o.sel, R); this.rect(o.act, { r0: this.act.r, r1: this.act.r, c0: this.act.c, c1: this.act.c }); o.act.classList.toggle('live', !!this.live || this.touch); const g = o.act.firstChild; g.style.transform = `translate(${this.xs[R.c1 + 1] - this.xs[this.act.c + 1]}px,${(R.r1 - this.act.r) * this.RH}px)`; g.hidden = this.locked || !!this.ed; if (this.cp) this.rect(o.cut, this.cp) }
    this.sync(); this.info()
  }
  place() { const { r, c } = this.act; this.in.style.cssText = `transform:translate(${this.xs[c]}px,${this.HH + r * this.RH}px);width:${this.xs[c + 1] - this.xs[c]}px;height:${this.RH}px;text-align:${this.cols[c].num ? 'right' : 'left'}` }
  sync() { // the hidden field follows the active cell; its text is selected, so the first letter replaces it and Ctrl+C always works
    if (this.ed || !this.view.length) return; this.place(); const { r, c } = this.act, x = this.view[r], v = String(this.show(x, c)) || ' '; this.in.inputMode = this.cols[c].num ? 'decimal' : 'text'; this.in.setAttribute('aria-label', `${this.cols[c].t}, dòng ${x.n}`)
    if (this.in.value !== v) this.in.value = v; if (document.activeElement === this.in) this.in.select()
    const m = x.e?.[this.cols[c].k]; this.tip.hidden = !m || (!this.live && !this.touch); if (m && !this.tip.hidden) { this.tip.textContent = m; const low = (r + 1) * this.RH - this.box.scrollTop + 40 > this.box.clientHeight - this.HH; this.tip.style.transform = `translate(${this.xs[c]}px,${this.HH + (low ? r * this.RH - 34 : (r + 1) * this.RH + 3)}px)` }
  }
  info() { const R = this.range(), n = (R.r1 - R.r0 + 1) * (R.c1 - R.c0 + 1); if (n < 2 || !this.view.length) { this.status(''); return } let k = 0, s = 0; for (let r = R.r0; r <= R.r1; r++) for (let c = R.c0; c <= R.c1; c++) { const v = this.val(this.view[r], c); if (typeof v === 'number') { k++; s += v } } this.status(`Đang chọn ${money(n)} ô${k > 1 ? `. Tổng ${money(s)}, trung bình ${money(s / k)}` : ''}`) }
  toBad() { const n = this.view.length, from = this.act.r; for (let i = 0; i < n; i++) { const r = (from + (this.view[from].e && i === 0 ? 0 : 0) + i) % n, x = this.view[r]; if (!x.e) continue; const list = this.cols.map((k, c) => x.e[k.k] ? c : -1).filter(c => c >= 0), c = i === 0 ? list.find(c => c > this.act.c) : list[0]; if (c === undefined) continue; this.go(r, c); this.grab(); return } const r = this.view.findIndex(x => x.e); if (r >= 0) { this.go(r, this.cols.findIndex(k => this.view[r].e[k.k])); this.grab() } }
}

/* ── the menus of a column and of a row: next to the pointer on a computer, from the bottom on a phone ── */
function pop(from, html, on) {
  document.querySelector('.g-pop')?.closeIt(); const s = document.createElement('div'), d = document.createElement('div'); s.className = 'ui-scrim ui-scrim--clear'; d.className = 'ui-sheet g-pop'; d.setAttribute('role', 'dialog'); d.innerHTML = html
  document.body.append(s, d); const back = document.activeElement
  d.closeIt = () => { s.remove(); d.remove(); removeEventListener('keydown', esc_, true) }; const esc_ = e => { if (e.key === 'Escape') { e.stopPropagation(); d.closeIt(); back?.focus?.({ preventScroll: true }) } }; addEventListener('keydown', esc_, true)
  if (innerWidth >= 900) { const b = from.getBoundingClientRect(), w = d.offsetWidth, h = d.offsetHeight; d.style.cssText = `left:${Math.max(8, Math.min(b.left, innerWidth - w - 8))}px;top:${Math.max(8, Math.min(b.bottom + 4, innerHeight - h - 8))}px;right:auto;bottom:auto` }
  s.onpointerdown = e => { e.preventDefault(); d.closeIt() }; d.onclick = e => { const b = e.target.closest('[data-p]'); if (b) on(b.dataset.p, d) }; return d
}
const item_ = (p, ic, l, more = '') => `<button type="button" class="ui-menu-item${more}" data-p="${p}">${icon(ic)}<span class="ui-menu-label">${l}</span></button>`
function gridMenus(G) {
  G.colMenu = (c, from) => {
    const k = G.cols[c], count = new Map(); for (const r of G.rows) if (!G.empty(r)) { const v = G.show(r, c); count.set(v, (count.get(v) ?? 0) + 1) }
    const all = [...count].sort((a, b) => new Intl.Collator('vi', { numeric: true }).compare(a[0], b[0])), set = G.filt[c]
    const list = q => all.filter(x => !q || flat(x[0]).includes(flat(q))).slice(0, 80).map(([v, n]) => `<label class="g-opt"><input type="checkbox" value="${esc(v)}" ${!set || set.has(v) ? 'checked' : ''}><span>${v === '' ? 'Ô trống' : esc(v)}</span><b>${money(n)}</b></label>`).join('')
    const words = k.num || k.calc ? ['Nhỏ đến lớn', 'Lớn đến nhỏ'] : ['A đến Z', 'Z đến A']
    const d = pop(from, `<h2>${k.t}</h2><div class="ui-menu">${item_('up', 'sort', words[0])}${item_('down', 'sort', words[1])}</div><input class="f-in" type="search" placeholder="Lọc ${k.t.toLowerCase()}" aria-label="Tìm giá trị để lọc"><div class="g-opts">${list('')}</div><div class="g-popend"><button type="button" class="ui-btn ui-btn--ghost" data-p="clear">Bỏ lọc</button><button type="button" class="ui-btn ui-btn--solid" data-p="ok">Lọc</button></div>`, p => {
      if (p === 'up' || p === 'down') G.sort(c, p === 'up' ? 1 : -1)
      else if (p === 'clear') { delete G.filt[c]; G.refilter() }
      else { const boxes = [...d.querySelectorAll('.g-opts input')], on = boxes.filter(b => b.checked).map(b => b.value), typed = d.querySelector('[type=search]').value; if (on.length === all.length || (!typed && on.length === boxes.length)) delete G.filt[c]; else G.filt[c] = new Set(on); G.refilter(); G.use('data') }
      d.closeIt(); G.grab()
    })
    d.querySelector('[type=search]').oninput = e => { d.querySelector('.g-opts').innerHTML = list(e.target.value) }
    d.querySelector('[type=search]').onkeydown = e => { if (e.key === 'Enter') d.querySelector('[data-p=ok]').click() }
  }
  G.rowMenu = from => {
    const n = G.picked().length, w = n > 1 ? `${money(n)} dòng` : 'dòng này'
    const d = pop(from, `<div class="ui-menu">${G.locked ? '' : item_('above', 'plus', 'Thêm dòng ở trên') + item_('below', 'plus', 'Thêm dòng ở dưới') + item_('dup', 'copy', 'Nhân bản ' + w)}${item_('copy', 'copy', 'Chép ' + w)}${G.locked ? '' : item_('del', 'trash', 'Xóa ' + w, ' ui-menu-item--danger')}</div>`, p => {
      d.closeIt(); if (p === 'above') G.insert(-1); if (p === 'below') G.insert(1); if (p === 'dup') G.dup(); if (p === 'del') G.del(); if (p === 'copy') { const R = G.range(); G.anc.c = 0; G.head.c = G.cols.length - 1; toClip(G.grid(true)).then(ok => { toast(ok ? `Đã chép ${money(R.r1 - R.r0 + 1)} dòng` : 'Trình duyệt chưa cho chép'); if (ok) G.use('clip') }) } G.grab()
    })
  }
  return G
}
async function toClip(m) {
  const text = Grid.text(m)
  try { await navigator.clipboard.write([new ClipboardItem({ 'text/plain': new Blob([text], { type: 'text/plain' }), 'text/html': new Blob([Grid.html(m)], { type: 'text/html' }) })]); return true } catch { /* older browser, or the page is not on https */ }
  const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; document.body.append(t); t.select(); const ok = document.execCommand('copy'); t.remove(); return ok
}
/* ── the materials both levels work with ── */
const UNITS = ['Bao', 'Cây', 'Viên', 'Thùng', 'Kg', 'Mét', 'Cái', 'Bộ', 'Cuộn', 'Hộp', 'Khối', 'Tấm']
const STOCK = [['Xi măng PCB40', 'Bao', 87000], ['Thép phi 10', 'Cây', 170000], ['Gạch ống 8x18', 'Viên', 1500], ['Sơn nước nội thất', 'Thùng', 1500000], ['Cát xây tô', 'Khối', 320000], ['Đá 1x2', 'Khối', 410000], ['Ống nhựa PVC 27', 'Mét', 18500], ['Dây điện 2.5', 'Cuộn', 690000], ['Ổ cắm đôi', 'Cái', 62000], ['Công tắc đơn', 'Cái', 38000], ['Đèn LED 12 W', 'Cái', 74000], ['Keo dán gạch', 'Bao', 165000], ['Gạch men 60x60', 'Hộp', 245000], ['Bột trét tường', 'Bao', 210000], ['Vít tự khoan', 'Hộp', 55000], ['Bản lề cửa', 'Bộ', 48000], ['Khóa tay nắm', 'Bộ', 285000], ['Tôn lạnh', 'Mét', 96000], ['Thép hộp 40x80', 'Cây', 358000], ['Que hàn', 'Kg', 42000], ['Lưới mắt cáo', 'Cuộn', 520000], ['Tấm thạch cao', 'Tấm', 128000], ['Băng keo điện', 'Cuộn', 9000], ['Bồn rửa inox', 'Cái', 1250000]].map(([name, unit, price], i) => ({ code: 'VT-' + String(i + 1).padStart(3, '0'), name, unit, price }))
const FOUR = [200, 100, 3500, 4].map((qty, i) => ({ ...STOCK[i], qty }))
/** n rows that are always the same ones: the stock again and again, with its own code and amount for every row */
const many = n => Array.from({ length: n }, (_, i) => { const s = STOCK[i % STOCK.length], lot = Math.floor(i / STOCK.length); return { ...s, code: 'VT-' + String(i + 1).padStart(3, '0'), name: lot ? `${s.name}, lô ${lot + 1}` : s.name, qty: 1 + (i * 7919) % 97, price: s.price } })
const MATERIALS = [
  { k: 'code', t: 'Mã VT', w: 102, wp: 122, up: true, once: true, from: STOCK, also: 'name', must: 'Thiếu mã vật tư', bad: v => /^VT-\d{3,6}$/.test(v) ? '' : 'Mã phải có dạng VT-001' },
  { k: 'name', t: 'Tên vật tư', w: 230, wp: 190, grow: true, from: STOCK, also: 'code', must: 'Thiếu tên vật tư' },
  { k: 'unit', t: 'ĐVT', w: 82, wp: 96, list: UNITS, must: 'Thiếu đơn vị tính', bad: v => UNITS.includes(v) ? '' : `Đơn vị "${v}" chưa có trong danh sách` },
  { k: 'qty', t: 'SL', w: 76, wp: 92, num: true, must: 'Thiếu số lượng', bad: v => typeof v !== 'number' ? 'Số lượng phải là số' : v > 0 ? '' : 'Số lượng phải lớn hơn 0' },
  { k: 'price', t: 'Đơn giá', w: 112, wp: 130, num: true, must: 'Thiếu đơn giá', bad: v => typeof v !== 'number' ? 'Đơn giá phải là số' : v >= 0 ? '' : 'Đơn giá không được âm' },
  { k: 'sum', t: 'Thành tiền', w: 145, wp: 152, calc: r => typeof r.qty === 'number' && typeof r.price === 'number' ? Math.round(r.qty * r.price) : null },
]
