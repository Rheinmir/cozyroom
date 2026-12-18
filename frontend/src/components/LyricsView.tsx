import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePlayer } from '../PlayerContext'
import { fetchLyrics, saveLyrics, bustLyricsCache, fetchLyricsTranslation, type LyricsTranslation } from '../api'
import { useFlipUp } from '../useFlipPosition'
import type { LyricsData, SourceInfo } from '../api'
import { checkOwner, getOwnerPw, setOwnerPw, clearOwnerPw } from '../ownerAuth'
import { IconGlobe, IconBolt, IconClose } from './Icons'


const SS = 'lyr:'
type CacheEntry = { results: LyricsData[]; sources: SourceInfo[]; beCached: boolean }
export const cache = {
  has: (id: string) => sessionStorage.getItem(SS + id) !== null,
  get: (id: string): CacheEntry => {
    try {
      const e: CacheEntry = JSON.parse(sessionStorage.getItem(SS + id)!)
      if (!Array.isArray(e.results)) throw new Error()
      return e
    } catch { sessionStorage.removeItem(SS + id); return { results: [], sources: [], beCached: false } }
  },
  set: (id: string, results: LyricsData[], sources: SourceInfo[], beCached: boolean) => {
    try {
      // Evict oldest entry if at limit to prevent unbounded sessionStorage growth
      const keys = Object.keys(sessionStorage).filter(k => k.startsWith(SS))
      if (keys.length >= 200) sessionStorage.removeItem(keys[0])
      sessionStorage.setItem(SS + id, JSON.stringify({ results, sources, beCached }))
    } catch {}
  },
  delete: (id: string) => sessionStorage.removeItem(SS + id),
}

export const pickBest = (list: LyricsData[]) => {
  let best = list.findIndex(r => (r.synced?.length ?? 0) > 0)
  if (best < 0) best = list.findIndex(r => r.source !== 'embedded')
  return best < 0 ? 0 : best
}

const SOURCE_LABEL: Record<string, string> = {
  sidecar:    'Local .lrc',
  embedded:   'Embedded Tag',
  lrclib:     'LRCLIB',
  netease:    'NetEase',
  qqmusic:    'QQ Music',
  musixmatch: 'Musixmatch',
}

export type LyricsViewHandle = { toggleTranslation: () => void; toggleTools: () => void; openTools: () => void; showTranslation: () => void }

const LyricsView = forwardRef<LyricsViewHandle, {
  trackId: string
  onTranslateActiveChange?: (v: boolean) => void
  onReady?: (trackId: string) => void
  autoTranslate?: boolean
  onToggleAutoTranslate?: () => void
}>(
function LyricsView({ trackId, onTranslateActiveChange, onReady, autoTranslate, onToggleAutoTranslate }, ref) {
  const { t } = useTranslation()
  const { progress, duration } = usePlayer()
  const stored = cache.has(trackId) ? cache.get(trackId) : null
  const [results, setResults]     = useState<LyricsData[]>(stored?.results ?? [])
  const [sources, setSources]     = useState<SourceInfo[]>(stored?.sources ?? [])
  const [beCached, setBeCached]   = useState<boolean>(stored?.beCached ?? false)
  const [srcOpen, setSrcOpen]     = useState(false)
  const [loading, setLoading]     = useState(!cache.has(trackId))
  const [selectedIdx, setSelected] = useState(0)
  const [saving, setSaving]       = useState(false)
  const [pwVisible, setPwVisible] = useState(false)
  const [pw, setPw]               = useState('')
  const [saveMsg, setSaveMsg]     = useState('')
  const [sourceOpen, setSourceOpen]     = useState(false)
  const sourceTriggerRef = useRef<HTMLDivElement>(null)
  const sourceMenuRef = useRef<HTMLDivElement>(null)
  const sourceFlipUp = useFlipUp(sourceTriggerRef, sourceMenuRef, sourceOpen)
  const [toolsOpen, setToolsOpen]       = useState(false)
  const [showTr, setShowTr]             = useState(false)
  // 🌐 is now a sticky on/off switch (persists across tracks) instead of a
  // per-track toggle that reset every time the track changed — once turned
  // on it keeps translating every subsequent track until turned off again.
  const [manualOn, setManualOn]         = useState(() => localStorage.getItem('lyrics-manual-translate') === '1')
  useEffect(() => { localStorage.setItem('lyrics-manual-translate', manualOn ? '1' : '0') }, [manualOn])
  const manualOnRef = useRef(manualOn)
  manualOnRef.current = manualOn
  // `req` = the source we asked for (the server may fall back to another one)
  const [tr, setTr]                     = useState<(LyricsTranslation & { req: string }) | null>(null)
  const [translating, setTranslating]   = useState(false)
  const activeRef = useRef<HTMLDivElement>(null)
  const plainRef = useRef<HTMLPreElement>(null)
  const prevIdxRef = useRef(-1)

  // doFetch's closure is captured once, when the [trackId] effect below
  // schedules it — but by the time the network call resolves, the PARENT may
  // have re-rendered several times (e.g. its own trActive-reset effect).
  // Calling the captured `onReady` directly would use whatever stale
  // autoTranslate/trActive it saw back at effect-schedule time. Route through
  // a ref (kept current every render, same pattern as toggleFnRef below) so
  // the call always reaches the latest handler.
  const onReadyRef = useRef(onReady)
  onReadyRef.current = onReady

  const doFetch = (id: string, silent = false, signal?: AbortSignal) => {
    if (!silent) { setLoading(true); setResults([]); setSources([]); setSelected(0) }
    fetchLyrics(id, signal)
      .then(d => {
        cache.set(id, d.results, d.sources ?? [], d.cached)
        setResults(d.results)
        setSources(d.sources ?? [])
        setBeCached(d.cached)
        setSelected(pickBest(d.results))
      })
      .catch(err => {
        if (err?.name === 'AbortError') return
        if (!silent) { setResults([]); setSources([]); setBeCached(false) }
      })
      .finally(() => {
        if (!silent) setLoading(false)
        // Call directly from here (not from a `loading` watcher effect) — a
        // watcher would run in the same commit as the trackId change, seeing
        // the PREVIOUS track's stale `loading=false`, and fire early.
        if (!silent && !signal?.aborted) {
          onReadyRef.current?.(id)
          if (manualOnRef.current) showFnRef.current()
        }
      })
  }

  useEffect(() => {
    prevIdxRef.current = -1
    setShowTr(false)
    setTr(null)
    if (cache.has(trackId)) {
      const e = cache.get(trackId)
      setResults(e.results)
      setSources(e.sources)
      setBeCached(e.beCached)
      setSelected(pickBest(e.results))
      setLoading(false)
      // Defer to the next macrotask — the `setShowTr(false)` above is still a
      // queued update; calling onReady synchronously here would let the
      // parent's guard read the PREVIOUS track's stale trActive=true before
      // onTranslateActiveChange(false) has propagated up.
      setTimeout(() => {
        onReadyRef.current?.(trackId)
        if (manualOnRef.current) showFnRef.current()
      }, 0)
      return
    }
    const controller = new AbortController()
    doFetch(trackId, false, controller.signal)
    return () => controller.abort()
  }, [trackId])

  const data = results[selectedIdx] ?? null
  const synced = data?.synced ?? []

  // Detect bilingual (same-timestamp pairs the user manually embedded)
  const isBilingual = synced.some((l, i) => i > 0 && l.time === synced[i - 1].time)

  // Build pairs: each pair = { orig, tr } — tr is embedded translation or auto-translated line
  type LyricPair = { orig: typeof synced[0]; tr: string | null }
  const pairs: LyricPair[] = []
  if (isBilingual) {
    let i = 0
    while (i < synced.length) {
      const orig = synced[i]
      const next = synced[i + 1]
      if (next && next.time === orig.time) {
        pairs.push({ orig, tr: next.text })
        i += 2
      } else {
        pairs.push({ orig, tr: null })
        i++
      }
    }
  } else {
    // Matched by line text, not index: the translation may come from another
    // source or an older version of these lyrics, so indexes can't be trusted.
    const trByText = new Map<string, string>()
    tr?.orig?.forEach((o, i) => { if (tr.lines[i]) trByText.set(o.trim(), tr.lines[i]) })
    synced.forEach(l => pairs.push({ orig: l, tr: trByText.get(l.text.trim()) ?? null }))
  }

  // currentPairIdx: last pair whose orig.time <= progress
  let currentPairIdx = -1
  for (let i = pairs.length - 1; i >= 0; i--) {
    if (pairs[i].orig.time <= progress) { currentPairIdx = i; break }
  }

  // Fetches (or reads from cache) and FORCES the translation to show —
  // idempotent, unlike the toggle below. Auto-translate must use this: if
  // it were routed through the toggle and somehow fired twice for the same
  // track, the second call would flip showTr back off even though
  // `tr` still held valid data — data present, nothing rendered.
  // The fetch itself lives in the effect below, so it always sees the lyrics
  // source on screen now — this is often called from a stale closure.
  const loadAndShowTranslation = () => { setShowTr(true) }

  // Fetch the translation of the source being shown; refetch when the user
  // switches source. Session cache only counts for that same source.
  const trSource = data?.source ?? ''
  useEffect(() => {
    if (!showTr || isBilingual || !trSource || tr?.req === trSource) return
    const ssKey = `lyr-tr:${trackId}`
    try {
      const c = JSON.parse(sessionStorage.getItem(ssKey) || 'null')
      if (c?.orig && c.req === trSource) { setTr(c); return }
    } catch { /* refetch */ }
    let live = true
    setTranslating(true)
    fetchLyricsTranslation(trackId, trSource)
      .then(d => {
        if (!live) return
        const next = { ...d, req: trSource }
        setTr(next)
        sessionStorage.setItem(ssKey, JSON.stringify(next))
      })
      .catch(() => { if (live) setShowTr(false) })
      .finally(() => { if (live) setTranslating(false) })
    return () => { live = false; setTranslating(false) }
  }, [showTr, isBilingual, trackId, trSource, tr?.req])

  const handleToggleTranslation = () => {
    const next = !manualOn
    setManualOn(next)
    if (next) loadAndShowTranslation()
    else setShowTr(false)
  }

  const toggleFnRef = useRef(handleToggleTranslation)
  toggleFnRef.current = handleToggleTranslation
  const showFnRef = useRef(loadAndShowTranslation)
  showFnRef.current = loadAndShowTranslation
  useImperativeHandle(ref, () => ({
    toggleTranslation: () => toggleFnRef.current(),
    toggleTools: () => setToolsOpen(o => !o),
    openTools: () => setToolsOpen(true),
    showTranslation: () => showFnRef.current(),
  }), [])
  useEffect(() => { onTranslateActiveChange?.(showTr) }, [showTr])

  useEffect(() => {
    const el = activeRef.current
    if (!el) return
    const container = el.closest('.lyrics-scroll') as HTMLElement | null
    if (!container) return
    const elRect = el.getBoundingClientRect()
    const cRect = container.getBoundingClientRect()
    const relativeTop = elRect.top - cRect.top + container.scrollTop
    const target = relativeTop - container.clientHeight * 0.45 + el.clientHeight / 2
    const prevIdx = prevIdxRef.current
    prevIdxRef.current = currentPairIdx
    const isSmallStep = prevIdx !== -1 && Math.abs(currentPairIdx - prevIdx) <= 1
    container.scrollTo({ top: Math.max(0, target), behavior: isSmallStep ? 'smooth' : 'auto' })
  }, [currentPairIdx])

  useEffect(() => {
    if (synced.length === 0 && plainRef.current && duration > 0) {
      const el = plainRef.current
      const maxScroll = el.scrollHeight - el.clientHeight
      if (maxScroll > 0) {
        el.scrollTop = (progress / duration) * maxScroll
      }
    }
  }, [progress, duration, synced.length])

  const hasSaved = results.some(r => r.source === 'sidecar' || r.source === 'embedded')

  const handleRefresh = () => {
    cache.delete(trackId)
    bustLyricsCache(trackId, getOwnerPw()).finally(() => doFetch(trackId))
  }

  const handleSave = async () => {
    // The server checks the password on every save, so keep it for this tab (sessionStorage).
    let ownerPw = getOwnerPw()
    if (!ownerPw) {
      if (!(await checkOwner(pw))) { setSaveMsg(t('lyrics.wrong_password')); return }
      setOwnerPw(pw)
      ownerPw = pw
    }
    if (!data) { setSaveMsg(t('lyrics.none_selected')); return }

    // Step 1: build LRC string
    let lrc: string
    try {
      lrc = synced.length > 0
        ? synced.map(l => {
            const m = Math.floor(l.time / 60).toString().padStart(2, '0')
            const s = (l.time % 60).toFixed(2).padStart(5, '0')
            return `[${m}:${s}]${l.text}`
          }).join('\n')
        : data.plain
    } catch (e) {
      setSaveMsg(`LRC build error: ${e instanceof Error ? e.message : e}`)
      return
    }

    // Step 2: send to server
    setSaving(true)
    setSaveMsg('')
    try {
      await saveLyrics(trackId, lrc, ownerPw)
      setSaveMsg(t('lyrics.saved'))
      setPwVisible(false)
      setPw('')
      doFetch(trackId, true)
    } catch (e) {
      // Stored password no longer valid (changed on the server): forget it and ask again.
      if (e instanceof Error && e.message.startsWith('HTTP 401')) {
        clearOwnerPw()
        setPwVisible(true)
        setSaveMsg(t('lyrics.wrong_password'))
        return
      }
      setSaveMsg(e instanceof Error ? e.message : 'Network error')
      console.error('[save lyrics]', e)
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <div className="lyrics-state">{t('lyrics.finding')}</div>
  if (results.length === 0) return (
    <div className="lyrics-state">
      {t('lyrics.not_found')}
      <button className="lyrics-retry-btn" onClick={handleRefresh}>{t('lyrics.retry')}</button>
    </div>
  )

  return (
    <div className="lyrics-wrapper">
      {pairs.length > 0 ? (
        <div className="lyrics-scroll">
          <div className="lyrics-pad" />
          {pairs.map((pair, i) => {
            const isActive = i === currentPairIdx
            const dist = Math.abs(i - currentPairIdx)
            const opacity = isActive ? 1 : Math.max(0, 0.85 - dist * 0.2)
            const scale = isActive ? 1 : Math.max(0.85, 1 - dist * 0.02)
            return (
              <div
                key={i}
                ref={isActive ? activeRef : undefined}
                className={`lyrics-line ${isActive ? 'lyrics-line--active' : ''}`}
                style={{
                  opacity,
                  transform: `scale(${scale})`,
                  filter: isActive ? 'none' : `blur(${Math.min(dist * 0.5, 2)}px)`
                }}
              >
                {pair.orig.text}
                {showTr && pair.tr && (
                  <div className="lyrics-line-translation">{pair.tr}</div>
                )}
              </div>
            )
          })}
          <div className="lyrics-pad lyrics-pad--bottom" />
        </div>
      ) : (
        <pre className="lyrics-plain" ref={plainRef}>{data.plain}</pre>
      )}

      {toolsOpen && (
        <div className="lyrics-tools-panel">
          <div className="lyrics-toolbar">
            <div className="lyrics-source-picker" ref={sourceTriggerRef}>
              <button
                className="lyrics-source-trigger"
                onClick={() => setSourceOpen(o => !o)}
              >
                {SOURCE_LABEL[results[selectedIdx]?.source] ?? results[selectedIdx]?.source}
                {(results[selectedIdx]?.synced?.length ?? 0) > 0 ? ' ✦' : ''}
                <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" style={{ marginLeft: 4, opacity: 0.6 }}>
                  <path d="M7 10l5 5 5-5z"/>
                </svg>
              </button>
              {sourceOpen && (
                <div className={'lyrics-source-dropdown' + (sourceFlipUp ? ' lyrics-source-dropdown--up' : '')} ref={sourceMenuRef}>
                  {results.map((r, i) => (
                    <button
                      key={r.source}
                      className={'lyrics-source-option' + (i === selectedIdx ? ' lyrics-source-option--active' : '')}
                      onClick={() => { setSelected(i); setSourceOpen(false) }}
                    >
                      {SOURCE_LABEL[r.source] ?? r.source}
                      {(r.synced?.length ?? 0) > 0 ? ' ✦' : ''}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {!pwVisible ? (
              <button
                className="lyrics-save-btn"
                onClick={() => { if (getOwnerPw()) { handleSave() } else { setPwVisible(true); setSaveMsg('') } }}
                title={hasSaved ? t('lyrics.overwrite_title') : t('lyrics.save_title')}
              >
                {hasSaved ? t('lyrics.overwrite') : t('lyrics.save')}
              </button>
            ) : (
              <div className="lyrics-save-form">
                <input
                  type="password"
                  className="lyrics-pw-input"
                  placeholder={t('auth.password')}
                  value={pw}
                  onChange={e => setPw(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleSave()}
                  autoFocus
                />
                <button className="lyrics-save-btn" onClick={handleSave} disabled={saving}>
                  {saving ? '…' : 'OK'}
                </button>
                <button className="lyrics-cancel-btn" onClick={() => { setPwVisible(false); setPw(''); setSaveMsg('') }} aria-label={t('auth.cancel')}><IconClose size={14} /></button>
              </div>
            )}
            <button
              className={'lyrics-tr-btn' + (showTr ? ' lyrics-tr-btn--active' : '')}
              onClick={handleToggleTranslation}
              title={showTr ? t('player.hide_translation') : t('player.show_translation')}
              disabled={translating}
            >
              {translating ? '…' : <IconGlobe />}
            </button>
            {onToggleAutoTranslate && (
              <button
                className={'lyrics-tr-btn' + (autoTranslate ? ' lyrics-tr-btn--active' : '')}
                onClick={onToggleAutoTranslate}
                title={autoTranslate ? t('player.auto_translate_on') : t('player.auto_translate_off')}
              ><IconBolt /></button>
            )}
            <button className="lyrics-refresh-btn" onClick={handleRefresh} title={t('lyrics.refetch')}>
              <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><path d="M17.65 6.35A7.958 7.958 0 0 0 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0 1 12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/></svg>
            </button>
            {beCached && <span className="lyrics-cached-badge">{t('lyrics.cached')}</span>}
            {sources.length > 0 && (
              <button
                className={'lyrics-monitor-btn' + (srcOpen ? ' lyrics-monitor-btn--open' : '')}
                onClick={() => setSrcOpen(o => !o)}
                title={t('lyrics.source_monitor')}
              >
                {sources.filter(s => s.found).length}/{sources.length}
              </button>
            )}
          </div>

          {srcOpen && sources.length > 0 && (
            <div className="lyrics-monitor">
              {sources.map(s => (
                <div key={s.source} className={'lyrics-monitor-row' + (s.found ? ' lyrics-monitor-row--ok' : ' lyrics-monitor-row--miss')}>
                  <span className="lyrics-monitor-dot">{s.found ? '●' : '○'}</span>
                  <span className="lyrics-monitor-name">{SOURCE_LABEL[s.source] ?? s.source}</span>
                  {s.found
                    ? <span className="lyrics-monitor-detail">{s.lines > 0 ? `${s.lines} lines` : 'plain'}</span>
                    : <span className="lyrics-monitor-detail lyrics-monitor-detail--err">{s.err ? s.err.slice(0, 48) : 'not found'}</span>
                  }
                </div>
              ))}
            </div>
          )}
          {saveMsg && <div className="lyrics-save-msg" style={{ marginTop: 8, textAlign: 'center' }}>{saveMsg}</div>}
        </div>
      )}
    </div>
  )
}
)

export default LyricsView
