import { Fragment, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import { looksLikeId, scriptOf } from '../ui/coverColor'
import type { Track } from '../types'
import './music.css'

// Text helpers for music names. The real library has leading spaces, YouTube ids as titles,
// "Unknown Artist", and Chinese/Japanese/Vietnamese mixed: every music screen shows them the same way.

/** Accent- and case-insensitive form ("Cây Vĩ Cầm" → "cay vi cam"), so typing without diacritics finds it. */
export const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase()

/** lang attribute for CJK names (picks the CJK font, FE-I03); undefined for Latin/Vietnamese. */
export const langOf = (s?: string | null) => { const k = scriptOf(s || ''); return k === 'other' ? undefined : k }

export const isJunkTitle = (s?: string | null) => looksLikeId((s || '').trim())

/** m:ss */
export const mmss = (s?: number) => { const v = s && s > 0 ? s : 0; return `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, '0')}` }

/** Display names that never show "Unknown Artist" or an empty string. */
export function useNames() {
  const { t } = useTranslation()
  const artist = useCallback((n?: string | null) => { const v = (n || '').trim(); return !v || /^unknown artist$/i.test(v) ? t('music.unknown_artist') : v }, [t])
  const album = useCallback((n?: string | null) => { const v = (n || '').trim(); return !v || /^unknown album$/i.test(v) ? t('music.unknown_album') : v }, [t])
  /** Title as plain text (aria-labels, menus): junk ids become "Bài chưa có tên (id)". */
  const title = useCallback((n?: string | null) => { const v = (n || '').trim(); return isJunkTitle(v) ? `${t('music.untitled')} (${v})` : v || t('music.untitled') }, [t])
  /** "Phát …, …" label of a row's play button. */
  const playLabel = useCallback((x: Track) => t('music.play_track', { title: title(x.title), artist: artist(x.artist_name) }), [t, title, artist])
  return { artist, album, title, playLabel }
}

/** `text` with the first match of `q` (folded) wrapped in <mark>. */
export function Hl({ text, q }: { text: string; q?: string }) {
  const fq = q ? fold(q.trim()) : ''
  if (!fq) return <>{text}</>
  const chars = [...text]
  let folded = ''
  const map: number[] = []
  chars.forEach((c, i) => { for (const x of fold(c)) { folded += x; map.push(i) } })
  const at = folded.indexOf(fq)
  if (at < 0) return <>{text}</>
  const s = map[at], e = map[at + fq.length - 1] + 1
  return <Fragment>{chars.slice(0, s).join('')}<mark className="mu-mark">{chars.slice(s, e).join('')}</mark>{chars.slice(e).join('')}</Fragment>
}

/** A track title for rows: junk ids read "Bài chưa có tên" + the raw id in a small mono tag. */
export function TrackTitle({ title, q }: { title: string; q?: string }) {
  const { t } = useTranslation()
  const v = (title || '').trim()
  if (isJunkTitle(v)) return <>{t('music.untitled')}<span className="mu-raw">{v}</span></>
  return <span lang={langOf(v)}><Hl text={v} q={q} /></span>
}

/** Total play time: "1 giờ 6 phút" / "45 phút". */
export function useTotal() {
  const { t } = useTranslation()
  return useCallback((s: number) => {
    const h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60)
    return h ? t('music.total_hm', { h, m }) : t('music.total_m', { m })
  }, [t])
}

/** Shuffled copy (Fisher–Yates). */
export const shuffled = <T,>(l: T[]) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }
