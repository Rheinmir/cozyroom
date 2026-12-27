import raw from './book.json' with { type: 'json' }

/* The whole dictionary: 159 colours, 348 combinations of two, three or four, by their number in the book.
 * The book is printed ink; what a screen shows is the nearest it can do. */
export const FAMILIES = ['red', 'pink', 'orange', 'yellow', 'brown', 'green', 'blue', 'purple', 'gray'] as const
export type Family = typeof FAMILIES[number]
export type Color = { n: number; name: string; hex: string; rgb: number[]; cmyk: number[]; lab: number[]; family: Family; sets: number[] }
export type Set3 = { n: number; colors: Color[] }

export const rgbOf = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
const lin = (v: number) => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4
export const labOf = (hex: string) => { const [r, g, b] = rgbOf(hex); return labRgb(r, g, b) }
export function labRgb(R: number, G: number, B: number) {
  const r = lin(R), g = lin(G), b = lin(B), f = (t: number) => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116
  const x = f((.4124 * r + .3576 * g + .1805 * b) / .9505), y = f(.2126 * r + .7152 * g + .0722 * b), z = f((.0193 * r + .1192 * g + .9505 * b) / 1.089)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}
/** The word a person would use for it. */
function familyOf([L, a, b]: number[]): Family {
  const c = Math.hypot(a, b), h = (Math.atan2(b, a) * 180 / Math.PI + 360) % 360
  if (c < 9) return 'gray'
  if (h >= 12 && h < 98 && L < 62 && c < 62 && !(h < 40 && c > 40)) return 'brown'
  if (h >= 283 && h < 332 || h >= 332 && L <= 63) return 'purple'
  if (h >= 332 || h < 42) return L > 63 ? 'pink' : 'red'
  if (h < 72) return c < 24 ? 'brown' : 'orange'
  if (h < 104) return 'yellow'
  return h < 190 ? 'green' : h < 283 ? 'blue' : 'purple'
}
const sets = raw.sets as number[][], home = new Map<number, number[]>()
sets.forEach((s, i) => s.forEach(c => home.set(c, [...home.get(c) ?? [], i + 1])))
export const COLORS: Color[] = (raw.colors as [string, string, number, number, number, number][]).map(([name, hex, ...cmyk], i) => { const lab = labOf(hex); return { n: i + 1, name, hex, rgb: rgbOf(hex), cmyk, lab, family: familyOf(lab), sets: home.get(i) ?? [] } })
export const SETS: Set3[] = sets.map((s, i) => ({ n: i + 1, colors: s.map(c => COLORS[c]) }))

/** #abc, abc123, #abc123: the colour somebody has in hand. */
export function hexIn(q: string) { const m = q.trim().match(/^#?([0-9a-f]{6}|[0-9a-f]{3})$/i)?.[1].toLowerCase(); if (!m || /^\d{1,3}$/.test(q.trim())) return null; return '#' + (m.length === 3 ? [...m].map(c => c + c).join('') : m) }
export const nearest = (hex: string, n = 12) => { const l = labOf(hex), far = (c: Color) => Math.hypot(...c.lab.map((v, i) => v - l[i])); return [...COLORS].sort((a, b) => far(a) - far(b)).slice(0, n) }

/** The colours as one looks for them: family by family, the light ones first. */
const SHELF = [...COLORS].sort((a, b) => FAMILIES.indexOf(a.family) - FAMILIES.indexOf(b.family) || b.lab[0] - a.lab[0])
const plain = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
export type Ask = { q: string; size: number; families: Family[] }
/** A combination answers when it has every family asked for: "blue and brown" is a question about clothes. */
export function setsFor({ q, size, families }: Ask) {
  const own = hexIn(q), near = own && new Set(nearest(own, 3)), w = plain(q.trim())
  return SETS.filter(s => (!size || s.colors.length === size) && families.every(f => s.colors.some(c => c.family === f)) && (near ? s.colors.some(c => near.has(c)) : !w || (/^\d+$/.test(w) ? String(s.n) === w : s.colors.some(c => plain(c.name).includes(w)))))
}
export function colorsFor({ q, families }: Ask) {
  const own = hexIn(q); if (own) return nearest(own)
  const w = plain(q.trim()); return SHELF.filter(c => (!families.length || families.includes(c.family)) && (!w || plain(c.name).includes(w)))
}

export type Format = 'hex' | 'rgb' | 'cmyk'
export const code = (c: Color, f: Format) => f === 'hex' ? c.hex : f === 'rgb' ? `rgb(${c.rgb.join(', ')})` : `C${c.cmyk[0]} M${c.cmyk[1]} Y${c.cmyk[2]} K${c.cmyk[3]}`
export const slug = (s: string) => plain(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
export const asCss = (s: Set3) => `/* Sanzo Wada ${s.n} */\n:root {\n${s.colors.map(c => `  --${slug(c.name)}: ${c.hex};`).join('\n')}\n}\n`
export const asJson = (s: Set3) => JSON.stringify({ wada: s.n, colors: s.colors.map(c => ({ name: c.name, hex: c.hex, rgb: c.rgb, cmyk: c.cmyk })) }, null, 2)
