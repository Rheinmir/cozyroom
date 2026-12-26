// The outline of each thing in the room, for the light around it when its card is pointed at (FE-A33). All pictures share one layout, so one set fits every look.
// room.cpp says which thing is where (TAG), this draws the line around it:   things.sh   -> src/pages/hub/things.gen.ts
import fs from 'node:fs'
const [, , from, moved, to, disc] = process.argv, raw = fs.readFileSync(from), n = raw.readInt32LE(0), at = raw.subarray(4), then = fs.readFileSync(moved).subarray(4)
const KEYS = 'music films books comics github arxiv news top notes forms ai system nook1 nook2 nook3 window1 window2 window3 desk1 desk2 desk3 cabinet1 cabinet2 cabinet3'.split(' ')
// what is seen through the window, and the cloth of the screen: part of their thing, and a place of its own for the views of a sound (moods.py)
const PART = { 25: 5, 26: 2 }
const blur = (f, r) => { for (const [dx, dy] of [[1, 0], [0, 1]]) { const g = new Float32Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let s = 0, c = 0; for (let k = -r; k <= r; k++) { const X = x + dx * k, Y = y + dy * k; if (X >= 0 && Y >= 0 && X < n && Y < n) { s += f[Y * n + X]; c++ } } g[y * n + x] = s / c } f = g } return f }
const grow = (f, r, on) => { const d = blur(f, r).map(v => on ? +(v > .001) : +(v > .999)); return d }
/** The closed lines where the field crosses .5 (marching squares), outer ones only: a hole in a thing is no edge of it. */
function lines(f) {
  const next = new Map(), key = (x, y, d) => (y * n + x) * 2 + d, spot = k => { const d = k & 1, i = k >> 1, x = i % n, y = (i - x) / n, a = f[i], b = f[d ? i + n : i + 1], t = (.5 - a) / (b - a); return d ? [x, y + t] : [x + t, y] }
  for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) {
    const i = y * n + x, c = (f[i] > .5) | (f[i + 1] > .5) << 1 | (f[i + n + 1] > .5) << 2 | (f[i + n] > .5) << 3; if (!c || c === 15) continue
    const T = key(x, y, 0), R = key(x + 1, y, 1), B = key(x, y + 1, 0), L = key(x, y, 1)
    for (const [a, b] of { 1: [[L, T]], 2: [[T, R]], 3: [[L, R]], 4: [[R, B]], 5: [[L, T], [R, B]], 6: [[T, B]], 7: [[L, B]], 8: [[B, L]], 9: [[B, T]], 10: [[T, R], [B, L]], 11: [[B, R]], 12: [[R, L]], 13: [[R, T]], 14: [[T, L]] }[c]) next.set(a, b)
  }
  const out = []
  while (next.size) { const [first] = next.keys(), l = []; let k = first; while (next.has(k)) { l.push(spot(k)); const b = next.get(k); next.delete(k); k = b } out.push(l) }
  return out.map(l => ({ l, area: l.reduce((s, [x, y], i) => { const [X, Y] = l[(i + 1) % l.length]; return s + X * y - x * Y }, 0) / 2 })).filter(o => o.area > n * n * 7e-5).map(o => o.l)
}
const thin = (l, e) => { const go = (a, b) => { let m = 0, k = -1; const [x, y] = l[a], [X, Y] = l[b], len = Math.hypot(X - x, Y - y) || 1e-9; for (let i = a + 1; i < b; i++) { const d = Math.hypot(X - x, Y - y) < 1e-6 ? Math.hypot(l[i][0] - x, l[i][1] - y) : Math.abs((X - x) * (y - l[i][1]) - (x - l[i][0]) * (Y - y)) / len; if (d > m) { m = d; k = i } } return m > e ? [...go(a, k), ...go(k, b)] : [l[a]] }; const h = l.length >> 1; return [...go(0, h), ...go(h, l.length - 1)] }
const outline = (at, i) => {
  let f = new Float32Array(n * n); for (let k = 0; k < f.length; k++) f[k] = +((PART[at[k]] ?? at[k]) === i + 1)
  if (!f.some(Boolean)) return null
  f = grow(grow(f, 6, true), 3, false)   // closes what a thin thing in front cuts, and stands a hair outside the thing
  const ls = lines(blur(f, 2)), all = ls.flat(), k = 1000 / n, c = v => +(v * k).toFixed(1)
  const xs = all.map(p => p[0]), ys = all.map(p => p[1])
  return { box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map(v => Math.round(v * k)), d: ls.map(l => 'M' + thin(l, .7).map(([x, y]) => `${c(x)} ${c(y)}`).join('L') + 'Z').join('') }
}
// `end`: around the thing as its last frame shows it (acts.py), where that is no longer the same line
const out = KEYS.flatMap((key, i) => { const a = outline(at, i); if (!a) return []; const b = outline(then, i); let far = 0; for (let k = 0; k < at.length; k++) far += +((at[k] === i + 1) !== (then[k] === i + 1)); return [[key, i < 12 && far > n * n * 2e-5 ? { ...a, end: b.d } : a]] })
fs.writeFileSync(to, `// Made by scripts/room-art/things.sh. Do not edit.\n/** The things of the room in thousandths of the picture: the box around each, its outline, and the outline when it has moved (hub/Acts.tsx). A corner's own functions by their key, then what is left over in each corner for the cards its owner adds. */\nexport const THINGS: Record<string, { box: number[]; d: string; end?: string }> = {\n${out.map(([k, v]) => `  ${k}: ${JSON.stringify(v)},`).join('\n')}\n}\n/** The picture on the record of the gramophone: a circle of radius 1 laid down where it lies, as a matrix. */\nexport const DISC = 'matrix(${fs.readFileSync(disc, 'utf8').trim().split(' ').join(' ')})'\n`)
console.log(out.length, 'things', fs.statSync(to).size, 'bytes')
