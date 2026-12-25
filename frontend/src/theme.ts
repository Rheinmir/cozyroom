// App theme: 'tron' is the :root default, the others are :root[data-theme="..."] in styles/tokens.css + worlds.css.
// The saved choice is applied before first paint by the inline script in index.html (keep both lists in sync).
// 'g-…' are the looks of the gallery: one css file each in public/looks, made by scripts/gallery/build.mjs.
import { GALLERY, type GalleryKey } from './gallery.gen'
export type Classic = 'tron' | 'gothic' | 'victoria' | 'cyberpunk' | 'dune' | 'neomorphism' | 'wuxia' | 'gta5' | 'mediterranean' | 'european' | 'asian' | 'american' | 'african' | 'baroque' | 'indochine' | 'gouache' | 'microsoft' | 'macos' | 'gnome' | 'liquidglass' | 'goldengate' | 'miami' | 'retro' | 'chill' | 'minimalism' | 'skeuomorphism' | 'glassmorphism' | 'webbrutalism' | 'neobrutalism' | 'y2k' | 'frutigeraero' | 'flatdesign' | 'modernism' | 'claymorphism' | 'vernacularweb' | 'aqua' | 'windowsaero' | 'youtube' | 'atlas' | 'noir'
export type Theme = Classic | GalleryKey
/** The looks whose css is part of the app. The ones of the gallery (scripts/gallery) are asked for when they are chosen. */
export const THEMES: Theme[] = ['tron', 'gothic', 'victoria', 'cyberpunk', 'dune', 'neomorphism', 'wuxia', 'gta5', 'mediterranean', 'european', 'asian', 'american', 'african', 'baroque', 'indochine', 'gouache', 'microsoft', 'macos', 'gnome', 'liquidglass', 'goldengate', 'miami', 'retro', 'chill', 'minimalism', 'skeuomorphism', 'glassmorphism', 'webbrutalism', 'neobrutalism', 'y2k', 'frutigeraero', 'flatdesign', 'modernism', 'claymorphism', 'vernacularweb', 'aqua', 'windowsaero', 'youtube', 'atlas', 'noir']
export const ALL_THEMES: Theme[] = [...THEMES, ...GALLERY.map(g => g[0])]
const NAMES = new Map<string, string>(GALLERY.map(g => [g[0], g[1]]))
/** The name on its card: a proper name, the same in every language. */
export const themeName = (t: Theme) => NAMES.get(t) ?? ({ gta5: 'GTA 5', macos: 'macOS', gnome: 'GNOME', liquidglass: 'Liquid Glass', goldengate: 'Golden Gate', webbrutalism: 'Web Brutalism', y2k: 'Y2K', frutigeraero: 'Frutiger Aero', flatdesign: 'Flat Design', vernacularweb: 'Vernacular Web', windowsaero: 'Windows Aero', youtube: 'YouTube' } as Partial<Record<Theme, string>>)[t] ?? t[0].toUpperCase() + t.slice(1)
const KEY = 'cozyroom-theme'
/** Choices saved before 23/12/2026: dark lives on as Noir, light and warm became Victoria. */
const OLD: Record<string, Theme> = { dark: 'noir', light: 'victoria', warm: 'victoria' }

export function getTheme(): Theme {
  try { const v = localStorage.getItem(KEY) ?? ''; return ALL_THEMES.find(t => t === v) ?? OLD[v] ?? 'tron' } catch { return 'tron' }
}

const isGallery = (t: Theme) => t.startsWith('g-')
let wanted: Theme | null = null
function apply(t: Theme, save: boolean) {
  if (save) try { localStorage.setItem(KEY, t) } catch { /* private mode: the theme just will not persist */ }
  if (t === 'tron') document.documentElement.removeAttribute('data-theme')
  else document.documentElement.setAttribute('data-theme', t)
  document.querySelectorAll('link[data-look]').forEach(l => { if (l.getAttribute('data-look') !== t) l.remove() })
}

/** A look chosen by hand. It ends the look of the day. */
export function setTheme(t: Theme): Promise<boolean> { keep(DAY, 'off'); return put(t, true) }

const houses = new Map<Theme, HTMLImageElement>()
/** The house on Trang chủ in a look (scripts/room-art/rooms.sh), as the very picture that was fetched: put into the page it is there at once, whatever the browser keeps. */
export function houseOf(t: Theme): HTMLImageElement {
  let i = houses.get(t)
  if (!i) {
    i = new Image(1280, 1280); i.alt = ''; i.fetchPriority = 'high'; i.src = `/looks/room/${t}.webp`
    i.onerror = () => houses.delete(t)   // asked for again next time
    houses.set(t, i); if (houses.size > 8) houses.delete(houses.keys().next().value!)
  }
  return i
}
export const wornLook = () => (document.documentElement.dataset.theme ?? 'tron') as Theme

// The pictures the css of a look names, for this screen.
function pictures(t: Theme, rules: CSSRuleList, base: string, found: Set<string>) {
  for (const r of rules) {
    if (r instanceof CSSMediaRule) { if (matchMedia(r.media.mediaText).matches) pictures(t, r.cssRules, base, found) }
    else if (r instanceof CSSStyleRule && r.selectorText.includes(`[data-theme="${t}"]`)) for (const [, u] of r.cssText.matchAll(/url\("?([^")]+)/g)) if (!/^(data:|#)/.test(u)) found.add(new URL(u, base).href)
  }
}
// Held by an element that wears them as backgrounds, so they are at hand when the css of the look asks for them.
const shelf = new Map<Theme, HTMLElement>()
function hold(t: Theme, urls: string[]) {
  shelf.get(t)?.remove(); shelf.delete(t)
  if (!urls.length) return
  const e = document.createElement('i')
  e.setAttribute('aria-hidden', 'true'); e.style.cssText = 'position:fixed;width:0;height:0;pointer-events:none'; e.style.backgroundImage = urls.map(u => `url("${u}")`).join()
  document.body.append(e); shelf.set(t, e)
  if (shelf.size > 8) { const [old, was] = shelf.entries().next().value!; was.remove(); shelf.delete(old) }
}
const bring = (url: string) => { const i = new Image(); i.src = url; return i.decode().catch(() => {}) }
/** Fetches everything a look shows: its scene and frames, and its house where the house is on the screen. A picture that cannot be had does not hold the look back. */
export function ready(t: Theme): Promise<unknown> {
  const all = new Set<string>(), house = document.querySelector('.room-pic') ? houseOf(t).decode().catch(() => {}) : null
  for (const s of document.styleSheets) try { pictures(t, s.cssRules, s.href ?? location.href, all) } catch { /* a sheet of another site */ }
  hold(t, [...all])
  return Promise.all([house, ...[...all].map(bring)])
}

function sheet(t: Theme): Promise<boolean> {
  if (!isGallery(t) || document.querySelector(`link[data-look="${t}"]`)) return Promise.resolve(true)
  return new Promise(done => {
    const l = document.createElement('link')
    l.rel = 'stylesheet'; l.href = `/looks/${t}.css`
    l.onload = () => { if (wanted === t) l.setAttribute('data-look', t); else l.remove(); done(true) }
    l.onerror = () => { l.remove(); done(false) }
    document.head.append(l)
  })
}

/** The only way to put a look on (FE-A31): first all of it is fetched, then the whole screen changes in one frame. Four seconds at most, so a slow line cannot refuse a look.
 *  Resolves to false when the css of a gallery look could not be fetched: the look in use then stays. */
async function put(t: Theme, save: boolean): Promise<boolean> {
  wanted = t
  if (!await sheet(t)) return false
  await Promise.race([ready(t), new Promise(r => setTimeout(r, 4000))])
  if (wanted === t) apply(t, save)   // a second choice made while this one was on its way wins
  return true
}

/** A form wears its own look while it is on the screen. The look the person chose for the app is not touched: takeBack() puts it on again. */
export const wearLook = (look: string) => { const t = ALL_THEMES.find(x => x === look); dressed = !!t; return t ? put(t, false) : Promise.resolve(false) }
export const takeBack = () => { dressed = false; put(getTheme(), false) }
let dressed = false

/** The look of the day comes with the newspaper (scripts/day-look.py). Who never chose a look gets it by itself; a choice made by hand stays until its owner asks for the look of the day (FE-A27). */
const DAY = 'cozyroom-look-day', OWN = 'cozyroom-look-own', SOUND = 'cozyroom-sound-day'
const kept = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const keep = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* private mode */ } }
export const followsDay = () => { const v = kept(DAY); return v ? v === 'on' : !kept(KEY) }
/** Today's look. A form on the screen keeps its own; the look of the day is there once the form is closed. */
export const wearDay = (t: Theme) => { keep(DAY, 'on'); if (!dressed) return put(t, true); keep(KEY, t); return Promise.resolve(true) }
export const startDay = (t: Theme) => { keep(OWN, getTheme()); keep(SOUND, 'on'); return wearDay(t) }
/** The background sound of the day comes with its look, until a sound (or silence) is chosen by hand. */
export const hearsDay = () => followsDay() && kept(SOUND) !== 'off'
export const stopDaySound = () => keep(SOUND, 'off')
/** Back to the look the person had before. */
export const stopDay = () => { const own = kept(OWN); return setTheme(ALL_THEMES.find(t => t === own) ?? 'tron') }
