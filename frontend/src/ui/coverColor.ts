// Cover-colour engine, pure part (no DOM, no React): runs in the browser and under plain Node
// (`node src/ui/coverColor.check.ts`), so no enums/namespaces/parameter properties; the one import is plain data.
//
// Input: a 6×6 grid of the cover's colours (36 hex strings, row by row) sampled by useCoverColor.ts
// from the same-origin /media/covers/:albumId?w=60, or null when there is no cover / the canvas fails.
// Output per theme: surfaces for text that sits on the cover's colour (mini player, "Nghe tiếp",
// Now Playing) and the ambient grid, brightness-capped so text contrast holds for ANY cover:
//   fg on bg/g1/g2 ≥ 7:1, mu on them ≥ 4.5:1, page ink-2 on the page ambient ≥ 4.5:1.
// Ported from prototypes/redesign-2212/a-skins/a1-bia.html (toneOf, governed, setAccent, cover()).

import { GALLERY, type GalleryKey } from '../gallery.gen.ts'

export type ThemeName = GalleryKey | 'tron' | 'gothic' | 'victoria' | 'cyberpunk' | 'dune' | 'neomorphism' | 'wuxia' | 'gta5' | 'mediterranean' | 'european' | 'asian' | 'american' | 'african' | 'baroque' | 'indochine' | 'gouache' | 'microsoft' | 'macos' | 'gnome' | 'liquidglass' | 'goldengate' | 'miami' | 'retro' | 'chill' | 'minimalism' | 'navyline' | 'zen' | 'skeuomorphism' | 'glassmorphism' | 'webbrutalism' | 'neobrutalism' | 'y2k' | 'frutigeraero' | 'flatdesign' | 'modernism' | 'claymorphism' | 'vernacularweb' | 'aqua' | 'windowsaero' | 'youtube' | 'atlas' | 'noir'
export type Hex = string

export type CoverTone = {
  bg: Hex; fg: Hex; mu: Hex           // solid surface + text + muted text
  g1: Hex; g2: Hex                    // gradient stops drawn over bg (same contrast guarantees)
  sh: string                          // cover-coloured shadow (rgba)
  accent: Hex; onAccent: Hex          // accent for this theme (tab pill, Play button, focus ring)
  page: Hex[]; npo: Hex[]             // 36 governed cells: page ambient light / Now Playing background
  fromCover: boolean                  // false = designed hash fallback (no cover or canvas failed)
}

// Theme constants. MUST match src/styles/tokens.css (the check compares them).
export const THEMES: Record<ThemeName, {
  mode: 'dark' | 'light'; bg: Hex; surface2: Hex; ink: Hex; ink2: Hex
  toneInk: Hex; toward: Hex; accentToward: Hex
  limits: { page: number; npo: number }     // linear-light luminance: ceiling (dark) / floor (light)
}> = {
  tron: { mode: 'dark', bg: '#04070b', surface2: '#0e202b', ink: '#eafaff', ink2: '#a9cfdb', toneInk: '#ffffff', toward: '#000000', accentToward: '#ffffff', limits: { page: 0.05, npo: 0.064 } },
  gothic: { mode: 'dark', bg: '#0b0809', surface2: '#231a1a', ink: '#f1e7d8', ink2: '#c9b9a6', toneInk: '#ffffff', toward: '#000000', accentToward: '#ffffff', limits: { page: 0.05, npo: 0.064 } },
  cyberpunk: { mode: 'dark', bg: '#0b0910', surface2: '#221c2c', ink: '#f8f4e3', ink2: '#cdc4d6', toneInk: '#ffffff', toward: '#000000', accentToward: '#ffffff', limits: { page: 0.05, npo: 0.064 } },
  dune: { mode: 'light', bg: '#e6bf8a', surface2: '#dcb27a', ink: '#24120a', ink2: '#4c2a12', toneInk: '#1c1008', toward: '#ffe9c4', accentToward: '#0a1c40', limits: { page: 0.52, npo: 0.5 } },
  neomorphism: { mode: 'light', bg: '#e4e9f1', surface2: '#dbe2ec', ink: '#1b2336', ink2: '#414c64', toneInk: '#141b2b', toward: '#ffffff', accentToward: '#101a2e', limits: { page: 0.6, npo: 0.5 } },
  wuxia: { mode: 'light', bg: '#dde7df', surface2: '#cfdcd2', ink: '#10211d', ink2: '#324640', toneInk: '#0c1a17', toward: '#f4f8ef', accentToward: '#07282f', limits: { page: 0.55, npo: 0.5 } },
  gta5: { mode: 'dark', bg: '#101214', surface2: '#25292d', ink: '#ffffff', ink2: '#c6cbd0', toneInk: '#ffffff', toward: '#000000', accentToward: '#ffffff', limits: { page: 0.05, npo: 0.064 } },
  mediterranean: { mode: 'light', bg: '#edf4fa', surface2: '#dce8f3', ink: '#10264a', ink2: '#3a5275', toneInk: '#0c1a33', toward: '#ffffff', accentToward: '#071a3d', limits: { page: 0.6, npo: 0.5 } },
  european: { mode: 'light', bg: '#e9e5db', surface2: '#dcd6c8', ink: '#22252b', ink2: '#4a4c50', toneInk: '#17191d', toward: '#fbf8ef', accentToward: '#2a0b15', limits: { page: 0.57, npo: 0.5 } },
  asian: { mode: 'dark', bg: '#170a12', surface2: '#331824', ink: '#fbeed6', ink2: '#dcc3a4', toneInk: '#ffffff', toward: '#000000', accentToward: '#ffffff', limits: { page: 0.05, npo: 0.064 } },
  american: { mode: 'dark', bg: '#081412', surface2: '#19302a', ink: '#f7f0da', ink2: '#cfcaac', toneInk: '#ffffff', toward: '#000000', accentToward: '#ffffff', limits: { page: 0.05, npo: 0.064 } },
  african: { mode: 'dark', bg: '#12142f', surface2: '#272b5a', ink: '#fdf1d8', ink2: '#d8ccbe', toneInk: '#ffffff', toward: '#000000', accentToward: '#ffffff', limits: { page: 0.05, npo: 0.064 } },
  baroque: { mode: 'dark', bg: '#1a0a0c', surface2: '#401a1c', ink: '#fbeed4', ink2: '#dcc6a8', toneInk: '#ffffff', toward: '#000000', accentToward: '#ffffff', limits: { page: 0.05, npo: 0.064 } },
  indochine: { mode: 'light', bg: '#f3e7ca', surface2: '#e6d5ac', ink: '#23271f', ink2: '#494a3c', toneInk: '#17191d', toward: '#fbf8ef', accentToward: '#0c2f29', limits: { page: 0.57, npo: 0.5 } },
  gouache: { mode: 'light', bg: '#f6f1e6', surface2: '#e9dfc8', ink: '#1a1713', ink2: '#48423a', toneInk: '#17191d', toward: '#fcf9f1', accentToward: '#0a3325', limits: { page: 0.57, npo: 0.5 } },
  microsoft: { mode: 'dark', bg: '#0b1730', surface2: '#1c3058', ink: '#ffffff', ink2: '#c9d4ea', toneInk: '#ffffff', toward: '#000000', accentToward: '#ffffff', limits: { page: 0.05, npo: 0.064 } },
  macos: { mode: 'light', bg: '#f0eff4', surface2: '#e4e3ea', ink: '#1d1d1f', ink2: '#48484d', toneInk: '#141416', toward: '#ffffff', accentToward: '#0d1c3c', limits: { page: 0.6, npo: 0.5 } },
  gnome: { mode: 'dark', bg: '#1d1d20', surface2: '#36363a', ink: '#ffffff', ink2: '#d2d2d6', toneInk: '#ffffff', toward: '#000000', accentToward: '#ffffff', limits: { page: 0.05, npo: 0.064 } },
  liquidglass: { mode: 'dark', bg: '#0c1030', surface2: '#232a5c', ink: '#ffffff', ink2: '#d3d8f2', toneInk: '#ffffff', toward: '#000000', accentToward: '#ffffff', limits: { page: 0.05, npo: 0.064 } },
  goldengate: { mode: 'light', bg: '#e9eeed', surface2: '#d8e1e1', ink: '#12292f', ink2: '#3a5157', toneInk: '#0e1f24', toward: '#ffffff', accentToward: '#3a0e05', limits: { page: 0.6, npo: 0.5 } },
  miami: { mode: 'light', bg: '#fdf2ec', surface2: '#fadfda', ink: '#17343d', ink2: '#344c55', toneInk: '#0f262e', toward: '#ffffff', accentToward: '#3d0a1d', limits: { page: 0.6, npo: 0.5 } },
  retro: { mode: 'dark', bg: '#24140c', surface2: '#4a2f1c', ink: '#fdf0d5', ink2: '#e4cca6', toneInk: '#ffffff', toward: '#000000', accentToward: '#ffffff', limits: { page: 0.05, npo: 0.064 } },
  chill: { mode: 'dark', bg: '#262b41', surface2: '#414866', ink: '#fbf2e6', ink2: '#d8d2dc', toneInk: '#ffffff', toward: '#000000', accentToward: '#ffffff', limits: { page: 0.05, npo: 0.064 } },
  minimalism: { mode: 'light', bg: '#ffffff', surface2: '#f0f0ee', ink: '#111111', ink2: '#474747', toneInk: '#111111', toward: '#ffffff', accentToward: '#000000', limits: { page: 0.6, npo: 0.5 } },
  zen: { mode: 'light', bg: '#e4e2d8', surface2: '#dcd9cc', ink: '#26241f', ink2: '#474338', toneInk: '#17191d', toward: '#f1efe6', accentToward: '#26241f', limits: { page: 0.57, npo: 0.5 } },
  navyline: { mode: 'light', bg: '#f8f9fa', surface2: '#f4f5f8', ink: '#16315e', ink2: '#434447', toneInk: '#0f2346', toward: '#ffffff', accentToward: '#082352', limits: { page: 0.76, npo: 0.74 } },
  modernism: { mode: 'light', bg: '#f4f4f1', surface2: '#e4e4df', ink: '#111111', ink2: '#434343', toneInk: '#111111', toward: '#ffffff', accentToward: '#000000', limits: { page: 0.6, npo: 0.5 } },
  skeuomorphism: { mode: 'dark', bg: '#2d2b29', surface2: '#484440', ink: '#fbf4e8', ink2: '#dfd5c4', toneInk: '#ffffff', toward: '#000000', accentToward: '#ffffff', limits: { page: 0.05, npo: 0.064 } },
  glassmorphism: { mode: 'dark', bg: '#1b1238', surface2: '#3b2d6c', ink: '#ffffff', ink2: '#ddd6f3', toneInk: '#ffffff', toward: '#000000', accentToward: '#ffffff', limits: { page: 0.05, npo: 0.064 } },
  webbrutalism: { mode: 'light', bg: '#ffffff', surface2: '#ececea', ink: '#000000', ink2: '#333333', toneInk: '#000000', toward: '#ffffff', accentToward: '#000000', limits: { page: 0.6, npo: 0.5 } },
  neobrutalism: { mode: 'light', bg: '#f6f0e4', surface2: '#ece4d3', ink: '#000000', ink2: '#333333', toneInk: '#000000', toward: '#ffffff', accentToward: '#000000', limits: { page: 0.6, npo: 0.5 } },
  y2k: { mode: 'dark', bg: '#080e30', surface2: '#1b2a66', ink: '#f4f9ff', ink2: '#cfe0fb', toneInk: '#ffffff', toward: '#000000', accentToward: '#ffffff', limits: { page: 0.05, npo: 0.064 } },
  frutigeraero: { mode: 'light', bg: '#e9f7fe', surface2: '#d3ecfa', ink: '#08243a', ink2: '#2b4f69', toneInk: '#08243a', toward: '#ffffff', accentToward: '#000000', limits: { page: 0.6, npo: 0.5 } },
  flatdesign: { mode: 'light', bg: '#eef1f4', surface2: '#dde3e9', ink: '#1f2430', ink2: '#434b5a', toneInk: '#1f2430', toward: '#ffffff', accentToward: '#000000', limits: { page: 0.6, npo: 0.5 } },
  claymorphism: { mode: 'light', bg: '#f3edfd', surface2: '#e6dbf8', ink: '#2b1c4a', ink2: '#51417a', toneInk: '#2b1c4a', toward: '#ffffff', accentToward: '#000000', limits: { page: 0.6, npo: 0.5 } },
  vernacularweb: { mode: 'dark', bg: '#05051c', surface2: '#1d1d55', ink: '#ffffff', ink2: '#d4d4ff', toneInk: '#ffffff', toward: '#000000', accentToward: '#ffffff', limits: { page: 0.05, npo: 0.064 } },
  aqua: { mode: 'light', bg: '#eff2f7', surface2: '#e1e7f0', ink: '#10151c', ink2: '#414b58', toneInk: '#10151c', toward: '#ffffff', accentToward: '#000000', limits: { page: 0.6, npo: 0.5 } },
  windowsaero: { mode: 'dark', bg: '#08182a', surface2: '#1e3b56', ink: '#ffffff', ink2: '#cfe0ee', toneInk: '#ffffff', toward: '#000000', accentToward: '#ffffff', limits: { page: 0.05, npo: 0.064 } },
  youtube: { mode: 'dark', bg: '#0f0f0f', surface2: '#2e2e2e', ink: '#f5f5f5', ink2: '#c4c4c4', toneInk: '#ffffff', toward: '#000000', accentToward: '#ffffff', limits: { page: 0.05, npo: 0.064 } },
  atlas: { mode: 'dark', bg: '#090c10', surface2: '#1b2129', ink: '#f2f4f7', ink2: '#b9c4d1', toneInk: '#ffffff', toward: '#000000', accentToward: '#ffffff', limits: { page: 0.05, npo: 0.064 } },
  noir: { mode: 'dark', bg: '#0b0b0d', surface2: '#1e1e23', ink: '#f6f5f2', ink2: '#c3c1ba', toneInk: '#ffffff', toward: '#000000', accentToward: '#ffffff', limits: { page: 0.05, npo: 0.064 } },
  victoria: { mode: 'light', bg: '#f0dfbc', surface2: '#e4cfa4', ink: '#2a160a', ink2: '#553517', toneInk: '#1c1209', toward: '#fff3da', accentToward: '#1c1006', limits: { page: 0.6, npo: 0.5 } },
}

for (const [k, , , , mode, bg, surface2, ink, ink2] of GALLERY) THEMES[k] = mode === 'dark'
  ? { mode, bg, surface2, ink, ink2, toneInk: '#ffffff', toward: '#000000', accentToward: '#ffffff', limits: { page: 0.05, npo: 0.064 } }
  : { mode, bg, surface2, ink, ink2, toneInk: ink, toward: '#ffffff', accentToward: '#000000', limits: { page: 0.6, npo: 0.5 } }

// ── colour maths ──
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
export const hexToRgb = (h: Hex): number[] => { const s = (h || '#777777').replace('#', ''); return [0, 2, 4].map(i => parseInt(s.slice(i, i + 2), 16)) }
export const rgbToHex = (c: number[]): Hex => '#' + c.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('')
const lin = (c: number) => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4) }
const gam = (c: number) => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055)
export const luminance = (h: Hex) => { const [r, g, b] = hexToRgb(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b }
export const contrast = (a: Hex, b: Hex) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }
export const mix = (a: Hex, b: Hex, t: number): Hex => { const x = hexToRgb(a), y = hexToRgb(b); return rgbToHex(x.map((v, i) => v + (y[i] - v) * t)) }
export const rgba = (h: Hex, a: number) => { const [r, g, b] = hexToRgb(h); return `rgba(${r},${g},${b},${a})` }

function toHsl(hex: Hex): [number, number, number] {
  const [r, g, b] = hexToRgb(hex).map(v => v / 255)
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn
  if (!d) return [0, 0, l]
  let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
  h *= 60; if (h < 0) h += 360
  return [h, d / (1 - Math.abs(2 * l - 1)), l]
}
function fromHsl(h: number, s: number, l: number): Hex {
  s = clamp(s); l = clamp(l); h = ((h % 360) + 360) % 360
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = l - c / 2
  const [R, G, B] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]
  return rgbToHex([R, G, B].map(v => (v + m) * 255))
}
const shift = (hex: Hex, dh: number, ds = 0, dl = 0) => { const [h, s, l] = toHsl(hex); return fromHsl(h + dh, s + ds, l + dl) }
// Covers average to muddy greys; lift saturation so the surface still feels like the cover.
const vivid = (hex: Hex) => { const [h, s, l] = toHsl(hex); return s < 0.04 ? hex : fromHsl(h, Math.min(0.62, s * 1.7), l) }

// ── hash fallback (no cover): the same 8 hues as the designed no-cover tile ──
export const HUE_TINT: Hex[] = ['#c9876a', '#7da46d', '#6f8fc4', '#a57bb3', '#c7ac4f', '#5aa79b', '#c4767f', '#9a9484']
export function hashString(str: string) { let h = 2166136261; for (const c of str) { h ^= c.codePointAt(0)!; h = Math.imul(h, 16777619) } return h >>> 0 }
const hueOf = (seed: string) => hashString(seed || 'x') % HUE_TINT.length

// YouTube-style ids ("dQw4w9WgXcQ") and punctuation-only titles are junk, not a name.
export const looksLikeId = (s: string) => (/^[A-Za-z0-9_-]{10,12}$/.test(s) && /[0-9_-]|[a-z][A-Z]/.test(s.slice(1))) || /^[!?.\s]+$/.test(s)
export const scriptOf = (s: string): 'zh' | 'ja' | 'other' => /[\u3040-\u30ff]/.test(s) ? 'ja' : /[\u4e00-\u9fff]/.test(s) ? 'zh' : 'other'

/** Designed no-cover tile: three colours from the seed's hue + a glyph from the label (♪ when the label is junk). */
export function fallbackArt(seed: string, label?: string | null) {
  const base = HUE_TINT[hueOf(seed || label || '')]
  const clean = (label || '').trim()
  const junk = !clean || /^unknown( (album|artist))?$/i.test(clean) || looksLikeId(clean)
  const ch = junk ? '♪' : [...clean.replace(/^[^\p{L}\p{N}]+/u, '')][0] || '♪'
  const glyph = /[a-zà-ỹ]/i.test(ch) ? ch.toUpperCase() : ch
  return {
    glyph, lang: scriptOf(glyph),
    a: shift(base, 18, 0.1, 0.08),    // top-left light
    b: shift(base, 0, 0.05, -0.2),    // base field (white glyph sits here)
    c: shift(base, -30, 0.1, -0.3),   // bottom-right shade
  }
}

// ── palette from a grid ──
export function paletteOfCells(cells: Hex[] | null, seed: string) {
  let tint: Hex
  if (cells && cells.length) {
    // chroma-weighted average: a red title on a grey photo still tints the surface red
    let w = 0; const acc = [0, 0, 0]
    for (const h of cells) { const s = toHsl(h)[1], k = 0.25 + s; hexToRgb(h).forEach((v, i) => { acc[i] += v * k }); w += k }
    tint = rgbToHex(acc.map(v => v / w))
  } else tint = HUE_TINT[hueOf(seed)]
  const v = vivid(tint)
  return { v, p2: shift(v, 28, 0.06, -0.02), p3: shift(v, -26, 0.08, -0.1) }
}

/** A calm three-stop field from the fallback hue, used when there is no cover. */
export function fallbackCells(seed: string): Hex[] {
  const p = paletteOfCells(null, seed)
  return Array.from({ length: 36 }, (_, i) => { const x = i % 6, y = (i / 6) | 0; return x + y < 4 ? p.v : x > y + 1 ? p.p2 : p.p3 })
}

/** Clamp one cell's luminance (linear light): below a ceiling in dark, above a floor in light/warm. */
export function governed(hex: Hex, theme: ThemeName, where: 'page' | 'npo'): Hex {
  const th = THEMES[theme], lim = th.limits[where]
  const [h, s0, l] = toHsl(hex)
  const c = hexToRgb(fromHsl(h, Math.min(0.78, s0 * 1.4 + 0.04), l)).map(lin)
  const L = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
  let out: number[]
  if (th.mode === 'dark') { const k = L > lim ? lim / L : 1; out = c.map(v => v * k) }
  else {
    // pull toward the theme's paper (white, or warm white) until the floor is reached
    const W = hexToRgb(th.toward).map(lin), LW = 0.2126 * W[0] + 0.7152 * W[1] + 0.0722 * W[2]
    const t = L < lim ? (lim - L) / (LW - L) : 0
    out = c.map((v, i) => v + (W[i] - v) * t)
  }
  return rgbToHex(out.map(v => Math.floor(gam(v) + (th.mode === 'dark' ? 0 : 0.999))))
}

// Solid surface for text: mixed toward black (dark) / paper (light, warm) until ink reaches `min`.
function surfaceFor(tint: Hex, theme: ThemeName, min: number) {
  const th = THEMES[theme]
  let bg = tint, t = 0
  while (contrast(bg, th.toneInk) < min && t < 1) { t += 0.04; bg = mix(tint, th.toward, Math.min(1, t)) }
  return bg
}

/** Accent for a cover hue: pushed until it clears ≥ 9.5:1 on bg (dark) / ≥ 6.2:1 (light, warm). */
export function accentFor(v: Hex, theme: ThemeName) {
  const th = THEMES[theme], base = shift(v, 0, 0.14, 0)
  const ok = (a: Hex) => th.mode === 'dark'
    ? contrast(a, th.bg) >= 9.5 && contrast(a, th.surface2) >= 7
    : contrast(a, th.bg) >= 6.2 && contrast(a, th.surface2) >= 5.4
  let a = base, k = 0
  while (!ok(a) && k < 25) { k++; a = mix(base, th.accentToward, k * 0.04) }
  const onAccent = contrast(a, '#0b0b0d') >= contrast(a, '#ffffff') ? '#0b0b0d' : '#ffffff'
  return { accent: a, onAccent }
}

/** Darkest (dark theme) / lightest-floor (light) a governed Now Playing cell can be: a grey at the limit. */
function worstCell(theme: ThemeName, where: 'page' | 'npo'): Hex {
  const th = THEMES[theme], lim = th.limits[where]
  const g = gam(lim)
  return rgbToHex([0, 1, 2].map(() => th.mode === 'dark' ? Math.ceil(g) : Math.floor(g)))
}

/** The whole tone for one cover (cells) in one theme. Pure; cache the result per (id, theme). */
export function toneFor(cells: Hex[] | null, seed: string, theme: ThemeName): CoverTone {
  const th = THEMES[theme], fromCover = !!(cells && cells.length === 36)
  const grid = fromCover ? cells! : fallbackCells(seed)
  const p = paletteOfCells(fromCover ? grid : null, seed)
  const fg = th.toneInk
  const bg = surfaceFor(p.v, theme, 7.2)
  let g1 = surfaceFor(p.p2, theme, 7.2), g2 = surfaceFor(p.p3, theme, 7.2)
  // gradients blend bg→g1/g2 in sRGB: the midpoint must hold too
  for (let k = 0; k < 20 && contrast(fg, mix(bg, g1, 0.5)) < 7.2; k++) g1 = mix(g1, th.toward, 0.06)
  for (let k = 0; k < 20 && contrast(fg, mix(bg, g2, 0.5)) < 7.2; k++) g2 = mix(g2, th.toward, 0.06)
  // muted text: as soft as possible while ≥ 4.6:1 on bg, then pulled toward fg until it holds on every
  // stop, every midpoint and the worst governed Now Playing cell (text there sits on the ambient)
  let mu = mix(fg, bg, 0.05)
  for (let k = 0.05; k < 0.6 && contrast(mix(fg, bg, k + 0.05), bg) >= 4.6; k += 0.05) mu = mix(fg, bg, k + 0.05)
  const under = [bg, g1, g2, mix(bg, g1, 0.5), mix(bg, g2, 0.5), worstCell(theme, 'npo')]
  for (let k = 0; k < 30 && under.some(u => contrast(mu, u) < 4.8); k++) mu = mix(mu, fg, 0.12)
  const page = grid.map(h => governed(h, theme, 'page')), npo = grid.map(h => governed(h, theme, 'npo'))
  // coloured shadow: in dark a light cover's shadow would glow under nearby text, so it is governed too
  const sh = th.mode === 'dark' ? rgba(governed(p.v, theme, 'npo'), 0.95) : rgba(shift(p.v, 0, 0.05, -0.22), 0.42)
  const { accent, onAccent } = accentFor(p.v, theme)
  return { bg, fg, mu, g1, g2, sh, accent, onAccent, page, npo, fromCover }
}

/** Average a w×h RGBA buffer into a 6×6 grid (block mean, not the browser's bilinear downscale). */
export function gridFromPixels(data: ArrayLike<number>, w: number, h: number): Hex[] {
  const out: Hex[] = []
  for (let gy = 0; gy < 6; gy++) for (let gx = 0; gx < 6; gx++) {
    const x0 = Math.floor(gx * w / 6), x1 = Math.max(x0 + 1, Math.floor((gx + 1) * w / 6))
    const y0 = Math.floor(gy * h / 6), y1 = Math.max(y0 + 1, Math.floor((gy + 1) * h / 6))
    const acc = [0, 0, 0]; let n = 0
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const i = (y * w + x) * 4, a = data[i + 3] / 255
      // transparent pixels count as the theme-neutral mid grey, so a PNG with alpha does not go black
      for (let c = 0; c < 3; c++) acc[c] += data[i + c] * a + 128 * (1 - a)
      n++
    }
    out.push(rgbToHex(acc.map(v => v / n)))
  }
  return out
}

/** CSS custom properties for a tone (spread into style={...}). Names are defined in tokens.css. */
export function coverToneStyle(t: CoverTone): Record<string, string> {
  return { '--cc-bg': t.bg, '--cc-fg': t.fg, '--cc-mu': t.mu, '--cc-g1': t.g1, '--cc-g2': t.g2, '--cc-sh': t.sh }
}
