#!/usr/bin/env node
// specs.mjs + scenes.json -> public/looks/<key>.css (one look, asked for only when it is chosen) and src/gallery.gen.ts (names, shelves,
// the colours the cover engine needs). Colours are pushed until every pair of words and surface can be read; a look that cannot be
// brought there stops the build. Run after changing a line:  node scripts/gallery/build.mjs
// --check writes nothing and fails when a file on disk is not what the lines say now (the gate asks).
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { contrast, mix, rgba, luminance } from '../../src/ui/coverColor.ts'
import { SPECS } from './specs.mjs'
import { KINDS } from './doors.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url)), OUT = path.join(HERE, '../../public/looks')
const SCENES = JSON.parse(fs.readFileSync(path.join(HERE, 'scenes.json'), 'utf8'))
const FONT = {
  sys: 'var(--font-system)', chakra: '"Chakra Petch", var(--font-system)', alegreya: 'Alegreya, var(--font-serif)', grenze: '"Grenze Gotisch", Alegreya, var(--font-serif)',
  playfair: '"Playfair Display", var(--font-serif)', news: '"Newsreader Sign", var(--font-serif)',
}
const SCALE = { sys: 1, chakra: 1, alegreya: 1.06, grenze: 1.12, playfair: 1, news: 1.08 }
/** Scenes drawn with css, ours: [background, colour at the foot, colours behind words] */
const DRAWN = {
  snow: ['radial-gradient(circle, #fff 2.4px, transparent 3px) 0 0 / 130px 110px, radial-gradient(circle, rgba(255, 255, 255, .75) 1.6px, transparent 2.2px) 46px 38px / 90px 84px, radial-gradient(120% 90% at 50% 0, #1d6455, #0f3b33)', '#0f3b33', ['#0f3b33', '#4f887c']],
  riso: ['radial-gradient(circle, rgba(50, 56, 160, .5) 2px, transparent 2.6px) 0 0 / 13px 13px, radial-gradient(circle 34vmax at 88% 12%, #ff5d9e 99.6%, transparent), radial-gradient(circle 30vmax at 4% 104%, #ffb3cf 99.6%, transparent), #ffd4e4', '#ffd4e4', ['#d8b6d2', '#ffd4e4']],
  blueprint: ['linear-gradient(rgba(255, 255, 255, .2) 1px, transparent 1px) 0 0 / 120px 120px, linear-gradient(90deg, rgba(255, 255, 255, .2) 1px, transparent 1px) 0 0 / 120px 120px, linear-gradient(rgba(255, 255, 255, .09) 1px, transparent 1px) 0 0 / 24px 24px, linear-gradient(90deg, rgba(255, 255, 255, .09) 1px, transparent 1px) 0 0 / 24px 24px, #173fbd', '#173fbd', ['#173fbd', '#4666ca']],
  sunrise: ['radial-gradient(circle 15vmax at 82% 0, #ffe2a8 99.4%, transparent), radial-gradient(circle 22vmax at 82% 0, #ff9a5c 99.6%, transparent), radial-gradient(circle 30vmax at 82% 0, #ff8246 99.6%, transparent), #ff6b35', '#ff6b35', ['#ff6b35', '#ff8246']],
}
const surf = ['bg', 's1', 's2', 's3']
/** Push colour c toward `to` until it holds `min` on every colour of `on`. */
const push = (c, to, on, min) => { let k = 0, v = c; while (on.some(o => contrast(v, o) < min) && k < 1) { k += .03; v = mix(c, to, Math.min(1, k)) } return v }
const errors = [], rows = []
const need = (key, what, fg, bg, min) => { const r = contrast(fg, bg); if (r < min) errors.push(`${key}: ${what} ${fg} on ${bg} is ${r.toFixed(2)}:1, needs ${min}`) }

function tune(s) {
  const dark = s.m === 'dark', white = '#ffffff', black = '#000000'
  const p = { dark, bg: s.bg }
  // surfaces step toward the light, tinted by the second colour so a warm look stays warm
  const lift = dark ? mix(s.b, white, .45) : white
  p.s1 = dark ? mix(s.bg, lift, .075) : mix(s.bg, white, .66)
  p.s2 = dark ? mix(s.bg, lift, .155) : mix(s.bg, s.b, luminance(s.b) < .25 ? .075 : .13)
  p.s3 = dark ? mix(s.bg, lift, .23) : mix(s.bg, s.b, luminance(s.b) < .25 ? .135 : .22)
  p.on = surf.map(k => p[k])
  const base = dark ? mix(white, s.a, .06) : mix(mix(s.bg, black, .84), s.b, .1)
  p.ink = push(base, dark ? white : black, dark ? p.on : [...p.on, '#b0b0b0'], dark ? 8 : 7.4)   // the greys: the darkest a cover may make Now Playing
  p.ink2 = push(mix(p.ink, s.bg, .28), p.ink, [...p.on, dark ? '#404040' : '#bdbdbd'], 5.2)
  p.ink3 = push(mix(p.ink, s.bg, .38), p.ink, p.on, 4.7)
  p.acc = push(s.a, dark ? white : black, p.on, 4.9)
  const dk = mix(s.bg, black, dark ? .5 : .9)
  p.onAcc = dark ? (contrast(dk, p.acc) >= 7 ? dk : '#0b0b0d') : '#ffffff'
  p.danger = push(dark ? '#ff8f8a' : '#b01f1f', dark ? white : black, p.on, 4.9); p.onDanger = dark ? '#2a0506' : '#ffffff'
  p.b = s.b; p.plate = s.plate ?? p.s1
  p.gilt = dark ? mix(p.acc, s.b, .18) : mix(s.b, black, .12)
  p.thread = dark ? mix(p.acc, white, .25) : p.acc
  p.screw = dark ? '#b9b3a8' : '#8d8d92'
  p.mailA = '#c8353b'; p.mailB = '#2b5ba8'
  p.leaf = mix(p.plate, black, .07)
  p.g = s.g; p.pal = s.pal; p.palInk = s.pal?.map(c => contrast('#141414', c) >= contrast(white, c) ? '#141414' : white)
  // words of a door that has its own colour
  if (s.plate) { const lt = luminance(s.plate) > .4; p.pInk = lt ? '#24170e' : '#fff3e2'; p.pInk2 = lt ? '#4d3826' : '#f6dfc4' }
  p.a = (k, al) => rgba(p[k] ?? k, al)
  p.mix = (k, to, t) => mix(p[k] ?? k, to, t)
  return p
}

function css(s) {
  const p = tune(s), { dark } = p, k = `g-${s.k}`, drawn = s.s.startsWith('css:') ? DRAWN[s.s.slice(4)] : null
  const sc = drawn ? { ground: drawn[1], greet: drawn[2], all: drawn[2] } : SCENES[s.k]
  if (!sc) throw new Error(k + ': no scene measured, run scenes.py')
  const url = `url(/looks/${s.s}.webp)`
  // ── what is asked of the colours ──
  for (const o of p.on) for (const [n, c, m] of [['ink', p.ink, 7], ['ink-2', p.ink2, 4.5], ['ink-3', p.ink3, 4.5], ['accent', p.acc, 4.5], ['danger', p.danger, 4.5]]) need(k, n, c, o, m)
  need(k, 'on-accent', p.onAcc, p.acc, 4.5); need(k, 'on-danger', p.onDanger, p.danger, 4.5)
  if (s.plate) { need(k, 'door name', p.pInk, s.plate, 7); need(k, 'door line', p.pInk2, s.plate, 5) }
  p.pal && ['poster', 'anti', 'puffy'].includes(s.door) && p.pal.forEach((c, i) => need(k, 'door ' + i, p.palInk[i], c, 4.6))
  // pages: how much of the page colour must lie over the scene so the faintest words still read on its worst spot
  let tint = .84; const worst = t => Math.min(...sc.all.flatMap(c => [contrast(p.ink3, mix(c, p.bg, t)) / 4.6, contrast(p.acc, mix(c, p.bg, t)) / 4.6, contrast(p.ink, mix(c, p.bg, t)) / 7]))
  while (worst(tint) < 1 && tint < 1) tint += .01
  // the greeting: a light of the page colour behind it, or a plate of its own when that would have to be a wall
  let veil = 0; while (sc.greet.some(c => contrast(p.ink, mix(c, p.bg, veil)) < 5.2) && veil < 1) veil += .04
  const plaque = s.plaque || veil > .74
  if (s.door === 'glass') for (const c of sc.all) { need(k, 'line on glass', p.ink2, mix(c, p.s1, .86), 4.5); need(k, 'name on glass', p.ink, mix(c, p.s1, .86), 7) }

  const S = `:root[data-theme="${k}"][data-theme]`, pano = s.y !== undefined, y = s.y ?? 0
  const v = plaque ? 0 : Math.min(1, veil), glow = (w, h) => v ? `radial-gradient(${w}px ${h}px at 0 ${h > 130 ? 46 : 34}px, ${p.a('bg', +v.toFixed(2))} 46%, ${p.a('bg', 0)}), ` : ''
  const scene = drawn ? drawn[0] : null
  const homePhone = scene ? scene : `${url} ${Math.round(s.x * 100)}% 0 / cover no-repeat, ${sc.ground}`
  const homeDesk = scene ? scene : pano
    ? `linear-gradient(${p.a(sc.ground, 0)}, ${sc.ground}) 0 calc(${(56.25 * (1 - y) - 14).toFixed(2)}vw + 1px) / 100% 14vw no-repeat, ${url} 50% ${(-56.25 * y).toFixed(2)}vw / 100% auto no-repeat, ${sc.ground}`
    : `${url} center / cover no-repeat, ${sc.ground}`
  const out = `/* ${s.n}: made by scripts/gallery/build.mjs from one line of specs.mjs; change it there. ${drawn || s.s.startsWith('style-') ? 'The scene is ours (scripts/gallery/styles-art.py).' : 'Scene after "' + s.s + '" of Fragma UI, MIT, see LICENSE-fragma-ui.txt.'} */
S {
  --font-sans: var(--font-system); --font-title: ${FONT[s.f]}; --title-scale: ${SCALE[s.f]}; --title-track: ${s.caps ? '.02em' : s.f === 'sys' ? '-.02em' : '0'};
  --r-xs: ${Math.min(6, Math.round(s.r / 3))}px; --r-s: ${Math.min(9, Math.round(s.r / 2))}px; --r-m: ${Math.min(14, Math.round(s.r * .8))}px; --r-l: ${Math.min(20, s.r)}px; --r-xl: ${Math.min(26, Math.round(s.r * 1.3))}px; --r-pill: ${s.r > 5 ? 999 : s.r}px; --door-r: ${Math.min(30, s.r)}px;
  --c-bg: ${p.bg}; --c-surface-1: ${p.s1}; --c-surface-2: ${p.s2}; --c-surface-3: ${p.s3};
  --c-ink: ${p.ink}; --c-ink-2: ${p.ink2}; --c-ink-3: ${p.ink3};
  --c-line: ${p.a('ink', .15)}; --c-line-2: ${p.a('ink', .3)}; --c-line-3: ${p.a('ink', .52)};
  --c-accent: ${p.acc}; --c-on-accent: ${p.onAcc}; --c-danger: ${p.danger}; --c-on-danger: ${p.onDanger};
  --c-scrim: ${dark ? rgba(mix(p.bg, '#000000', .6), .74) : p.a('ink', .5)}; --c-glass: ${p.a('bg', .95)}; --c-tile-ring: ${p.a('ink', .24)}; --c-gloss: rgba(255, 255, 255, ${dark ? .06 : .22});
  --c-skel: ${p.s2}; --c-skel-2: ${p.s3};
  --sh-1: 0 1px 2px ${dark ? 'rgba(0, 0, 0, .5)' : p.a('ink', .18)}; --sh-2: 0 2px 6px ${dark ? 'rgba(0, 0, 0, .4)' : p.a('ink', .16)}, 0 20px 44px -14px ${dark ? 'rgba(0, 0, 0, .9)' : p.a('ink', .46)};
  --amb-wash: linear-gradient(${p.a('bg', .08)}, ${p.a('bg', .2)}); --cc-sh: ${dark ? 'rgba(0, 0, 0, .55)' : p.a('ink', .32)};
  --hub-screen: ${mix(s.b, '#000000', .2)}; --hub-screen-2: ${p.acc}; --hub-shelf: ${mix(s.b, '#000000', .3)};
  --plate: ${p.plate}; color-scheme: ${s.m};
  --frame: none; --orn: none; --crest: none; --fine: inset 0 0 0 1px var(--c-line-2); --bar-edge: linear-gradient(var(--c-line-2), var(--c-line-2)); --bar-edge-h: 1px; --frame-in: 10px;
}
@media (max-width: 899px) { S { --frame-in: 6px; } }
S .home-tile::after, S .home-tile::before, S .home::before { content: none; }
S .hub-crest { display: none; }
S :is(.ui-sheet:not(.ui-sheet--pop), .dlg) { border: 0; border-image: none; border-radius: var(--r-xl); box-shadow: var(--sh-2), var(--fine); }
S .home-tile { border-radius: var(--door-r); background: var(--plate);${s.plate ? ` --c-ink: ${p.pInk}; --c-ink-2: ${p.pInk2}; --c-hover: ${p.pInk}; --paper-bg: ${s.plate}; --paper-ink: ${p.pInk};` : ''} }
S .home-tile:not(.hub-paper) .hub-art { border-radius: max(0px, var(--door-r) - var(--frame-in)); }
S .home-tile.hub-paper { padding-left: 16px; padding-right: 16px; }
S .home-tile.hub-paper .hub-name { border-bottom: 1px solid currentColor; font: 700 clamp(18px, 1.6vw, 30px)/1.3 var(--font-title); letter-spacing: -.02em; white-space: nowrap; }
S :is(.room-tab[aria-current="page"], .ui-chip[aria-pressed="true"], .ui-seg-btn[aria-pressed="true"]) { background: var(--c-accent); color: var(--c-on-accent); }
@media (max-width: 899px) { S .home-tile.hub-paper { padding-left: 12px; padding-right: 12px; } S .home-tile.hub-paper .hub-name { font-size: min(13.4px, 3.3vw); letter-spacing: -.03em; }
  S .home-tile:not(.hub-music, .hub-paper) .hub-name { font-size: 15px; white-space: nowrap; }
  S .home-tile:not(.hub-music, .hub-paper) { padding-left: 9px; padding-right: 9px; } S .home-tile:not(.hub-music, .hub-paper) .hub-name { font-size: 13.5px; } }
@media (min-width: 900px) and (max-aspect-ratio: 1/1) { S .home-tile.hub-paper .hub-name { font-size: clamp(20px, 2.6vw, 38px); } }
/* the scene: whole on Trang chủ, a breath of it behind the other pages */
S .app-shell::before { background: linear-gradient(${p.a('bg', +tint.toFixed(2))}, ${p.a('bg', +Math.min(1, tint + .03).toFixed(2))}), ${scene ?? `${url} center / cover no-repeat`}; }
S .app-shell[data-home]::before { background: ${glow(400, 96)}${homePhone}; }
@media (min-width: 900px) { S .app-shell[data-home]::before { background: ${glow(780, 170)}${homeDesk}; } }
S .home-custom { background: ${p.s2}; }
${plaque ? `S .home-top h1 { flex: 0 1 auto; margin-right: auto; padding: 4px 16px 6px; background: ${p.bg}; box-shadow: 0 0 0 2px var(--c-ink); }
` : ''}${s.caps ? `S :is(.home-top h1, .ui-h1, .ui-ph-title, .ui-h2, .room-name, .hub-name, .place-name) { text-transform: uppercase; }
S .home-tile.hub-paper .hub-name { font-size: clamp(16px, 1.36vw, 26px); }
@media (max-width: 899px) { S .home-tile.hub-paper .hub-name { font-size: min(12px, 3vw); } }
@media (min-width: 900px) and (max-aspect-ratio: 1/1) { S .home-tile.hub-paper .hub-name { font-size: clamp(18px, 2.3vw, 34px); } }
` : ''}${s.lower ? `S :is(.home-top h1, .ui-h1, .ui-ph-title, .ui-h2, .room-name, .hub-name, .place-name) { text-transform: lowercase; }
` : ''}/* the doors: ${s.door} */
${KINDS[s.door](p)}
${s.edge ? `S { --bar-edge: ${s.edge}; --bar-edge-h: 3px; }\n` : ''}${s.duo ? `/* our own drawings printed in the two inks of the look */
S .hub-pic { filter: grayscale(1) brightness(${dark ? .8 : 1}) contrast(1.2); }
S .door-system .hub-pic { filter: grayscale(1) brightness(1.7) contrast(.85); }
S :is(.door-comics, .door-notes, .door-forms, .door-diagrams, .door-colors, .door-ai, .door-system, .door-github, .door-arxiv, .door-top, .link-tile) .hub-art::after { content: ""; position: absolute; inset: 0; background: linear-gradient(160deg, ${s.duo.join(', ')}); mix-blend-mode: color; }
` : ''}S .np { --paper-bg: ${p.s1}; --paper-ink: ${p.ink}; --np-ink-2: ${p.ink2}; --np-line: ${p.a('ink', .32)}; --np-mark: ${p.acc}; }
${dark ? '' : `S .npo-bg::after { background: linear-gradient(rgba(255, 255, 255, .12), transparent 40%, rgba(255, 255, 255, .2)); }
S .npl-line.is-on .npl-o { text-shadow: none; }
S .rl-page { --rl-ok: #245016; --rl-caution: #5a4200; --rl-warn: #7a3304; }
S { --viz-1: #2064bd; --viz-2: #b0480c; --viz-3: #00715e; --viz-4: #805a00; --viz-5: #b02a64; --viz-6: #2a701b; --viz-7: #6246d6; --viz-8: #b63133;
  --viz-o1: #0e3d7e; --viz-o2: #1757ac; --viz-o3: #2370cd; --viz-o4: #338ced; --viz-heat: #2370cd; --viz-ok: #2f7d1f; }
`}`
  rows.push({ key: k, name: s.n, cat: s.c, words: s.w, mode: s.m, bg: p.bg, s2: p.s2, ink: p.ink, ink2: p.ink2 })
  return out.replace(/\bS(?= [{.:]|\s\{)/g, S)
}

const files = SPECS.map(s => [`g-${s.k}.css`, css(s)])
if (new Set(SPECS.map(s => s.k)).size !== SPECS.length) errors.push('two looks share a key')
if (errors.length) { console.error(errors.join('\n')); process.exit(1) }
if (process.argv.includes('--check')) {
  const old = files.filter(([n, c]) => !fs.existsSync(path.join(OUT, n)) || fs.readFileSync(path.join(OUT, n), 'utf8').replace(/\r/g, '') !== c.replace(/\r/g, '')).map(([n]) => n)
  if (old.length) { console.error(`gallery: ${old.join(', ')} not made anew after a change. Run node scripts/gallery/build.mjs`); process.exit(1) }
  console.log(`gallery: ${files.length} looks are what their lines say`); process.exit(0)
}
fs.mkdirSync(OUT, { recursive: true })
for (const f of fs.readdirSync(OUT)) if (/^g-.*\.css$/.test(f) && !files.some(([n]) => n === f)) fs.rmSync(path.join(OUT, f))
for (const [n, c] of files) fs.writeFileSync(path.join(OUT, n), c)
const q = JSON.stringify
fs.writeFileSync(path.join(HERE, '../../src/gallery.gen.ts'), `// Made by scripts/gallery/build.mjs from specs.mjs. Do not edit: change the line there and run it again.
// key, name, shelf, words to search by, mode, page, surface-2, ink, ink-2 (the last five are what the cover-colour engine needs)
export type GalleryKey = \`g-\${string}\`
export type GalleryLook = [key: GalleryKey, name: string, shelf: string, words: string, mode: 'dark' | 'light', bg: string, surface2: string, ink: string, ink2: string]
export const GALLERY: GalleryLook[] = [
${rows.map(r => `  [${[r.key, r.name, r.cat, r.words, r.mode, r.bg, r.s2, r.ink, r.ink2].map(q).join(', ')}],`).join('\n').replace(/"/g, "'")}
]
`)
console.log(`gallery: ${files.length} looks, ${(files.reduce((n, [, c]) => n + c.length, 0) / files.length / 1024).toFixed(1)} KB each`)
