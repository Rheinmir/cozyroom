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

/** Resolves to false when the css of a gallery look could not be fetched: the look in use then stays. */
function put(t: Theme, save: boolean): Promise<boolean> {
  wanted = t
  if (!isGallery(t) || document.querySelector(`link[data-look="${t}"]`)) { apply(t, save); return Promise.resolve(true) }
  return new Promise(done => {
    const l = document.createElement('link')
    l.rel = 'stylesheet'; l.href = `/looks/${t}.css`
    // a second choice made while this one was on its way wins
    l.onload = () => { if (wanted === t) { l.setAttribute('data-look', t); apply(t, save) } else l.remove(); done(true) }
    l.onerror = () => { l.remove(); done(false) }
    document.head.append(l)
  })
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
