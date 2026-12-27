// A photo gives the colours a person would name, always the same ones, and the combinations that hold them.   node src/colors/photo.check.ts
// @ts-nocheck: runs in node, whose types the app does not carry
import { SETS, labOf } from './book.ts'
import { boxOf, cells, dyed, flat, labs, legsOf, painted, pick, plain, soften } from './cut.ts'
import { apart, chosen, colorAt, colorsOf, dress, matches, together } from './photo.ts'

const faults: string[] = [], no = (ok: boolean, what: string) => { if (!ok) faults.push(what) }
// the pairs of Sharma, Wu and Dalal, with which every CIEDE2000 is tried
for (const [a, b, d] of [[[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425], [[50, 2.5, 0], [73, 25, -18], 27.1492], [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644], [[2.0776, .0795, -1.135], [.9033, -.0636, -.5514], .9082], [[50, 0, 0], [50, -1, 2], 2.3669]] as [number[], number[], number][]) no(Math.abs(apart(a, b) - d) < 1e-3 && Math.abs(apart(b, a) - d) < 1e-3, `apart(${a}; ${b}) = ${apart(a, b).toFixed(4)}, expected ${d}`)

// painted photos: a ground, pieces of cloth with folds and grain
const W = 180, H = 240
type Piece = [hex: string, x: number, y: number, w: number, h: number]
function photo(bg: [string, string], pieces: Piece[], fold = .28) {
  const px = new Uint8ClampedArray(W * H * 4); let r = 7; const dice = () => (r = r * 16807 % 2147483647) / 2147483647, rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), [top, low] = bg.map(rgb)
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const p = [...pieces].reverse().find(([, a, b, w, h]) => x >= a && x < a + w && y >= b && y < b + h), k = p ? 1 - fold * (.5 + .5 * Math.sin(x / 5 + y / 31)) ** 2 : 1, c = p ? rgb(p[0]) : top.map((v, i) => v + (low[i] - v) * y / H)
    for (let i = 0; i < 3; i++) px[(y * W + x) * 4 + i] = c[i] * k + (dice() - .5) * 12
    px[(y * W + x) * 4 + 3] = 255
  }
  return px
}
const cases: [string, [string, string], Piece[], string[]][] = [
  ['navy shirt, camel trousers, white wall', ['#f4f2ee', '#dcd9d2'], [['#22335c', 50, 40, 80, 90], ['#b98a55', 55, 130, 70, 100]], ['#22335c', '#b98a55']],
  ['one red dress, grey wall', ['#9a9c9e', '#7c7e81'], [['#b0232f', 45, 30, 90, 190]], ['#b0232f']],
  ['green coat, cream skirt, black boots, outdoors', ['#c9dcea', '#a9c4d8'], [['#3f5b3a', 40, 30, 100, 110], ['#efe3c6', 50, 140, 80, 60], ['#1c1b1d', 55, 200, 70, 34]], ['#3f5b3a', '#efe3c6', '#1c1b1d']],
]
for (const [name, bg, pieces, want] of cases) {
  const px = photo(bg, pieces), t0 = performance.now(), got = colorsOf(px, W, H), ms = performance.now() - t0
  no(ms < 1500, `${name}: ${Math.round(ms)} ms`)
  for (const h of want) no(got.some(f => apart(f.lab, labOf(h)) < 9), `${name}: ${h} is not found, only ${got.map(f => f.hex)}`)
  no(got.length <= want.length + 1, `${name}: ${got.length} colours, expected ${want.length}: ${got.map(f => `${f.hex} ${f.share.toFixed(2)}`)}`)
  no(!got.some(f => apart(f.lab, labOf(bg[0])) < 6), `${name}: the ground is taken for a colour`)
  no(JSON.stringify(got) === JSON.stringify(colorsOf(px, W, H)), `${name}: the second time gives something else`)
  for (const f of got) no(apart(colorAt(px, W, H, f.at).lab, f.lab) < 14, `${name}: ${f.hex} is not where it is pointed at`)
  const m = matches(chosen(got)); no(m.length >= 6, `${name}: only ${m.length} combinations`); no(m[0].off < 16 && m[0].add.length > 0, `${name}: the first answer is ${m[0].off.toFixed(1)} off and adds ${m[0].add.length}`)
  no(new Set(m.map(x => x.add.map(c => c.n).sort().join())).size === m.length, `${name}: two answers add the same`)
}
// somebody in a street: what lies round about is large and has no one ground, and still only the clothes are ticked, each cloth once
{ const l = colorsOf(photo(['#9fb0c4', '#9fb0c4'], [['#5f6d3a', 0, 0, 180, 70], ['#b9a27c', 0, 70, 50, 100], ['#8a4b2a', 135, 70, 45, 100], ['#22335c', 60, 50, 60, 90], ['#d8d2c4', 62, 140, 56, 80]]), W, H), on = chosen(l)
  for (const h of ['#22335c', '#d8d2c4']) no(on.some(f => apart(f.lab, labOf(h)) < 9), `street: ${h} is not ticked, only ${on.map(f => f.hex)}`)
  no(on.length === 2, `street: ${on.length} ticked: ${on.map(f => f.hex)}, of ${l.map(f => `${f.hex} ${f.core.toFixed(1)}`)}`)
  no(chosen([0, 4, 8].map(d => ({ hex: '', lab: [30 + d, 5, -40], share: .3, at: [.5, .5], skin: false, core: 1.5 }))).length === 1, 'three folds of one blue are ticked as three colours') }
// tried on, the shirt of the photo stays above and the trousers below, and every colour is worn once
for (const s of SETS.filter(s => s.colors.length > 1)) { const [a, b] = s.colors, up = { lab: a.lab, at: [.5, .3] as [number, number] }, low = { lab: b.lab, at: [.5, .8] as [number, number] }, legs = s.colors.length > 3 ? 2 : 1, d = dress(s, [low, up]); no(d[0] === a && d[legs] === b && new Set(d).size === s.colors.length, `dress(${s.n}): ${d.map(c => c?.name)}`); no(dress(s, [low])[legs] === b, `dress(${s.n}): trousers alone are not on the legs`) }
// a photo filled to its edges, one that is cut out, an empty one
no(colorsOf(photo(['#22335c', '#22335c'], []), W, H).length === 1, 'a photo of cloth alone gives no colour, or more than one')
const cut = photo(['#ffffff', '#ffffff'], [['#22335c', 50, 40, 80, 90]]); for (let i = 0; i < W * H; i++) { const x = i % W, y = Math.floor(i / W); if (x < 50 || x >= 130 || y < 40 || y >= 130) cut[i * 4 + 3] = 0 } no(colorsOf(cut, W, H).length === 1, 'what is cut out of a picture still counts')
no(colorsOf(new Uint8ClampedArray(W * H * 4), W, H).length === 0 && matches([]).length === 0, 'an empty picture gives colours')
// the colours of a combination itself lead back to it, or to one that adds to them
let home = 0; for (const s of SETS.filter(s => s.colors.length === 3)) if (matches(s.colors.slice(0, 2).map(c => ({ lab: c.lab, share: .5 })), 3, 40).some(m => m.off < .01 && m.worn.length === 2)) home++
const three = SETS.filter(s => s.colors.length === 3).length; no(home === three, `${home} of ${three} combinations are found again by two of their colours`)

// the garment out of its photo: shape(x, y) = the colour of the cloth there, or nothing; the ground is a wall with a light on it, or a street
{ const w = 300, h = 360, rgb = (s: string) => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16)), row = (p: ArrayLike<number>, q: ArrayLike<number>) => { let both = 0, one = 0; for (let i = 0; i < p.length; i++) { if (p[i] && q[i]) both++; if (p[i] || q[i]) one++ } return both / one }   // 1 = the same shape
  const scene = (cloth: (x: number, y: number) => string | null, busy: boolean) => { let r = 11; const dice = () => (r = r * 16807 % 2147483647) / 2147483647, px = new Uint8ClampedArray(w * h * 4), is = new Uint8Array(w * h), street = Array.from({ length: 60 }, () => ['#b9a27c', '#7d8a5c', '#c8c2b4', '#8f9aa6', '#a8674a', '#dcd3bd'][Math.floor(dice() * 6)])
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, c = cloth(x, y), k = c ? 1 - .25 * (.5 + .5 * Math.sin(x / 13 + y / 40)) ** 2 : busy ? 1 : .86 + .12 * x / w, q = rgb(c ?? (busy ? street[Math.floor(y / 36) * 6 + Math.floor(x / 50)] : '#f1eee8')); is[i] = c ? 1 : 0; for (let n = 0; n < 3; n++) px[i * 4 + n] = q[n] * k + (dice() - .5) * 9; px[i * 4 + 3] = 255 }
    return { px, is, lab: labs(px, w * h) } }
  const shirt = (x: number, y: number) => y > 60 && y < 300 && x > 90 && x < 210 || y > 60 && y < 130 && x > 40 && x < 260, legs = (x: number, y: number) => y > 40 && y < 330 && x > 95 && x < 205 && !(y > 130 && Math.abs(x - 150) < (y - 130) / 12), line = (l: [number, number, number, number][], v: number, m = new Uint8Array(w * h)) => { for (const [a, b, c, d] of l) for (let s = 0; s <= 80; s++) { const x = a + (c - a) * s / 80, y = b + (d - b) * s / 80; for (let q = -7; q <= 7; q++) for (let u = -7; u <= 7; u++) if (u * u + q * q < 50) m[Math.round(y + q) * w + Math.round(x + u)] = v } return m }
  const share = (cut: ArrayLike<number>) => Uint8Array.from({ length: w * h }, (_, i) => cut[i * 4 + 3] > 127 ? 1 : 0)
  // on an even ground without help, stripes and all
  const striped = scene((x, y) => shirt(x, y) ? (y + 30) % 60 < 20 ? '#e9c46a' : '#27406e' : null, false), t0 = performance.now(), on = plain(striped.lab, w, h)!, cut = on && soften(striped.px, striped.lab, on, w, h), ms = performance.now() - t0
  no(!!on && row(share(cut), striped.is) > .96, `a striped shirt on a wall: ${on ? row(share(cut), striped.is).toFixed(3) : 'nothing'} of it is cut out`); no(ms < 1500, `cutting out takes ${Math.round(ms)} ms`)
  if (on) {
    const own = labs(cut, w * h), { who, blocks } = flat(own, cut, w, h, colorsOf(cut, w, h)), box = boxOf(cut, w, h)!
    no(blocks.length === 2 && apart(blocks[0].lab, labOf('#27406e')) < 12 && apart(blocks[1].lab, labOf('#e9c46a')) < 12, `stripes become ${blocks.map(b => `${b.hex} ${b.share.toFixed(2)}`)}`); no(Math.abs(blocks.reduce((q, b) => q + b.share, 0) - 1) < .02 && blocks[0].share > .55, 'the shares of the blocks are wrong')
    no(!legsOf(cut, w, box), 'a shirt is taken for trousers')
    const seen = new Set<string>(), f = painted(cut, who, blocks.map(b => rgb(b.hex))); for (let i = 0; i < w * h; i++) if (f[i * 4 + 3] > 250) seen.add(`${f[i * 4]},${f[i * 4 + 1]},${f[i * 4 + 2]}`); no(seen.size === 2, `${seen.size} colours in the flat picture of two blocks`)
    // dyed red: the blue is red, the yellow stays, the folds stay
    const red = labOf('#b0232f'), d = labs(dyed(cut, own, blocks, 0, red, w, h), w * h), at = (l: ArrayLike<number>, x: number, y: number) => [0, 1, 2].map(c => { let s = 0; for (let q = -2; q <= 2; q++) for (let u = -2; u <= 2; u++) s += l[((y + q) * w + x + u) * 3 + c]; return s / 25 })
    no(at(d, 150, 135)[1] > 35, 'the main colour is not dyed'); no(apart(at(d, 150, 160), at(own, 150, 160)) < 6, 'the yellow stripes are dyed with it')
    const step = (l: ArrayLike<number>) => { let lo = 1e9, hi = 0; for (let x = 100; x < 200; x += 4) { const v = at(l, x, 140)[0]; lo = Math.min(lo, v); hi = Math.max(hi, v) } return hi - lo }; no(step(d) > step(own) * .5, 'the folds are gone after dyeing') }
  const trousers = scene((x, y) => legs(x, y) ? '#b98a55' : null, false), onT = plain(trousers.lab, w, h); no(!!onT && row(onT, trousers.is) > .95 && legsOf(soften(trousers.px, trousers.lab, onT, w, h), w, boxOf(soften(trousers.px, trousers.lab, onT, w, h), w, h)!), 'trousers on a wall are not cut out, or not known by their legs')
  // in a street: nothing by itself, one stroke takes the shirt, a stroke of "leave" takes the sleeve off
  const street = scene((x, y) => shirt(x, y) ? '#22335c' : null, true), c = cells(street.lab, w, h); no(!plain(street.lab, w, h), 'a street is taken for an even ground')
  const one = pick(street.lab, w, h, c, line([[130, 120, 170, 250]], 1), null); no(!!one && row(one, street.is) > .9, `one stroke in a street gives ${one ? row(one, street.is).toFixed(3) : 'nothing'} of the shirt`)
  const less = pick(street.lab, w, h, c, line([[232, 70, 232, 120]], 2, line([[130, 120, 170, 250]], 1)), null); no(!!less && !less[95 * w + 232] && !!less[200 * w + 150], 'a stroke of "leave" takes nothing away, or all')
  no(!pick(street.lab, w, h, c, new Uint8Array(w * h), null), 'without a stroke something is cut out of a street')
  no(JSON.stringify(one) === JSON.stringify(pick(street.lab, w, h, c, line([[130, 120, 170, 250]], 1), null)), 'the second cut is another one') }
// several pieces: one alone is as it was, together the main colour of each comes before the small ones, and each stands where it is worn
{ const f = (hex: string, share: number) => ({ hex, lab: labOf(hex), share, at: [.5, .5] as [number, number], skin: false, core: 1 }), top = { part: 'top' as const, colors: [f('#22335c', .6), f('#b0232f', .3), f('#efe3c6', .1)] }, low = { part: 'legs' as const, colors: [f('#b98a55', 1)] }, l = together([top, low])
  no(together([top]) === top.colors && together([]).length === 0, 'one piece alone is changed'); no(l.slice(0, 2).map(c => c.hex).sort().join() === '#22335c,#b98a55', `the main colours do not lead: ${l.map(c => c.hex)}`); no(l.length <= 4 && l.find(c => c.hex === '#b98a55')!.at[1] > .62, 'the trousers do not stand below')
  no(together([low, { ...low, part: 'top' }]).length === 1, 'the same colour twice stays two') }

if (faults.length) { console.error('photo.check: FAIL\n  ' + faults.join('\n  ')); process.exit(1) }
console.log(`photo.check: PASS (${cases.length} photos, ${three} combinations found again)`)
