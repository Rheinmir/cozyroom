// App theme: 'tron' is the :root default, the others are :root[data-theme="..."] in styles/tokens.css + worlds.css.
// The saved choice is applied before first paint by the inline script in index.html (keep both lists in sync).
export type Theme = 'tron' | 'gothic' | 'victoria' | 'cyberpunk' | 'dune' | 'neomorphism' | 'wuxia' | 'gta5' | 'mediterranean' | 'european' | 'asian' | 'american' | 'african' | 'microsoft' | 'macos' | 'gnome' | 'liquidglass' | 'goldengate' | 'miami' | 'retro' | 'chill' | 'minimalism' | 'skeuomorphism' | 'glassmorphism' | 'webbrutalism' | 'neobrutalism' | 'y2k' | 'frutigeraero' | 'flatdesign' | 'claymorphism' | 'vernacularweb' | 'aqua' | 'windowsaero' | 'youtube' | 'atlas' | 'noir'
export const THEMES: Theme[] = ['tron', 'gothic', 'victoria', 'cyberpunk', 'dune', 'neomorphism', 'wuxia', 'gta5', 'mediterranean', 'european', 'asian', 'american', 'african', 'microsoft', 'macos', 'gnome', 'liquidglass', 'goldengate', 'miami', 'retro', 'chill', 'minimalism', 'skeuomorphism', 'glassmorphism', 'webbrutalism', 'neobrutalism', 'y2k', 'frutigeraero', 'flatdesign', 'claymorphism', 'vernacularweb', 'aqua', 'windowsaero', 'youtube', 'atlas', 'noir']
/** The name on its card: a proper name, the same in every language. */
export const themeName = (t: Theme) => ({ gta5: 'GTA 5', macos: 'macOS', gnome: 'GNOME', liquidglass: 'Liquid Glass', goldengate: 'Golden Gate', webbrutalism: 'Web Brutalism', y2k: 'Y2K', frutigeraero: 'Frutiger Aero', flatdesign: 'Flat Design', vernacularweb: 'Vernacular Web', windowsaero: 'Windows Aero', youtube: 'YouTube' } as Partial<Record<Theme, string>>)[t] ?? t[0].toUpperCase() + t.slice(1)
const KEY = 'cozyroom-theme'
/** Choices saved before 23/12/2026: dark lives on as Noir, light and warm became Victoria. */
const OLD: Record<string, Theme> = { dark: 'noir', light: 'victoria', warm: 'victoria' }

export function getTheme(): Theme {
  try { const v = localStorage.getItem(KEY) ?? ''; return THEMES.find(t => t === v) ?? OLD[v] ?? 'tron' } catch { return 'tron' }
}

export function setTheme(t: Theme) {
  try { localStorage.setItem(KEY, t) } catch { /* private mode: the theme just will not persist */ }
  if (t === 'tron') document.documentElement.removeAttribute('data-theme')
  else document.documentElement.setAttribute('data-theme', t)
}
