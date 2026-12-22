import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { fetchLyrics, fetchLyricsTranslation, detectLyricsLanguage, bustLyricsCache, saveLyrics, type LyricsData, type LyricsMulti, type LyricsTranslation } from '../api'
import { checkOwner, getOwnerPw, setOwnerPw, clearOwnerPw } from '../ownerAuth'
import type { Track } from '../types'
import { buildPairs, isBilingual, type Pair } from './lyricsPairs'

// Lyrics for Now Playing: ONE request per track (FE-D01 — the old overlay asked twice, once for the
// lyrics view and once for the vinyl's current line). Every panel reads this one react-query entry.
// The sessionStorage copy ('lyr:<id>', same format as before) makes a reopen in the same tab free.

const SS = 'lyr:'
type CacheEntry = { results: LyricsData[]; sources: LyricsMulti['sources']; beCached: boolean }
export const lyricsCache = {
  get(id: string): LyricsMulti | undefined {
    try {
      const raw = sessionStorage.getItem(SS + id)
      if (!raw) return undefined
      const e = JSON.parse(raw) as CacheEntry
      if (!Array.isArray(e.results)) throw new Error('bad entry')
      return { results: e.results, sources: e.sources ?? [], cached: e.beCached }
    } catch { sessionStorage.removeItem(SS + id); return undefined }
  },
  set(id: string, d: LyricsMulti) {
    try {
      // bounded: drop the oldest entry at 200 tracks
      const keys = Object.keys(sessionStorage).filter(k => k.startsWith(SS))
      if (keys.length >= 200) sessionStorage.removeItem(keys[0])
      sessionStorage.setItem(SS + id, JSON.stringify({ results: d.results, sources: d.sources ?? [], beCached: d.cached }))
    } catch { /* quota / private mode: the query cache still works */ }
  },
  delete: (id: string) => sessionStorage.removeItem(SS + id),
}

/** The source shown by default: the first with synced lines, else the first that is not the file's own tag. */
export const pickBest = (list: LyricsData[]) => {
  let best = list.findIndex(r => (r.synced?.length ?? 0) > 0)
  if (best < 0) best = list.findIndex(r => r.source !== 'embedded')
  return best < 0 ? 0 : best
}

export function useLyricsQuery(trackId: string) {
  return useQuery({
    queryKey: ['lyrics', trackId],
    queryFn: async ({ signal }) => { const d = await fetchLyrics(trackId, signal); lyricsCache.set(trackId, d); return d },
    initialData: () => lyricsCache.get(trackId),
    staleTime: Infinity, gcTime: 15 * 60_000, retry: 1, refetchOnWindowFocus: false,
  })
}

const MANUAL_KEY = 'lyrics-manual-translate'   // the "Bản dịch" switch: sticky across tracks
const AUTO_KEY = 'lyrics-auto-translate'       // translate every non-Vietnamese song by itself (default on)
const lsFlag = (k: string, dflt: boolean) => { const v = localStorage.getItem(k); return v === null ? dflt : v === '1' }

export type TrState = 'off' | 'loading' | 'on' | 'failed'
export type NpLyrics = ReturnType<typeof useNpLyrics>

/** Everything the Lời / Bìa panels and the ⋯ menu need about the lyrics of the playing track. */
export function useNpLyrics(track: Track) {
  const id = track.id
  const q = useLyricsQuery(id)
  const results = useMemo(() => q.data?.results ?? [], [q.data])
  const [picked, setPicked] = useState<{ id: string; idx: number } | null>(null)
  const selected = picked?.id === id && picked.idx < results.length ? picked.idx : pickBest(results)
  const data: LyricsData | null = results[selected] ?? null
  const synced = useMemo(() => data?.synced ?? [], [data])
  const bilingual = useMemo(() => isBilingual(synced), [synced])

  // ── translation (FE-D06: matched by line text in buildPairs) ──
  const [manualOn, setManualOn] = useState(() => lsFlag(MANUAL_KEY, false))
  const [autoOn, setAutoOn] = useState(() => lsFlag(AUTO_KEY, true))
  useEffect(() => { localStorage.setItem(MANUAL_KEY, manualOn ? '1' : '0') }, [manualOn])
  useEffect(() => { localStorage.setItem(AUTO_KEY, autoOn ? '1' : '0') }, [autoOn])
  const [show, setShow] = useState<{ id: string; on: boolean }>({ id, on: false })
  const showTr = show.id === id && show.on
  const [tr, setTr] = useState<(LyricsTranslation & { req: string; id: string }) | null>(null)
  const [trPhase, setTrPhase] = useState<{ id: string; v: 'loading' | 'failed' | null }>({ id, v: null })
  const [retry, setRetry] = useState(0)

  // When this track's lyrics are in: the sticky switch, else auto-translate for a foreign song.
  const ready = q.isSuccess && results.length > 0
  const latest = useRef({ manualOn, autoOn, track })
  latest.current = { manualOn, autoOn, track }
  useEffect(() => {
    if (!ready) return
    const { manualOn: m, autoOn: a, track: t } = latest.current
    if (m) { setShow({ id, on: true }); return }
    if (!a) return
    // a cached translation already proves the song is foreign: skip the detect round trip
    if (sessionStorage.getItem(`lyr-tr:${id}`)) { setShow({ id, on: true }); return }
    const text = `${t.title} ${t.artist_name ?? ''} ${t.album_title ?? ''}`.trim()
    if (!text) return
    let live = true
    // detect-language is a flaky upstream: retry once, then leave the translation off
    detectLyricsLanguage(text)
      .catch(() => new Promise(r => setTimeout(r, 1000)).then(() => detectLyricsLanguage(text)))
      .then(({ lang }) => { if (live && lang && lang !== 'vi') setShow({ id, on: true }) })
      .catch(err => console.warn('[auto-translate] language detect failed after retry', err))
    return () => { live = false }
  }, [ready, id])

  const trSource = data?.source ?? ''
  const haveTr = tr?.id === id && tr.req === trSource
  useEffect(() => {
    if (!showTr || bilingual || !trSource || haveTr) return
    const ssKey = `lyr-tr:${id}`
    try {
      const c = JSON.parse(sessionStorage.getItem(ssKey) || 'null')
      if (c?.orig && c.req === trSource) { setTr({ ...c, id }); return }
    } catch { /* refetch */ }
    let live = true
    setTrPhase({ id, v: 'loading' })
    fetchLyricsTranslation(id, trSource)
      .then(d => {
        if (!live) return
        const next = { ...d, req: trSource }
        setTr({ ...next, id })
        setTrPhase({ id, v: null })
        try { sessionStorage.setItem(ssKey, JSON.stringify(next)) } catch { /* quota */ }
      })
      .catch(() => { if (live) setTrPhase({ id, v: 'failed' }) })
    return () => { live = false }
  }, [showTr, bilingual, id, trSource, haveTr, retry])

  const pairs: Pair[] = useMemo(() => buildPairs(synced, haveTr ? tr : null), [synced, haveTr, tr])
  const hasTr = bilingual || pairs.some(p => p.tr)
  const trState: TrState = !showTr ? 'off' : bilingual || haveTr ? 'on' : trPhase.id === id && trPhase.v === 'failed' ? 'failed' : 'loading'

  const toggleTr = useCallback(() => {
    const next = !showTr
    setManualOn(next)
    setShow({ id, on: next })
    if (next && trPhase.v === 'failed') { setTrPhase({ id, v: null }); setRetry(r => r + 1) }
  }, [showTr, id, trPhase.v])
  const retryTr = useCallback(() => { setTrPhase({ id, v: null }); setRetry(r => r + 1) }, [id])

  // ── owner tools: re-search every source, save the shown lyrics as the server's copy ──
  const [refreshing, setRefreshing] = useState(false)
  const refresh = useCallback(() => {
    lyricsCache.delete(id)
    setRefreshing(true)
    // Owner only on the server: without the password the DELETE gets 401 and the server cache stays.
    bustLyricsCache(id, getOwnerPw()).catch(() => {}).finally(() => { q.refetch().finally(() => setRefreshing(false)) })
  }, [id, q])

  /** Save the shown lyrics as an .lrc on the server. `pw` only when none is stored for this tab yet. */
  const save = useCallback(async (pw?: string): Promise<'saved' | 'wrong_password' | 'need_password' | 'none_selected' | string> => {
    let ownerPw = getOwnerPw()
    if (!ownerPw) {
      if (!pw) return 'need_password'
      if (!(await checkOwner(pw))) return 'wrong_password'
      setOwnerPw(pw); ownerPw = pw
    }
    if (!data) return 'none_selected'
    const lrc = synced.length > 0
      ? synced.map(l => `[${Math.floor(l.time / 60).toString().padStart(2, '0')}:${(l.time % 60).toFixed(2).padStart(5, '0')}]${l.text}`).join('\n')
      : data.plain
    try {
      await saveLyrics(id, lrc, ownerPw)
      q.refetch()
      return 'saved'
    } catch (e) {
      // the stored password is no longer valid (changed on the server): forget it and ask again
      if (e instanceof Error && e.message.startsWith('HTTP 401')) { clearOwnerPw(); return 'wrong_password' }
      console.error('[save lyrics]', e)
      return e instanceof Error ? e.message : 'Network error'
    }
  }, [data, synced, id, q])

  return {
    status: (q.isPending || refreshing ? 'loading' : q.isError && !results.length ? 'error' : results.length ? 'ready' : 'none') as 'loading' | 'error' | 'none' | 'ready',
    results, sources: q.data?.sources ?? [], serverCached: !!q.data?.cached,
    selected, select: (idx: number) => setPicked({ id, idx }),
    data, synced, plain: data?.plain ?? '', pairs, bilingual,
    showTr, hasTr, trState, toggleTr, retryTr, autoOn, setAutoOn,
    refresh, save, hasSaved: results.some(r => r.source === 'sidecar' || r.source === 'embedded'),
  }
}
