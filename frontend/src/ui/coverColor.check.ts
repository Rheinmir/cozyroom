// Run: node frontend/src/ui/coverColor.check.ts   (Node ≥ 22.6 strips the types)
// Proves the cover-colour engine keeps text readable for ANY cover in every theme (FE-A01/A06),
// and that the theme constants in coverColor.ts match src/styles/tokens.css.
import { THEMES, toneFor, luminance, mix, fallbackArt, gridFromPixels, hashString, type ThemeName, type Hex } from './coverColor.ts'

// Node built-ins through a computed specifier: the app's tsconfig has no Node types (same as the other *.check.ts).
const { readFileSync } = await import('node:' + 'fs') as { readFileSync(u: URL, enc: 'utf8'): string }
const proc = (globalThis as unknown as { process: { exit(code: number): never } }).process

// the same colours come back in every look: work each one out once (116 looks: 20 s without this)
const lums = new Map<Hex, number>()
const lum = (h: Hex) => { let v = lums.get(h); if (v === undefined) lums.set(h, v = luminance(h)); return v }
const contrast = (a: Hex, b: Hex) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }

const fails: string[] = []
const need = (ok: boolean, msg: string) => { if (!ok) fails.push(msg) }
const f2 = (n: number) => n.toFixed(2)
const themes = Object.keys(THEMES) as ThemeName[]

// ── 1. tokens.css: the engine's constants are the real tokens, and the token pairs are AA ──
const css = readFileSync(new URL('../styles/tokens.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const block = (sel: RegExp) => { const m = css.match(sel); if (!m) throw new Error('tokens.css: block not found ' + sel); return m[1] }
const vars = (s: string) => Object.fromEntries([...s.matchAll(/(--c-[\w-]+)\s*:\s*(#[0-9a-f]{6})\s*;/gi)].map(m => [m[1], m[2].toLowerCase()]))
// a look of the gallery has a file of its own: its first block holds the tokens, all three surfaces on one line
const look = (t: string) => vars(readFileSync(new URL(`../../public/looks/${t}.css`, import.meta.url), 'utf8').match(/\{([\s\S]*?)\n\}/)![1])
const tok = Object.fromEntries(themes.map(t => [t, t.startsWith('g-') ? look(t) : vars(block(t === 'tron' ? /^:root\s*\{([\s\S]*?)\n\}/m : new RegExp(`:root\\[data-theme="${t}"\\]\\s*\\{([\\s\\S]*?)\\n\\}`)))])) as Record<ThemeName, Record<string, string>>
for (const t of themes) {
  const v = tok[t], th = THEMES[t]
  for (const [k, c] of [['--c-bg', th.bg], ['--c-surface-2', th.surface2], ['--c-ink', th.ink], ['--c-ink-2', th.ink2]] as const)
    need(v[k] === c, `${t}: coverColor.ts THEMES says ${k} ${c}, tokens.css says ${v[k]}`)
  const surfaces = ['--c-bg', '--c-surface-1', '--c-surface-2', '--c-surface-3']
  for (const s of surfaces) {
    for (const [ink, min] of [['--c-ink', 7], ['--c-ink-2', 4.5], ['--c-ink-3', 4.5], ['--c-accent', 4.5], ['--c-danger', 4.5]] as const)
      need(contrast(v[ink], v[s]) >= min, `${t}: ${ink} on ${s} is ${f2(contrast(v[ink], v[s]))}:1, needs ${min}`)
  }
  need(contrast(v['--c-on-accent'], v['--c-accent']) >= 4.5, `${t}: --c-on-accent on --c-accent ${f2(contrast(v['--c-on-accent'], v['--c-accent']))}:1`)
  need(contrast(v['--c-on-danger'], v['--c-danger']) >= 4.5, `${t}: --c-on-danger on --c-danger ${f2(contrast(v['--c-on-danger'], v['--c-danger']))}:1`)
}

// ── 2. synthetic covers ──
const fill = (h: Hex): Hex[] => Array(36).fill(h)
const grid = (f: (x: number, y: number) => Hex): Hex[] => Array.from({ length: 36 }, (_, i) => f(i % 6, (i / 6) | 0))
let seed = 7
const rnd = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) / 2 ** 32
const rhex = () => '#' + [0, 0, 0].map(() => Math.floor(rnd() * 256).toString(16).padStart(2, '0')).join('')
const covers: [string, Hex[] | null][] = [
  ['white', fill('#ffffff')], ['near-white', fill('#f4f1ea')], ['pastel pink', fill('#fde2ea')], ['pale yellow', fill('#fff7b0')],
  ['black', fill('#000000')], ['near-black', fill('#0d0b0a')], ['dark navy', fill('#0a1030')],
  ['red', fill('#ff0000')], ['green', fill('#00ff00')], ['blue', fill('#0000ff')], ['yellow', fill('#ffff00')],
  ['magenta', fill('#ff00ff')], ['cyan', fill('#00ffff')], ['orange', fill('#ff7a00')],
  ['grey 50%', fill('#808080')], ['grey dark', fill('#3a3a3a')], ['grey light', fill('#c8c8c8')],
  ['checker b/w', grid((x, y) => (x + y) % 2 ? '#000000' : '#ffffff')],
  ['half white / half red', grid(x => x < 3 ? '#ffffff' : '#d00000')],
  ['stripes yellow/blue', grid((_, y) => y % 2 ? '#ffe600' : '#0026ff')],
  ['spotlight on black', grid((x, y) => (x - 2.5) ** 2 + (y - 2.5) ** 2 < 3 ? '#fffbe0' : '#050505')],
  ['red title on grey photo', grid((x, y) => y === 1 && x > 0 && x < 5 ? '#e01010' : '#9a9a96')],
  ['gradient red→blue', grid(x => mix('#ff2000', '#0030ff', x / 5))],
  ['real: 冯提莫', 'd1d2dccfd0dabcbfc9babdc8bcc0cbb0b5c1d4d7e1d1d2dd52515d7c7884c3c6d0b9bdc8d3d6e0d2d3ddaf9ca0c7b9bdc6c9d3bdc0cccdced8d8d9e1d6c2c2e4dadcc8cad4babec9c0c3cee4e5ebe7dedff0ebeed8dae2b3b8c3b2b6c2e9e1e3ece9ece6d5d2d0d1d9aeb2bf'.match(/.{6}/g)!.map(h => '#' + h)],
  ['real: ABBA', '0609311b1a3950413a0d082006041a06030e1816483c375764504d0e0a2402020e0a07230b0e25a698a64541723e3137110a2b1d11312d2728795751593036786a732521532d172649311639261b6b3028754845473b4d2e14222c1b1420130e271410421b143623143c231d'.match(/.{6}/g)!.map(h => '#' + h)],
  ...Array.from({ length: 150 }, (_, i): [string, Hex[]] => [`random ${i}`, i % 3 ? grid(() => rhex()) : grid((x, y) => (x + y) % 2 ? rhex() : rhex())]),
  ...['al1', 'al-unknown', 'yt:abc', '', 'x'.repeat(40)].map((s): [string, null] => [`no cover "${s}"`, null]),
]

let pairs = 0
for (const t of themes) {
  const th = THEMES[t]
  for (const [name, cells] of covers) {
    const tone = toneFor(cells, name, t), where = `${t} ${name}`
    const stops = [tone.bg, tone.g1, tone.g2, mix(tone.bg, tone.g1, 0.5), mix(tone.bg, tone.g2, 0.5)]
    for (const s of stops) {
      need(contrast(tone.fg, s) >= 7, `${where}: ink ${tone.fg} on surface ${s} is ${f2(contrast(tone.fg, s))}:1, needs 7`)
      need(contrast(tone.mu, s) >= 4.5, `${where}: muted ink ${tone.mu} on surface ${s} is ${f2(contrast(tone.mu, s))}:1, needs 4.5`)
      pairs += 2
    }
    // the ambient grids are blurred: test every cell, every neighbour midpoint and every 2×2 mean
    const blends = (g: Hex[]) => {
      const out = [...g]
      for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) {
        const c = g[y * 6 + x]
        if (x < 5) out.push(mix(c, g[y * 6 + x + 1], 0.5))
        if (y < 5) out.push(mix(c, g[(y + 1) * 6 + x], 0.5))
        if (x < 5 && y < 5) out.push(mix(mix(c, g[y * 6 + x + 1], 0.5), mix(g[(y + 1) * 6 + x], g[(y + 1) * 6 + x + 1], 0.5), 0.5))
      }
      return out
    }
    for (const c of blends(tone.npo)) {
      need(contrast(tone.fg, c) >= 7, `${where}: Now Playing ink on ambient ${c} is ${f2(contrast(tone.fg, c))}:1, needs 7`)
      need(contrast(tone.mu, c) >= 4.5, `${where}: Now Playing muted ink on ambient ${c} is ${f2(contrast(tone.mu, c))}:1, needs 4.5`)
      pairs += 2
    }
    for (const c of blends(tone.page)) {
      need(contrast(th.ink, c) >= 7, `${where}: page ink on ambient ${c} is ${f2(contrast(th.ink, c))}:1, needs 7`)
      need(contrast(th.ink2, c) >= 4.5, `${where}: page muted ink on ambient ${c} is ${f2(contrast(th.ink2, c))}:1, needs 4.5`)
      pairs += 2
    }
    need(contrast(tone.accent, th.bg) >= 4.5 && contrast(tone.accent, th.surface2) >= 4.5, `${where}: accent ${tone.accent} is not AA on the page`)
    need(contrast(tone.onAccent, tone.accent) >= 4.5, `${where}: text on accent ${f2(contrast(tone.onAccent, tone.accent))}:1`)
    pairs += 3
  }
}

// ── 3. the designed no-cover tile: white glyph on its base field (≥ 4.5 even for small tiles) ──
for (let i = 0; i < 64; i++) {
  const art = fallbackArt('seed' + i, 'Album ' + i)
  need(contrast('#ffffff', art.b) >= 4.5, `no-cover tile ${i}: glyph on field ${f2(contrast('#ffffff', art.b))}:1, needs 4.5`)
  need(contrast('#ffffff', art.c) >= 3, `no-cover tile ${i}: glyph on shade ${f2(contrast('#ffffff', art.c))}:1, needs 3`)
}
const g = (l: string | null) => fallbackArt('s', l).glyph
need(g('dQw4w9WgXcQ') === '♪' && g('Unknown Album') === '♪' && g('') === '♪' && g(null) === '♪', 'junk titles must show ♪')
need(g('ánh trăng') === 'Á' && g('天若有情') === '天' && g('(1) Intro') === '1', `glyphs: ${g('ánh trăng')} ${g('天若有情')} ${g('(1) Intro')}`)

// ── 4. grid sampling: block mean of a 12×12 two-tone image ──
const px = new Uint8ClampedArray(12 * 12 * 4)
for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) px.set(x < 6 ? [255, 0, 0, 255] : [0, 0, 255, 255], (y * 12 + x) * 4)
const s = gridFromPixels(px, 12, 12)
need(s.length === 36 && s[0] === '#ff0000' && s[5] === '#0000ff' && s[33] === '#0000ff', 'gridFromPixels block mean ' + s.slice(0, 6).join(','))
need(hashString('al1') === hashString('al1') && hashString('al1') !== hashString('al2'), 'hash must be stable')

if (fails.length) {
  console.log(fails.slice(0, 40).join('\n'))
  console.log(`\ncoverColor.check: ${fails.length} failure(s)`)
  proc.exit(1)
}
console.log(`coverColor.check: ok (${covers.length} covers x ${themes.length} themes, ${pairs} contrast pairs, tokens.css and public/looks in sync)`)
