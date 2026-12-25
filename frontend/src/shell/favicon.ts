/* The icon in the tab wears the look too (FE-A35): the same hearth, drawn in the colours, the corners and the finish of the look that is worn.
 * Made from its own tokens, so a new look has an icon by itself. The icon on a home screen is taken when the app is installed and stays as it was. */
type Rgb = [number, number, number]
const rgb = (hex: string): Rgb => { const h = hex.length === 4 ? hex.replace(/\w/g, '$&$&') : hex; return [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) as Rgb }
/** a with that share of b in it. */
const mix = (a: string, b: string, share: number) => { const [p, q] = [rgb(a), rgb(b)]; return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * share).toString(16).padStart(2, '0')).join('') }
const light = (hex: string) => { const [r, g, b] = rgb(hex).map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b }

/** The looks whose own colour is not the one of their links. */
const TILE: Record<string, string> = { youtube: '#e1002d', neobrutalism: '#ffd23f' }
/** The looks that draw a black line around everything. */
const LINED = new Set(['neobrutalism', 'webbrutalism'])

export function iconOf(look: string, token: (name: string) => string): string {
  const bg = token('--c-bg'), accent = token('--c-accent'), ink = token('--c-ink'), day = light(bg) > .3
  // a light look has a tile in its own colour, or it would be a pale spot in the tab; a dark one glows
  const tile = TILE[look] ?? (day ? accent : bg), dark = light(tile) < .3, r = parseFloat(token('--r-l')) || 0
  const top = TILE[look] ? (dark ? '#ffffff' : ink) : day ? mix(token('--c-on-accent'), accent, .04) : accent
  const wall = LINED.has(look) ? accent : mix(top, tile, dark ? .42 : .25), hole = mix(tile, '#000000', dark ? .62 : .8), fire = mix('#ffb03f', accent, day ? 0 : .18)
  const box = LINED.has(look) ? `x="14" y="14" width="484" height="484" rx="${Math.min(r * 8, 190)}" stroke="#000" stroke-width="28"` : `width="512" height="512" rx="${Math.min(r * 8, 200)}"`
  const soft = r >= 10 && !LINED.has(look)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>`
    + `<linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(tile, '#ffffff', soft ? .2 : .06)}"/><stop offset="${soft ? .7 : 1}" stop-color="${tile}"/></linearGradient>`
    + `<radialGradient id="g" cy=".66" r=".56"><stop offset="0" stop-color="${day ? '#ffb03f' : accent}" stop-opacity="${day ? .3 : .42}"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient>`
    + `<radialGradient id="h" cy=".95" r=".8"><stop offset="0" stop-color="#ff8a3d" stop-opacity=".75"/><stop offset="1" stop-color="#ff8a3d" stop-opacity="0"/></radialGradient></defs>`
    + `<rect ${box} fill="${LINED.has(look) ? tile : 'url(#t)'}"/>${LINED.has(look) ? '' : `<rect ${box} fill="url(#g)"/>`}`
    + `<g transform="translate(16 12) scale(20)"><path d="M3.8 5.4h16.4v16.1h-3.2v-7.2a5 5 0 0 0-10 0v7.2H3.8z" fill="${wall}"/>`
    + `<path d="M7 21.5v-7.2a5 5 0 0 1 10 0v7.2z" fill="${hole}"/><path d="M7 21.5v-7.2a5 5 0 0 1 10 0v7.2z" fill="url(#h)"/>`
    + `<rect x="2" y="2.6" width="20" height="3.3" rx="${Math.min(r / 8, 1.6)}" fill="${top}"/>`
    + `<g transform="translate(12 21) scale(.78) translate(-12 -14.6)"><path d="M12 2.6c.6 2.2 2.4 3.4 3.5 5.2 1.4 2.2.9 5.3-1.3 6.6a4.3 4.3 0 0 1-6.3-2.4c-.6-1.9 0-3.6 1.1-4.9.2 1.1.8 1.9 1.6 2.1-.6-2.2.1-4.6 1.4-6.6z" fill="${fire}"/>`
    + `<path d="M12.2 8.6c.4 1.1 1.4 1.8 1.6 3a2 2 0 0 1-3.9.6c-.1-.8.2-1.5.7-2 .1.5.4.8.8.9-.1-.9.2-1.8.8-2.5z" fill="#fff3d2"/></g></g></svg>`
}

/** Puts the icon of the look that is worn into the tab. */
export function wearIcon() {
  const root = document.documentElement, css = getComputedStyle(root)
  if (!/^#/.test(css.getPropertyValue('--c-bg').trim())) return   // no css yet: the icon of index.html stays
  const href = 'data:image/svg+xml,' + encodeURIComponent(iconOf(root.dataset.theme ?? 'tron', n => css.getPropertyValue(n).trim()))
  document.querySelector('link[rel="icon"][type="image/svg+xml"]')?.setAttribute('href', href)
}
