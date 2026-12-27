import { labRgb } from './book.ts'

/* Takes a garment out of its photo, by plain code: nothing is sent anywhere and no model is asked.
 *   plain    the ground is even: what is not the ground is the thing, without a word from anybody
 *   cells    the photo as a mosaic of small patches, each of one colour; made once, so that every stroke after it is quick
 *   pick     from the strokes of a finger: which patches belong to the garment (the cheapest cut between "take" and "leave")
 *   soften   a clean edge, without the glow of the old ground
 *   flat     a cloth of many colours as two to four flat blocks
 *   dyed     the same cloth in another colour, its folds and shadows kept */
export const CUT = 512   // the longer side a photo is worked on at
const near = (a: ArrayLike<number>, i: number, b: ArrayLike<number>, j: number) => Math.hypot((a[i] - b[j]) * .5, a[i + 1] - b[j + 1], a[i + 2] - b[j + 2])   // light counts for half, as in photo.ts

export function labs(px: ArrayLike<number>, n: number) {
  const lab = new Float32Array(n * 3), had = new Map<number, number[]>()   // a photo holds far fewer colours than dots
  for (let i = 0; i < n; i++) { const k = px[i * 4] >> 1 << 14 | px[i * 4 + 1] >> 1 << 7 | px[i * 4 + 2] >> 1; let l = had.get(k); if (!l) had.set(k, l = labRgb(px[i * 4], px[i * 4 + 1], px[i * 4 + 2])); lab[i * 3] = l[0]; lab[i * 3 + 1] = l[1]; lab[i * 3 + 2] = l[2] }
  return lab
}

/** Everything that hangs together, numbered; how large each is. */
function parts(on: Uint8Array, w: number, h: number, is = 1) {
  const id = new Int32Array(w * h).fill(-1), size: number[] = [], rim: boolean[] = [], todo = new Int32Array(w * h)
  for (let s = 0; s < w * h; s++) {
    if (on[s] !== is || id[s] >= 0) continue
    let n = 0, end = 1, edge = false; todo[0] = s; id[s] = size.length
    while (n < end) { const i = todo[n++], x = i % w; if (!x || x === w - 1 || i < w || i >= w * h - w) edge = true
      if (x && on[i - 1] === is && id[i - 1] < 0) id[i - 1] = size.length, todo[end++] = i - 1
      if (x < w - 1 && on[i + 1] === is && id[i + 1] < 0) id[i + 1] = size.length, todo[end++] = i + 1
      if (i >= w && on[i - w] === is && id[i - w] < 0) id[i - w] = size.length, todo[end++] = i - w
      if (i < w * h - w && on[i + w] === is && id[i + w] < 0) id[i + w] = size.length, todo[end++] = i + w }
    size.push(n); rim.push(edge)
  }
  return { id, size, rim }
}

/** The thing on an even ground, or nothing when the ground is not even: then somebody has to show it. */
export function plain(lab: Float32Array, w: number, h: number): Uint8Array | null {
  const edge: number[] = []; for (let x = 0; x < w; x++) edge.push(x); for (let y = 1; y < h; y++) edge.push(y * w + w - 1); for (let x = w - 2; x >= 0; x--) edge.push((h - 1) * w + x); for (let y = h - 2; y > 0; y--) edge.push(y * w)   // once around
  const box = new Map<string, number[]>(); for (const i of edge) { const k = [0, 1, 2].map(c => Math.round(lab[i * 3 + c] / 9)).join(); (box.get(k) ?? box.set(k, []).get(k)!).push(i) }
  const most = [...box.values()].sort((a, b) => b.length - a.length)[0], mid = [0, 1, 2].map(c => most.reduce((s, i) => s + lab[i * 3 + c], 0) / most.length)
  // a wall is lit unevenly, but softly: a curved sheet laid through the ground along the edge says what it is anywhere behind the thing
  const wide = edge.filter(i => near(lab, i * 3, mid, 0) < 16); if (wide.length < edge.length * .55) return null
  const terms = (i: number) => { const x = (i % w) / w - .5, y = Math.floor(i / w) / h - .5; return [1, x, y, x * y, x * x, y * y] }, sheet = [0, 1, 2].map(c => lay(wide.map(terms), wide.map(i => lab[i * 3 + c]))), wall = new Float32Array(w * h * 3)
  for (let i = 0; i < w * h; i++) { const t = terms(i); for (let c = 0; c < 3; c++) wall[i * 3 + c] = sheet[c].reduce((s, v, k) => s + v * t[k], 0) }
  const rough = Math.sqrt(wide.reduce((s, i) => s + near(lab, i * 3, wall, i * 3) ** 2, 0) / wide.length), most2 = Math.min(10, 3.5 + 2.6 * rough)
  // the ground, or a shadow on it: darker, and no other colour
  const is = (i: number) => { const d = wall[i * 3] - lab[i * 3], k = Math.max(.3, lab[i * 3] / Math.max(1, wall[i * 3])); return near(lab, i * 3, wall, i * 3) < most2 || d > 0 && d < 34 && Math.hypot(lab[i * 3 + 1] - wall[i * 3 + 1] * k, lab[i * 3 + 2] - wall[i * 3 + 2] * k) < Math.min(4, 2 + rough) }
  const ok = edge.map(is); if (ok.filter(Boolean).length < edge.length * .55) return null
  let runs = 0, len = 0; for (let k = 0; k < edge.length * 2; k++) { if (!ok[k % edge.length]) len++; else { if (len > edge.length * .025 && k < edge.length + len) runs++; len = 0 } } if (runs > 2) return null   // a thing may stand on the lower edge, on one leg or two; more than that is a room
  const out = new Uint8Array(w * h), todo = new Int32Array(w * h); let n = 0, end = 0
  edge.forEach((i, k) => { if (ok[k] && !out[i]) out[i] = 1, todo[end++] = i })
  while (n < end) { const i = todo[n++], x = i % w; for (const j of [i - w, i + w, x ? i - 1 : -1, x < w - 1 ? i + 1 : -1]) if (j >= 0 && j < w * h && !out[j] && is(j) && near(lab, j * 3, lab, i * 3) < Math.max(3, 2.2 * rough + 2)) out[j] = 1, todo[end++] = j }
  const on = out.map(v => 1 - v); clean(on, w, h)
  const { size } = parts(on, w, h), all = size.reduce((a, b) => a + b, 0); if (all < w * h * .03 || all > w * h * .88 || Math.max(...size) < all * .5) return null
  return on
}
/** The surface nearest to many heights (least squares, solved by elimination). */
function lay(rows: number[][], v: number[]) {
  const n = rows[0].length, m = Array.from({ length: n }, () => Array(n + 1).fill(0) as number[]); rows.forEach((r, q) => { for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) m[i][j] += r[i] * r[j]; m[i][n] += r[i] * v[q] } })
  for (let i = 0; i < n; i++) { m[i][i] += 1e-6; let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(m[k][i]) > Math.abs(m[p][i])) p = k; [m[i], m[p]] = [m[p], m[i]]; for (let k = 0; k < n; k++) if (k !== i) { const f = m[k][i] / m[i][i]; for (let j = i; j <= n; j++) m[k][j] -= f * m[i][j] } }
  return m.map((r, i) => r[n] / r[i])
}
/** Crumbs go, pinholes close: what is small beside the largest piece is dust, a hole that small is a glint on the cloth. */
function clean(on: Uint8Array, w: number, h: number, keep?: (id: number) => boolean) {
  const p = parts(on, w, h), top = Math.max(0, ...p.size); for (let i = 0; i < w * h; i++) if (on[i] && p.size[p.id[i]] < top * .04 && !keep?.(p.id[i])) on[i] = 0
  const g = parts(on, w, h, 0); for (let i = 0; i < w * h; i++) if (!on[i] && !g.rim[g.id[i]] && g.size[g.id[i]] < Math.max(24, top * .006)) on[i] = 1
}

export type Cells = { n: number; id: Int32Array; lab: Float32Array; size: Float32Array; rim: Uint8Array; /** neighbours: from, to, how long the seam is and how strong the step over it */ next: [number, number, number, number][] }
/** Patches of one colour each, grown from a grid (SLIC), so that a seam lies on every edge the eye sees. */
export function cells(lab: Float32Array, w: number, h: number): Cells {
  const S = Math.max(6, Math.round(Math.sqrt(w * h / 2200))), mids: number[][] = [], id = new Int32Array(w * h).fill(-1), far = new Float32Array(w * h)
  for (let y = S >> 1; y < h; y += S) for (let x = S >> 1; x < w; x += S) mids.push([lab[(y * w + x) * 3], lab[(y * w + x) * 3 + 1], lab[(y * w + x) * 3 + 2], x, y])
  const pull = (11 / S) ** 2
  for (let turn = 0; turn < 6; turn++) {
    far.fill(Infinity)
    mids.forEach((m, k) => { const x0 = Math.max(0, Math.round(m[3]) - S), x1 = Math.min(w - 1, Math.round(m[3]) + S), y0 = Math.max(0, Math.round(m[4]) - S), y1 = Math.min(h - 1, Math.round(m[4]) + S)
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * w + x, a = lab[i * 3] - m[0], b = lab[i * 3 + 1] - m[1], c = lab[i * 3 + 2] - m[2], u = x - m[3], v = y - m[4], d = a * a * .6 + b * b + c * c + (u * u + v * v) * pull; if (d < far[i]) far[i] = d, id[i] = k } })
    const sum = new Float64Array(mids.length * 6); for (let i = 0; i < w * h; i++) { const k = id[i] * 6; if (k < 0) continue; sum[k] += lab[i * 3]; sum[k + 1] += lab[i * 3 + 1]; sum[k + 2] += lab[i * 3 + 2]; sum[k + 3] += i % w; sum[k + 4] += Math.floor(i / w); sum[k + 5]++ }
    mids.forEach((m, k) => { const n = sum[k * 6 + 5]; if (n) for (let c = 0; c < 5; c++) m[c] = sum[k * 6 + c] / n })
  }
  // a patch that fell apart becomes several, a crumb joins the patch beside it
  const at = new Int32Array(w * h).fill(-1), todo = new Int32Array(w * h); let n = 0
  for (let s = 0; s < w * h; s++) {
    if (at[s] >= 0) continue
    let k = 0, end = 1, beside = -1; todo[0] = s; at[s] = n
    while (k < end) { const i = todo[k++], x = i % w; for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) { if (j < 0 || j >= w * h) continue; if (at[j] < 0 && id[j] === id[s]) at[j] = n, todo[end++] = j; else if (at[j] >= 0 && at[j] !== n) beside = at[j] } }
    if (end < S * S / 5 && beside >= 0) for (let q = 0; q < end; q++) at[todo[q]] = beside; else n++
  }
  const mean = new Float32Array(n * 3), size = new Float32Array(n), rim = new Uint8Array(n), seam = new Map<number, [number, number]>()
  for (let i = 0; i < w * h; i++) { const k = at[i], x = i % w; size[k]++; for (let c = 0; c < 3; c++) mean[k * 3 + c] += lab[i * 3 + c]; if (!x || x === w - 1 || i < w || i >= w * h - w) rim[k] = 1
    for (const j of [x < w - 1 ? i + 1 : -1, i + w]) if (j >= 0 && j < w * h && at[j] !== k) { const q = Math.min(k, at[j]) * n + Math.max(k, at[j]), s = seam.get(q) ?? seam.set(q, [0, 0]).get(q)!; s[0]++; s[1] += near(lab, i * 3, lab, j * 3) } }
  for (let k = 0; k < n; k++) for (let c = 0; c < 3; c++) mean[k * 3 + c] /= size[k]
  return { n, id: at, lab: mean, size, rim, next: [...seam].map(([q, [len, step]]) => { const a = Math.floor(q / n), b = q % n; return [a, b, len, Math.max(near(mean, a * 3, mean, b * 3), step / len)] }) }
}

/** A few colours that stand for many patches; `heft` says how much each patch counts. */
function kinds(c: Cells, heft: Float32Array, k: number) {
  const l: number[] = []; for (let i = 0; i < c.n; i++) if (heft[i] > 0) l.push(i)
  if (!l.length) return []
  const mids = [[...c.lab.subarray(l[0] * 3, l[0] * 3 + 3)]], low = (i: number) => { let d = Infinity; for (const m of mids) d = Math.min(d, near(c.lab, i * 3, m, 0)); return d }
  { let b = l[0]; for (const i of l) if (heft[i] > heft[b]) b = i; mids[0] = [...c.lab.subarray(b * 3, b * 3 + 3)] }
  while (mids.length < k) { let b = -1, top = 5; for (const i of l) { const d = low(i) * Math.min(1, .5 + heft[i]); if (d > top) top = d, b = i } if (b < 0) break; mids.push([...c.lab.subarray(b * 3, b * 3 + 3)]) }
  for (let turn = 0; turn < 6; turn++) { const sum = mids.map(() => [0, 0, 0, 0]); for (const i of l) { let b = 0; mids.forEach((m, q) => { if (near(c.lab, i * 3, m, 0) < near(c.lab, i * 3, mids[b], 0)) b = q }); for (let q = 0; q < 3; q++) sum[b][q] += c.lab[i * 3 + q] * heft[i]; sum[b][3] += heft[i] } sum.forEach((s, q) => { if (s[3]) mids[q] = s.slice(0, 3).map(v => v / s[3]) }) }
  return mids
}
/** How far every patch is from the marked ones when one walks over the photo and each step in colour costs. */
function walk(c: Cells, from: number[], out: [number, number][][]) {
  const d = new Float32Array(c.n).fill(1e9), heap: [number, number][] = [], push = (v: number, i: number) => { heap.push([v, i]); let k = heap.length - 1; while (k) { const p = k - 1 >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p } }
  const pop = () => { const top = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; let k = 0; for (;;) { let m = k; for (const q of [2 * k + 1, 2 * k + 2]) if (q < heap.length && heap[q][0] < heap[m][0]) m = q; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; k = m } } return top }
  for (const i of from) d[i] = 0, push(0, i)
  while (heap.length) { const [v, i] = pop(); if (v > d[i]) continue; for (const [j, step] of out[i]) { const t = v + .35 + step * step / 40; if (t < d[j]) d[j] = t, push(t, j) } }
  return d
}
/** The cheapest cut that parts "take" from "leave" (Dinic). `take[i]`, `leave[i]`: what it costs to put patch i on that side. */
function part(n: number, take: Float32Array, leave: Float32Array, ties: [number, number, number][]) {
  const S = n, T = n + 1, to: number[] = [], cap: number[] = [], out: number[][] = Array.from({ length: n + 2 }, () => []), add = (a: number, b: number, x: number, y: number) => { out[a].push(to.length); to.push(b); cap.push(x); out[b].push(to.length); to.push(a); cap.push(y) }
  for (let i = 0; i < n; i++) { const m = Math.min(take[i], leave[i]); add(S, i, leave[i] - m, 0); add(i, T, take[i] - m, 0) } for (const [a, b, v] of ties) add(a, b, v, v)
  const level = new Int32Array(n + 2), at = new Int32Array(n + 2)
  const rise = () => { level.fill(-1); level[S] = 0; const q = [S]; for (let k = 0; k < q.length; k++) for (const e of out[q[k]]) if (cap[e] > 1e-6 && level[to[e]] < 0) level[to[e]] = level[q[k]] + 1, q.push(to[e]); return level[T] >= 0 }
  const send = (i: number, f: number): number => { if (i === T) return f; for (; at[i] < out[i].length; at[i]++) { const e = out[i][at[i]]; if (cap[e] > 1e-6 && level[to[e]] === level[i] + 1) { const d = send(to[e], Math.min(f, cap[e])); if (d > 1e-6) { cap[e] -= d; cap[e ^ 1] += d; return d } } } return 0 }
  while (rise()) { at.fill(0); while (send(S, 1e9) > 1e-6); }
  return level   // on the side of "take": still reached from S
}
/** What the strokes say. `marks`: 1 = take, 2 = leave; `base` = the thing on its even ground, when there is one: nothing outside it is ever taken. */
export function pick(lab: Float32Array, w: number, h: number, c: Cells, marks: Uint8Array, base: Uint8Array | null): Uint8Array | null {
  const yes = new Float32Array(c.n), no = new Float32Array(c.n), thing = new Float32Array(c.n); let any = false
  for (let i = 0; i < w * h; i++) { const k = c.id[i]; if (marks[i] === 1) yes[k]++; else if (marks[i] === 2) no[k]++; if (base?.[i]) thing[k]++ }
  const mine: number[] = [], theirs: number[] = [], hard = new Uint8Array(c.n)
  for (let k = 0; k < c.n; k++) { const m = c.size[k] * .3; if (no[k] > yes[k] && no[k] >= Math.min(m, 6)) hard[k] = 2, theirs.push(k); else if (yes[k] >= c.size[k] * .6) hard[k] = 1, any = true, mine.push(k); if (base && thing[k] < c.size[k] * .35 && hard[k] !== 1) hard[k] = 2 }
  if (!any && yes.some(v => v > 0)) { const k = yes.reduce((q, v, i) => v > yes[q] ? i : q, 0); if (hard[k] !== 2) hard[k] = 1, any = true, mine.push(k) }   // a stroke thinner than a patch
  if (!any && !base) return null
  if (!any && !theirs.length) return base!.slice()
  const out: [number, number][][] = Array.from({ length: c.n }, () => []); for (const [a, b, , s] of c.next) out[a].push([b, s]), out[b].push([a, s])
  const steps = c.next.map(e => e[3]).sort((a, b) => a - b), usual = Math.max(3, steps[steps.length >> 1] * 1.6), long = Math.sqrt(w * h / c.n)
  let take = new Uint8Array(c.n), shown: number[][] = []
  if (!any) for (let k = 0; k < c.n; k++) if (!hard[k]) take[k] = 1   // everything but what was struck out
  if (any) {   // a finger slips over the edge: a colour that is a small part of the strokes and stands at the rim of the photo is not the garment
    const heft = new Float32Array(c.n), all = mine.reduce((q, k) => q + (heft[k] = yes[k]), 0), l = kinds(c, heft, 5), of = (k: number) => l.reduce((q, m, i) => near(c.lab, k * 3, m, 0) < near(c.lab, k * 3, l[q], 0) ? i : q, 0), sum = l.map(() => 0); for (const k of mine) sum[of(k)] += yes[k]
    const round = l.map(m => { let q = 0, r = 0; for (let k = 0; k < c.n; k++) if (c.rim[k] && !hard[k]) { r++; if (near(c.lab, k * 3, m, 0) < 9) q++ } return r ? q / r : 0 }), slip = l.map((_, i) => sum[i] < all * .12 || sum[i] < all * .3 && round[i] > .08)
    if (!slip.every(Boolean)) for (let i = mine.length - 1; i >= 0; i--) if (slip[of(mine[i])]) hard[mine[i]] = 0, mine.splice(i, 1)
  }
  const low = (l: number[][], k: number) => { let d = 1e9; for (const m of l) d = Math.min(d, near(c.lab, k * 3, m, 0)); return d }
  for (let turn = 0; turn < 3; turn++) {
    const a = new Float32Array(c.n), b = new Float32Array(c.n)
    for (let k = 0; k < c.n; k++) if (hard[k] === 1) a[k] = 3; else if (take[k] && (!any || low(shown, k) < 11)) a[k] = .5
    const mineC = kinds(c, a, 5); if (!turn) shown = mineC
    const rim = (k: number) => !!c.rim[k] && !base && !hard[k] && !(any && low(shown, k) < 12)   // the garment may run out of the photo
    for (let k = 0; k < c.n; k++) if (hard[k] === 2) b[k] = no[k] ? 3 : .6; else if (rim(k)) b[k] = turn && take[k] ? 0 : 1; else if (turn && !take[k] && !hard[k] && low(shown, k) > 11) b[k] = .5
    const restC = kinds(c, b, 9).filter(m => !any || theirs.length && theirs.some(k => near(c.lab, k * 3, m, 0) < 5) || shown.every(q => near(q, 0, m, 0) > 9)), seeds = any ? mine : [...take.keys()].filter(k => a[k]), away = [...hard.keys()].filter(k => hard[k] === 2 || rim(k) && !(turn && take[k]))
    const near1 = walk(c, seeds, out), near2 = away.length ? walk(c, away, out) : new Float32Array(c.n).fill(50)
    const cost1 = new Float32Array(c.n), cost2 = new Float32Array(c.n)
    for (let k = 0; k < c.n; k++) {
      if (hard[k]) { (hard[k] === 1 ? cost2 : cost1)[k] = 1e6; continue }
      const f = Math.min(...mineC.map(m => Math.hypot((c.lab[k * 3] - m[0]) * (c.lab[k * 3] < m[0] ? .6 : 1), c.lab[k * 3 + 1] - m[1], c.lab[k * 3 + 2] - m[2]))), g = low(restC, k), way = near1[k] / (near1[k] + near2[k] + .5)
      cost1[k] = (any ? 36 : 26) * Math.min(1, (f / 19) ** 2) + 22 * way; cost2[k] = 26 * Math.min(any ? .72 : 1.3, (g / 17) ** 2) + 22 * (1 - way)   // a colour nobody has shown: not taken, unless all was taken to begin with
    }
    const side = part(c.n, cost1, cost2, c.next.map(([x, y, len, s]) => [x, y, 9 * len / long * Math.exp(-((s / usual) ** 2) / 2) + 1 * len / long])), next = new Uint8Array(c.n); let moved = 0
    for (let k = 0; k < c.n; k++) { next[k] = side[k] >= 0 ? 1 : 0; if (next[k] !== take[k]) moved++ }
    take = next; if (turn && moved < 4) break
  }
  const on = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) on[i] = take[c.id[i]] && marks[i] !== 2 && (!base || base[i] || marks[i] === 1) ? 1 : 0
  if (any) { const p = parts(on, w, h), told = new Set<number>(); for (let i = 0; i < w * h; i++) if (marks[i] === 1 && on[i]) told.add(p.id[i]); for (let i = 0; i < w * h; i++) if (on[i] && !told.has(p.id[i])) on[i] = 0; clean(on, w, h, id => told.has(id)) } else clean(on, w, h)
  return on.includes(1) ? on : null
}

/** Mean over a square around every dot, in one pass each way. */
function blur(a: Float32Array, w: number, h: number, r: number) {
  const t = new Float32Array(w * h), o = new Float32Array(w * h)
  for (let y = 0; y < h; y++) { let s = 0, n = 0; for (let x = -r; x < w; x++) { if (x + r < w) s += a[y * w + x + r], n++; if (x - r - 1 >= 0) s -= a[y * w + x - r - 1], n--; if (x >= 0) t[y * w + x] = s / n } }
  for (let x = 0; x < w; x++) { let s = 0, n = 0; for (let y = -r; y < h; y++) { if (y + r < h) s += t[(y + r) * w + x], n++; if (y - r - 1 >= 0) s -= t[(y - r - 1) * w + x], n--; if (y >= 0) o[y * w + x] = s / n } }
  return o
}
/** From yes and no to an edge as fine as in the photo (a guided filter), and the dots of the edge take the colour of the cloth beside them. */
export function soften(px: ArrayLike<number>, lab: Float32Array, on: Uint8Array, w: number, h: number) {
  const n = w * h, r = 3, p = Float32Array.from(on), ch = [0, 1, 2].map(c => { const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = lab[i * 3 + c] / 100; return a }), mul = (a: Float32Array, b: Float32Array) => { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = a[i] * b[i]; return blur(o, w, h, r) }
  const mp = blur(p, w, h, r), m = ch.map(a => blur(a, w, h, r)), cp = ch.map(a => mul(a, p)), v = [[0, 0], [0, 1], [0, 2], [1, 1], [1, 2], [2, 2]].map(([a, b]) => mul(ch[a], ch[b])), A = [0, 1, 2].map(() => new Float32Array(n)), B = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    if (mp[i] < .001 || mp[i] > .999) { B[i] = mp[i]; continue }
    const e = 4e-4, a = v[0][i] - m[0][i] ** 2 + e, b = v[1][i] - m[0][i] * m[1][i], c = v[2][i] - m[0][i] * m[2][i], d = v[3][i] - m[1][i] ** 2 + e, f = v[4][i] - m[1][i] * m[2][i], g = v[5][i] - m[2][i] ** 2 + e
    const x = cp.map((q, k) => q[i] - m[k][i] * mp[i]), i0 = d * g - f * f, i1 = c * f - b * g, i2 = b * f - c * d, D = a * i0 + b * i1 + c * i2
    A[0][i] = (i0 * x[0] + i1 * x[1] + i2 * x[2]) / D; A[1][i] = (i1 * x[0] + (a * g - c * c) * x[1] + (b * c - a * f) * x[2]) / D; A[2][i] = (i2 * x[0] + (b * c - a * f) * x[1] + (a * d - b * b) * x[2]) / D
    B[i] = mp[i] - A[0][i] * m[0][i] - A[1][i] * m[1][i] - A[2][i] * m[2][i]
  }
  const a = A.map(x => blur(x, w, h, 1)), b = blur(B, w, h, 1), out = new Uint8ClampedArray(n * 4), alpha = new Float32Array(n)
  for (let i = 0; i < n; i++) { const q = a[0][i] * ch[0][i] + a[1][i] * ch[1][i] + a[2][i] * ch[2][i] + b[i], t = Math.max(0, Math.min(1, (q - .3) / .5)); alpha[i] = mp[i] < .02 ? 0 : mp[i] > .98 ? 1 : t * t * (3 - 2 * t); for (let c = 0; c < 3; c++) out[i * 4 + c] = px[i * 4 + c]; out[i * 4 + 3] = alpha[i] * 255 }
  // outwards from the cloth, ring by ring
  const sure = alpha.map(q => q > .97 ? 1 : 0); let ring: number[] = []; for (let i = 0; i < n; i++) if (!sure[i] && alpha[i] > 0) ring.push(i)
  for (let turn = 0; turn < 7 && ring.length; turn++) {
    const got: number[] = [], left: number[] = []
    for (const i of ring) { const x = i % w; let k = 0; const s = [0, 0, 0]; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const j = i + dy * w + dx; if (j < 0 || j >= n || x + dx < 0 || x + dx >= w || !sure[j]) continue; k++; for (let c = 0; c < 3; c++) s[c] += out[j * 4 + c] } if (k) { got.push(i); for (let c = 0; c < 3; c++) out[i * 4 + c] = s[c] / k } else left.push(i) }
    for (const i of got) sure[i] = 1; ring = left
  }
  return out
}

/** Where the thing is in its photo: left, top, right, lower edge. */
export function boxOf(cut: ArrayLike<number>, w: number, h: number): [number, number, number, number] | null {
  let a = w, b = h, c = -1, d = -1; for (let i = 0; i < w * h; i++) if (cut[i * 4 + 3] > 40) { const x = i % w, y = Math.floor(i / w); if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y }
  return c < 0 ? null : [a, b, c + 1, d + 1]
}
/** Trousers part below, and are longer than wide; what is neither above nor below is something else. */
export function legsOf(cut: ArrayLike<number>, w: number, [a, b, c, d]: [number, number, number, number]) {
  if (d - b < (c - a) * 1.15) return false
  let split = 0, rows = 0; for (let y = Math.round(b + (d - b) * .6); y < b + (d - b) * .95; y++) { rows++; let runs = 0, was = false; for (let x = a; x < c; x++) { const on = cut[(y * w + x) * 4 + 3] > 127; if (on && !was) runs++; was = on } if (runs === 2) split++ }
  return split > rows * .5
}

export type Block = { hex: string; lab: number[]; share: number; /** the same cloth in the shade */ tones: number[][] }
/** The cloth as two to four flat blocks, from the colours photo.ts found in it. Where one colour runs softly into another it is one cloth in light and shade; where they meet at an edge they are two. Then the small shapes melt into plain ones, as far as each colour keeps its share. `who` = which block a dot is of, 255 = none. */
export function flat(lab: Float32Array, cut: ArrayLike<number>, w: number, h: number, colors: { hex: string; lab: number[] }[], most = 4): { who: Uint8Array; blocks: Block[] } {
  const n = w * h, tag = new Uint8Array(n).fill(255); let blocks: Block[] = colors.map(c => ({ hex: c.hex, lab: c.lab, share: 0, tones: [c.lab] })), all = 0
  const sort = () => { all = 0; for (const b of blocks) b.share = 0; for (let i = 0; i < n; i++) { if (!cut[i * 4 + 3]) continue; let b = 0, low = 1e9; blocks.forEach((x, c) => { for (const t of x.tones) { const d = near(lab, i * 3, t, 0); if (d < low) low = d, b = c } }); tag[i] = b; blocks[b].share++; all++ } }
  const join = (a: number, b: number) => { const [x, y] = blocks[a].share >= blocks[b].share ? [a, b] : [b, a]; blocks[x] = { ...blocks[x], tones: [...blocks[x].tones, ...blocks[y].tones] }; blocks.splice(y, 1); sort() }
  sort(); if (!all) return { who: tag, blocks: [] }
  const own = (() => { let q = 0, r = 0; for (let y = 2; y < h - 2; y += 2) for (let x = 2; x < w - 2; x += 2) { const i = y * w + x; if (tag[i] < 255 && tag[i - 1] === tag[i] && tag[i + 2] === tag[i]) q += near(lab, (i - 1) * 3, lab, (i + 2) * 3), r++ } return r ? q / r : 0 })()   // the weave itself makes steps
  for (; blocks.length > 1;) {
    // how much of the step from one colour to the other is made within three dots of their seam
    let best: [number, number] | null = null, least = .5
    for (let a = 0; a < blocks.length; a++) for (let b = a + 1; b < blocks.length; b++) {
      let s = 0, m = 0; for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) { const i = y * w + x; for (const d of [1, w]) if (tag[i] === a && tag[i + d] === b || tag[i] === b && tag[i + d] === a) { m++; s += near(lab, (i - d) * 3, lab, (i + 2 * d) * 3) } }
      const far = near(blocks[a].lab, 0, blocks[b].lab, 0), x = blocks[a].lab, y = blocks[b].lab, turn = Math.hypot(...[1, 2].map(c => x[c] / Math.max(12, x[0]) - y[c] / Math.max(12, y[0]))) * Math.min(x[0], y[0])   // light falls and the colour stays: only then it can be a shadow
      if (m > Math.min(blocks[a].share, blocks[b].share) * .02 && turn < 13 && (s / m - own * .8) / Math.max(6, far) < least) least = (s / m - own * .8) / Math.max(6, far), best = [a, b]
    }
    if (!best) break
    join(...best)
  }
  while (blocks.length > most) { const small = blocks.reduce((q, b, i) => b.share < blocks[q].share ? i : q, 0), to = blocks.reduce((q, b, i) => i !== small && (q < 0 || near(b.lab, 0, blocks[small].lab, 0) < near(blocks[q].lab, 0, blocks[small].lab, 0)) ? i : q, -1); join(to, small) }
  blocks = [...blocks].sort((a, b) => b.share - a.share); sort()
  const k = blocks.length, share = blocks.map(b => b.share); let best: Uint8Array = tag
  if (k > 1) for (const r of [4, 3, 2]) {
    let to: Uint8Array = tag; for (let turn = 0; turn < 2; turn++) { const seen = share.map((_, c) => { const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = to[i] === c ? 1 : 0; return blur(a, w, h, r) }), next = new Uint8Array(n).fill(255); for (let i = 0; i < n; i++) if (tag[i] < 255) { let b = 0; for (let c = 1; c < k; c++) if (seen[c][i] > seen[b][i]) b = c; next[i] = b } to = next }
    const now = Array(k).fill(0); for (let i = 0; i < n; i++) if (to[i] < 255) now[to[i]]++
    if (now.every((v, c) => v > share[c] * .6 && v < share[c] * 1.7)) { best = to; break }
  }
  // an island smaller than a button joins what lies around it
  for (let c = 0; c < k && k > 1; c++) { const p = parts(best.map(v => v === c ? 1 : 0), w, h), votes = new Map<number, number[]>(); for (let i = w; i < n - w; i++) { const g = p.id[i]; if (g < 0 || p.size[g] > all * .0025) continue; for (const j of [i - 1, i + 1, i - w, i + w]) if (best[j] < 255 && best[j] !== c) (votes.get(g) ?? votes.set(g, Array(k).fill(0)).get(g)!)[best[j]]++ } if (votes.size) best = best.map((v, i) => { const t = v === c ? votes.get(p.id[i]) : undefined; return t ? t.indexOf(Math.max(...t)) : v }) }
  return { who: best, blocks: blocks.map(b => ({ ...b, share: b.share / all })) }
}

const F = (t: number) => t > .206893 ? t ** 3 : (t - 16 / 116) / 7.787, G = (v: number) => 255 * ((v = Math.max(0, Math.min(1, v))) <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055)
export function rgbLab(L: number, a: number, b: number) { const y = (L + 16) / 116, X = .9505 * F(y + a / 500), Y = F(y), Z = 1.089 * F(y - b / 200); return [G(3.2406 * X - 1.5372 * Y - .4986 * Z), G(-.9689 * X + 1.8758 * Y + .0415 * Z), G(.0557 * X - .204 * Y + 1.057 * Z)] }
/** The cut-out in another colour: the block `lead` takes the hue and the strength of `want`, each dot stays as much lighter or darker than its cloth as it was. The other blocks keep theirs. */
export function dyed(cut: Uint8ClampedArray, lab: Float32Array, blocks: Block[], lead: number, want: number[], w: number, h: number) {
  const out = new Uint8ClampedArray(cut), from = blocks[lead].lab, n = w * h, room = Math.min(1.25, Math.max(.55, Math.min(want[0] + 14, 112 - want[0]) / Math.max(18, Math.min(from[0] + 14, 112 - from[0]))))   // black has little room for shadows, white little for light
  const mine = new Float32Array(n), rest = blocks.filter((_, i) => i !== lead)
  for (let i = 0; i < n; i++) { if (!cut[i * 4 + 3]) continue; if (!rest.length) { mine[i] = 1; continue } const low = (b: Block) => { let d = 1e9; for (const t of b.tones) d = Math.min(d, near(lab, i * 3, t, 0)); return d }, d = low(blocks[lead]); let e = 1e9; for (const b of rest) e = Math.min(e, low(b)); mine[i] = Math.max(0, Math.min(1, .5 + (e - d) / 14)) }
  for (let i = 0; i < n; i++) {
    const m = mine[i]; if (!m) continue
    const [l, a, b] = [lab[i * 3], lab[i * 3 + 1], lab[i * 3 + 2]], L = Math.max(2, Math.min(99, want[0] + (l - from[0]) * room)), k = Math.max(.35, Math.min(1.12, L / Math.max(8, want[0]))), c = rgbLab(L, want[1] * k + (a - from[1]) * .25, want[2] * k + (b - from[2]) * .25)
    for (let q = 0; q < 3; q++) out[i * 4 + q] = cut[i * 4 + q] * (1 - m) + c[q] * m
  }
  return out
}
/** The blocks alone, each in its own plain colour. */
export function painted(cut: Uint8ClampedArray, who: Uint8Array, rgb: number[][]) {
  const out = new Uint8ClampedArray(cut); for (let i = 0; i < who.length; i++) { const c = rgb[who[i]] ?? rgb[0]; for (let q = 0; q < 3; q++) out[i * 4 + q] = c[q] } return out
}
