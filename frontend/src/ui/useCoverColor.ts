// Cover-colour engine, browser part: samples /media/covers/:albumId?w=60 into a 6×6 grid (same origin,
// so the canvas is readable), caches the grid in memory + a bounded localStorage map, and gives React
// the tone for the CURRENT theme (re-computed when data-theme changes). Pure maths: coverColor.ts.
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { MEDIA } from '../endpoints'
import { toneFor, gridFromPixels, type CoverTone, type Hex, type ThemeName } from './coverColor'

// ── current theme as a React value (theme.ts writes data-theme on <html>) ──
const readTheme = (): ThemeName => {
  const t = document.documentElement.getAttribute('data-theme')
  return t === 'gothic' || t === 'victoria' || t === 'cyberpunk' || t === 'dune' || t === 'neomorphism' || t === 'wuxia' || t === 'gta5' || t === 'noir' ? t : 'tron'
}
const themeListeners = new Set<() => void>()
let themeObserver: MutationObserver | null = null
function subscribeTheme(fn: () => void) {
  themeListeners.add(fn)
  if (!themeObserver) {
    themeObserver = new MutationObserver(() => themeListeners.forEach(l => l()))
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  }
  return () => { themeListeners.delete(fn); if (!themeListeners.size) { themeObserver?.disconnect(); themeObserver = null } }
}
/** 'tron' | 'gothic' | 'victoria' | 'cyberpunk' | 'dune' | 'neomorphism' | 'wuxia' | 'gta5' | 'noir', re-renders when the theme changes. */
export const useThemeName = (): ThemeName => useSyncExternalStore(subscribeTheme, readTheme, () => 'tron')

// ── grid cache: memory + localStorage (bounded, oldest out first) ──
const LS_KEY = 'cozyroom-cover-grid-v1'
const LS_MAX = 400                       // × ~220 bytes ≈ 90 KB
const NO_COVER = '-'                     // remembered for this session only: a cover may be added later
const mem = new Map<string, string>()    // albumId -> 216 hex chars, or NO_COVER
let lsLoaded = false
function loadLs() {
  if (lsLoaded) return
  lsLoaded = true
  try {
    const o = JSON.parse(localStorage.getItem(LS_KEY) || '{}') as Record<string, string>
    for (const [k, v] of Object.entries(o)) if (typeof v === 'string' && v.length === 216) mem.set(k, v)
  } catch { /* corrupt or blocked storage: start empty */ }
}
function saveLs() {
  try {
    const keep = [...mem].filter(([, v]) => v !== NO_COVER).slice(-LS_MAX)
    localStorage.setItem(LS_KEY, JSON.stringify(Object.fromEntries(keep)))
  } catch { /* quota or private mode: memory cache still works */ }
}
const toCells = (s: string | undefined): Hex[] | null => s && s !== NO_COVER ? s.match(/.{6}/g)!.map(h => '#' + h) : null

const inflight = new Map<string, Promise<Hex[] | null>>()
/** Only same-origin album covers can be read back from a canvas; YouTube thumbnails cannot. */
const sampleable = (albumId: string) => !!albumId && !albumId.startsWith('yt:')

/** The 6×6 grid of an album cover, or null (no cover, YouTube, canvas blocked). Cached. */
export function loadCoverCells(albumId: string): Promise<Hex[] | null> {
  loadLs()
  if (mem.has(albumId)) return Promise.resolve(toCells(mem.get(albumId)))
  if (!sampleable(albumId)) return Promise.resolve(null)
  const running = inflight.get(albumId)
  if (running) return running
  const p = new Promise<Hex[] | null>(resolve => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => {
      try {
        const w = Math.max(6, Math.min(60, img.naturalWidth || 60)), h = Math.max(6, Math.min(60, img.naturalHeight || 60))
        const c = document.createElement('canvas'); c.width = w; c.height = h
        const g = c.getContext('2d', { willReadFrequently: true })!
        g.drawImage(img, 0, 0, w, h)
        const cells = gridFromPixels(g.getImageData(0, 0, w, h).data, w, h)
        mem.delete(albumId); mem.set(albumId, cells.map(x => x.slice(1)).join('')); saveLs()
        resolve(cells)
      } catch { mem.set(albumId, NO_COVER); resolve(null) }   // tainted canvas: fall back, do not retry
    }
    img.onerror = () => { mem.set(albumId, NO_COVER); resolve(null) }
    img.src = `${MEDIA}/covers/${encodeURIComponent(albumId)}?w=60`
  }).finally(() => inflight.delete(albumId))
  inflight.set(albumId, p)
  return p
}

/** Synchronous cache read (no request): the grid if known, else null. */
export function cachedCoverCells(albumId: string | null | undefined): Hex[] | null {
  if (!albumId) return null
  loadLs()
  return toCells(mem.get(albumId))
}

/**
 * Tone of an album cover for the current theme. `albumId` null/undefined = designed fallback.
 * `seed` picks the fallback hue when there is no cover (default: the album id).
 * Spread `coverToneStyle(tone)` into the style of the element whose text sits on the colour.
 */
export function useCoverTone(albumId: string | null | undefined, seed?: string): CoverTone {
  const theme = useThemeName()
  const [cells, setCells] = useState<Hex[] | null>(() => cachedCoverCells(albumId))
  useEffect(() => {
    let live = true
    setCells(cachedCoverCells(albumId))
    if (albumId) loadCoverCells(albumId).then(c => { if (live) setCells(c) })
    return () => { live = false }
  }, [albumId])
  return useMemo(() => toneFor(cells, seed ?? albumId ?? '', theme), [cells, seed, albumId, theme])
}

/**
 * Noir only: the accent of the whole app (--c-accent / --c-on-accent, and so --c-focus) follows the cover that plays.
 * The other themes keep their own light. Call ONCE, in the app shell.
 */
export function useCoverAccent(albumId: string | null | undefined) {
  const tone = useCoverTone(albumId), theme = useThemeName(), on = (theme === 'noir' || theme === 'neomorphism') && !!albumId
  useEffect(() => {
    const s = document.documentElement.style
    if (!on) { s.removeProperty('--c-accent'); s.removeProperty('--c-on-accent'); return }
    s.setProperty('--c-accent', tone.accent); s.setProperty('--c-on-accent', tone.onAccent)
  }, [on, tone.accent, tone.onAccent])
}
