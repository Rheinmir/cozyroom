import { SETS, labRgb, type Color, type Set3 } from './book.ts'

/* From a photo to a combination of the book, by rules alone: nothing is sent anywhere and nothing is guessed by a model. The same photo always gives the same answer.
 *   colorsOf  what colours are in it: the ground is taken away, folds and shadows of one cloth count as one colour
 *   matches   which combinations of Sanzo Wada hold those colours, and what they add to them */
export type Found = { hex: string; lab: number[]; /** 0..1 of the thing in the photo */ share: number; /** where it is seen, 0..1 */ at: [number, number]; skin: boolean; /** how much of it lies in the middle, where the person or the piece is: 1 = as much as anywhere, less = it belongs round about */ core: number }
export const SIDE = 180   // a photo is made this small before it is read
const MID = [.24, .42]     // half the width and height of the middle, where somebody stands

const hexOf = (c: number[]) => '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')
/** Two spots of one cloth differ in light before they differ in colour, so light counts for half. */
const near = (a: number[], b: number[]) => Math.hypot((a[0] - b[0]) * .5, a[1] - b[1], a[2] - b[2])
/** What a face or a hand looks like in Lab. A camel coat is there too, so only a small patch is taken for skin. */
const skinny = ([L, a, b]: number[]) => L > 35 && L < 88 && a > 7 && a < 28 && b > 8 && b < 34 && b < a * 2.2 && Math.hypot(a, b) < 42

/** Marks the ground: what lies along the edge in one colour, and all that hangs together with it. A photo without such an edge keeps everything. */
function ground(lab: Float32Array, seen: Uint8Array, w: number, h: number) {
  const at = (i: number) => [lab[i * 3], lab[i * 3 + 1], lab[i * 3 + 2]], edge: number[] = []
  for (let x = 0; x < w; x++) edge.push(x, (h - 1) * w + x)
  for (let y = 1; y < h - 1; y++) edge.push(y * w, y * w + w - 1)
  const box = new Map<string, number[]>()
  for (const i of edge) { if (!seen[i]) continue; const k = at(i).map(v => Math.round(v / 10)).join(); (box.get(k) ?? box.set(k, []).get(k)!).push(i) }
  const most = [...box.values()].sort((a, b) => b.length - a.length)[0]
  if (!most) return
  const mid = [0, 1, 2].map(k => most.reduce((s, i) => s + lab[i * 3 + k], 0) / most.length), like = edge.filter(i => seen[i] && near(at(i), mid) < 13)
  if (like.length < edge.length * .4) return
  // from the edge inwards, over what is like the ground and changes only little by little
  const out = new Uint8Array(w * h), todo = [...like]; for (const i of todo) out[i] = 1
  while (todo.length) { const i = todo.pop()!, x = i % w, me = at(i); for (const j of [i - w, i + w, x ? i - 1 : -1, x < w - 1 ? i + 1 : -1]) if (j >= 0 && j < w * h && !out[j] && seen[j] && near(at(j), mid) < 17 && near(at(j), me) < 6) { out[j] = 1; todo.push(j) } }
  let left = 0; for (let i = 0; i < w * h; i++) if (seen[i] && !out[i]) left++
  if (left > w * h * .06) for (let i = 0; i < w * h; i++) if (out[i]) seen[i] = 0
}

export function colorsOf(px: ArrayLike<number>, w: number, h: number): Found[] {
  const lab = new Float32Array(w * h * 3), seen = new Uint8Array(w * h)
  for (let i = 0; i < w * h; i++) if (px[i * 4 + 3] > 127) { lab.set(labRgb(px[i * 4], px[i * 4 + 1], px[i * 4 + 2]), i * 3); seen[i] = 1 }
  ground(lab, seen, w, h)
  // small boxes of like colours, the middle of the photo counting more than its corners
  type Box = { n: number; lab: number[]; rgb: number[]; /** dots, and those in the middle */ of: [number, number] }
  const boxes = new Map<number, Box>(); let all = 0
  for (let i = 0; i < w * h; i++) {
    if (!seen[i]) continue
    const l = [lab[i * 3], lab[i * 3 + 1], lab[i * 3 + 2]], k = (Math.round(l[0] / 5) * 64 + Math.round((l[1] + 128) / 5)) * 64 + Math.round((l[2] + 128) / 5)
    const b = boxes.get(k) ?? boxes.set(k, { n: 0, lab: [0, 0, 0], rgb: [0, 0, 0], of: [0, 0] }).get(k)!, x = (i % w) / w - .5, y = Math.floor(i / w) / h - .5, m = 1.4 - Math.hypot(x, y)
    b.n += m; all += m; b.of[0]++; if (Math.hypot(x / MID[0], y / MID[1]) < 1) b.of[1]++; for (let c = 0; c < 3; c++) { b.lab[c] += l[c] * m; b.rgb[c] += px[i * 4 + c] * m }
  }
  if (!all) return []
  const list = [...boxes.values()].map(b => ({ n: b.n, lab: b.lab.map(v => v / b.n), rgb: b.rgb.map(v => v / b.n), of: b.of })).sort((a, b) => b.n - a.n)
  // the first middles: the largest box, then always the one that is largest and farthest from those chosen. No chance in it.
  const mids = [list[0].lab]
  while (mids.length < Math.min(10, list.length)) { const next = list.map(b => [Math.sqrt(b.n) * Math.min(...mids.map(m => near(m, b.lab))), b] as const).sort((a, b) => b[0] - a[0])[0]; if (next[0] <= 0) break; mids.push(next[1].lab) }
  let groups: Box[][] = []
  for (let turn = 0; turn < 12; turn++) {
    groups = mids.map(() => [])
    for (const b of list) { let best = 0; mids.forEach((m, i) => { if (near(m, b.lab) < near(mids[best], b.lab)) best = i }); groups[best].push(b) }
    groups.forEach((g, i) => { const n = g.reduce((s, b) => s + b.n, 0); if (n) mids[i] = [0, 1, 2].map(c => g.reduce((s, b) => s + b.lab[c] * b.n, 0) / n) })
  }
  // middles that are one cloth to the eye become one
  let cloth = groups.map((g, i) => ({ g, mid: mids[i], n: g.reduce((s, b) => s + b.n, 0) })).filter(c => c.n)
  for (;;) {
    let pair: [number, number] | null = null, least = 12
    cloth.forEach((a, i) => cloth.slice(i + 1).forEach((b, j) => { const far = near(a.mid, b.mid); if (far < least) { least = far; pair = [i, i + 1 + j] } }))
    if (!pair) break
    const [i, j] = pair as [number, number], a = cloth[i], b = cloth[j], n = a.n + b.n
    cloth = [...cloth.filter((_, k) => k !== i && k !== j), { g: [...a.g, ...b.g], n, mid: a.mid.map((v, c) => (v * a.n + b.mid[c] * b.n) / n) }]
  }
  return cloth.filter(c => c.n / all >= (Math.hypot(c.mid[1], c.mid[2]) > 35 ? .02 : .045)).sort((a, b) => b.n - a.n).slice(0, 6).map(c => {
    // the colour of a cloth is what it is in the light: the dark third, its folds, is left out
    const g = [...c.g].sort((a, b) => b.lab[0] - a.lab[0]); let n = 0; const lit = g.filter(b => { const take = n < c.n * .67; n += b.n; return take }), sum = lit.reduce((s, b) => s + b.n, 0)
    const rgb = [0, 1, 2].map(k => lit.reduce((s, b) => s + b.rgb[k] * b.n, 0) / sum), l = labRgb(rgb[0], rgb[1], rgb[2]), share = c.n / all
    let spot = 0, best = Infinity
    for (let i = 0; i < w * h; i++) if (seen[i]) { let far = 6 * Math.hypot((i % w) / w - .5, Math.floor(i / w) / h - .5); for (const j of [i, i - 3, i + 3, i - 3 * w, i + 3 * w]) far += j >= 0 && j < w * h && seen[j] ? near([lab[j * 3], lab[j * 3 + 1], lab[j * 3 + 2]], l) / 5 : 9; if (far < best) { best = far; spot = i } }
    return { hex: hexOf(rgb), lab: l, share, at: [((spot % w) + .5) / w, (Math.floor(spot / w) + .5) / h], skin: share < .22 && skinny(l), core: c.g.reduce((s, b) => s + b.of[1], 0) / c.g.reduce((s, b) => s + b.of[0], 0) / (Math.PI * MID[0] * MID[1]) }
  })
}
/** The colour under a finger: a small patch, so one odd dot does not decide. */
export function colorAt(px: ArrayLike<number>, w: number, h: number, at: [number, number]): Found {
  const x0 = Math.floor(at[0] * w), y0 = Math.floor(at[1] * h), sum = [0, 0, 0]; let n = 0
  for (let y = Math.max(0, y0 - 2); y <= Math.min(h - 1, y0 + 2); y++) for (let x = Math.max(0, x0 - 2); x <= Math.min(w - 1, x0 + 2); x++) { n++; for (let c = 0; c < 3; c++) sum[c] += px[(y * w + x) * 4 + c] }
  const rgb = sum.map(v => v / n); return { hex: hexOf(rgb), lab: labRgb(rgb[0], rgb[1], rgb[2]), share: 0, at, skin: false, core: 1 }
}
/** What to begin with: at most three large colours that differ to the eye; no skin, and nothing that lies round about rather than in the middle (a street, a wall that is not even). */
export function chosen(l: Found[]): Found[] {
  const cloth = l.filter(f => !f.skin), mid = cloth.filter(f => f.core >= .8), out: Found[] = []
  for (const f of (mid.length ? mid : cloth).sort((a, b) => b.share * b.core - a.share * a.core)) if (out.length < 3 && (!out.length || f.share >= .08) && out.every(o => apart(o.lab, f.lab) >= 15)) out.push(f)
  return out
}

/** Several pieces worn together: the main colour of each speaks for it, its smaller blocks are accents. Where a piece is worn decides where its colour stands (dress). One piece alone is taken as it is. */
export type Part = 'top' | 'legs' | 'other'
const WHERE = { top: .25, other: .5, legs: .8 }
export function together(l: { colors: Found[]; part: Part }[]): Found[] {
  const some = l.filter(p => p.colors.length); if (some.length < 2) return some[0]?.colors ?? []
  const all = some.flatMap(p => [...p.colors].sort((a, b) => b.share - a.share).map((c, i) => ({ ...c, share: (i ? .3 * c.share : 1) / some.length, at: [.5, WHERE[p.part] + i * .01] as [number, number] }))).sort((a, b) => b.share - a.share), out: Found[] = []
  for (const c of all) { const same = out.find(o => apart(o.lab, c.lab) < 7); if (same) same.share += c.share; else out.push(c) }
  return out.slice(0, 4)
}

/** How far two colours are for the eye (CIEDE2000). */
export function apart([L1, a1, b1]: number[], [L2, a2, b2]: number[]) {
  const R = Math.PI / 180, c = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2, g = .5 * (1 - Math.sqrt(c ** 7 / (c ** 7 + 25 ** 7))), x1 = a1 * (1 + g), x2 = a2 * (1 + g), C1 = Math.hypot(x1, b1), C2 = Math.hypot(x2, b2)
  const turn = (b: number, a: number) => a || b ? (Math.atan2(b, a) / R + 360) % 360 : 0, h1 = turn(b1, x1), h2 = turn(b2, x2), both = C1 * C2 !== 0
  let dh = both ? h2 - h1 : 0; if (dh > 180) dh -= 360; else if (dh < -180) dh += 360
  const dL = L2 - L1, dC = C2 - C1, dH = 2 * Math.sqrt(C1 * C2) * Math.sin(dh / 2 * R), L = (L1 + L2) / 2, C = (C1 + C2) / 2
  const h = !both ? h1 + h2 : Math.abs(h1 - h2) <= 180 ? (h1 + h2) / 2 : h1 + h2 < 360 ? (h1 + h2 + 360) / 2 : (h1 + h2 - 360) / 2
  const T = 1 - .17 * Math.cos((h - 30) * R) + .24 * Math.cos(2 * h * R) + .32 * Math.cos((3 * h + 6) * R) - .2 * Math.cos((4 * h - 63) * R)
  const sL = 1 + .015 * (L - 50) ** 2 / Math.sqrt(20 + (L - 50) ** 2), sC = 1 + .045 * C, sH = 1 + .015 * C * T, rT = -2 * Math.sqrt(C ** 7 / (C ** 7 + 25 ** 7)) * Math.sin(60 * Math.exp(-(((h - 275) / 25) ** 2)) * R)
  return Math.sqrt((dL / sL) ** 2 + (dC / sC) ** 2 + (dH / sH) ** 2 + rT * (dC / sC) * (dH / sH))
}

export type Match = { set: Set3; score: number; /** the colour of the book each of yours is taken for */ worn: Color[]; add: Color[]; /** the mean distance of yours to those */ off: number; clear: boolean; strong: number; calm: boolean }
const LOST = 34, FAR = 16   // a colour that finds no partner; farther than this it is another colour
const vivid = (c: Color) => Math.hypot(c.lab[1], c.lab[2]) > 45, quiet = (c: Color) => Math.hypot(c.lab[1], c.lab[2]) < 16
/** The rules, in the order of their weight:
 *  1. your colours come first: each one must be found in the combination, the large ones above all;
 *  2. the combination adds one or two colours, or there is nothing to go and look for;
 *  3. light against dark, so the pieces stand apart;
 *  4. one strong colour speaks, three shout;   5. something quiet to rest on. */
export function matches(yours: { lab: number[]; share: number }[], size = 0, n = 12): Match[] {
  const mine = [...yours].sort((a, b) => b.share - a.share).slice(0, 4); if (!mine.length) return []
  const all = mine.reduce((s, f) => s + Math.max(.08, f.share), 0), out: Match[] = []
  for (const set of SETS) {
    if (size && set.colors.length !== size) continue
    const far = mine.map(f => set.colors.map(c => apart(f.lab, c.lab)))
    let best = Infinity, who: number[] = []
    const seat = (i: number, taken: number[], sum: number) => {
      if (sum >= best) return
      if (i === mine.length) { best = sum; who = taken; return }
      const w = Math.max(.08, mine[i].share) / all
      set.colors.forEach((_, c) => { if (!taken.includes(c) && far[i][c] < FAR) seat(i + 1, [...taken, c], sum + w * far[i][c]) })
      seat(i + 1, [...taken, -1], sum + w * LOST)
    }
    seat(0, [], 0)
    const worn = who.filter(c => c >= 0); if (!worn.length || who[0] < 0) continue
    const add = set.colors.filter((_, c) => !worn.includes(c)), light = set.colors.map(c => c.lab[0]), gap = Math.max(...light) - Math.min(...light), strong = set.colors.filter(vivid).length, calm = set.colors.some(quiet)
    const score = 100 - 3 * best + (add.length === 1 || add.length === 2 ? 10 : add.length ? 4 : -12) + (gap >= 25 ? 6 : gap < 12 ? -8 : 0) + (strong === 1 ? 5 : strong > 2 ? -8 : 0) + (calm ? 4 : 0)
    out.push({ set, score, worn: worn.map(c => set.colors[c]), add, off: best, clear: gap >= 25, strong, calm })
  }
  // two answers that add the same thing are one answer
  const had = new Set<string>()
  return out.sort((a, b) => b.score - a.score || a.set.n - b.set.n).filter(m => { const k = m.add.map(c => c.n).sort().join() || `=${m.set.n}`; return !had.has(k) && had.add(k) }).slice(0, n)
}

/** The combination in the order it is worn (coat or shirt, …, legs, shoes): what was worn above in the photo stays above, what was below stays on the legs, the added ones fill the rest. */
export function dress(set: Set3, yours: Pick<Found, 'lab' | 'at'>[]): Color[] {
  const left = [...set.colors], n = left.length, legs = n > 3 ? 2 : 1, out: (Color | undefined)[] = Array(n).fill(undefined)
  const mine = yours.map(f => ({ f, c: left.reduce((a, b) => apart(f.lab, b.lab) < apart(f.lab, a.lab) ? b : a) })).filter(({ f, c }, i, l) => apart(f.lab, c.lab) < LOST && l.findIndex(x => x.c === c) === i).sort((a, b) => a.f.at[1] - b.f.at[1])
  const put = (i: number, c: Color) => { out[i] = c; left.splice(left.indexOf(c), 1) }
  if (mine.length > 1) { put(0, mine[0].c); put(legs, mine[mine.length - 1].c) } else if (mine.length) put(mine[0].f.at[1] < .55 ? 0 : legs, mine[0].c)
  return out.map(c => c ?? left.shift()!)
}
