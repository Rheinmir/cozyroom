import { memo, useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { usePlayer } from '../PlayerContext'
import { Icon, Skeleton } from '../ui'
import { scriptOf } from '../ui/coverColor'
import { fmtTime } from '../shell/format'
import { activeIndex, type Pair } from './lyricsPairs'
import type { NpLyrics as Lyr } from './useNpLyrics'

const SOURCE_LABEL: Record<string, string> = {
  sidecar: 'Local .lrc', embedded: 'Embedded tag', lrclib: 'LRCLIB', netease: 'NetEase', qqmusic: 'QQ Music', musixmatch: 'Musixmatch',
}
export const sourceLabel = (s: string) => SOURCE_LABEL[s] ?? s
const langOf = (s: string) => { const k = scriptOf(s); return k === 'other' ? undefined : k }

/** The line list. Memoised on the active index, so the 4 Hz progress ticks do not re-render 60 buttons. */
const Lines = memo(function Lines({ pairs, active, showTr, onSeek }: { pairs: Pair[]; active: number; showTr: boolean; onSeek: (s: number) => void }) {
  const { t } = useTranslation()
  return (
    <ol className="npl-lines">
      {pairs.map((p, i) => (
        <li key={i}>
          <button
            type="button" className={i === active ? 'npl-line is-on' : 'npl-line'} data-i={i}
            aria-current={i === active ? 'true' : undefined}
            aria-label={t('np.seek_line', { time: fmtTime(p.orig.time), text: p.orig.text }) + (showTr && p.tr ? ' — ' + p.tr : '')}
            onClick={() => onSeek(p.orig.time)}
          >
            <span className="npl-o" lang={langOf(p.orig.text)}>{p.orig.text || '♪'}</span>
            {showTr && p.tr && <span className="npl-tr" lang="vi">{p.tr}</span>}
          </button>
        </li>
      ))}
    </ol>
  )
})

/**
 * "Lời": synced lines (the sung one highlighted and kept in view, tap a line = seek there), the Vietnamese
 * translation under each line (matched by text, FE-D06), plain lyrics when they have no timing.
 * Designed states: loading (skeleton), no lyrics, load error, translation loading / failed.
 * No fade masks: the switches sit above the scroller, so lines never pass under anything (AA everywhere).
 */
export function NpLyrics({ lyr, onQueue }: { lyr: Lyr; onQueue?: () => void }) {
  const { t } = useTranslation()
  const { progress, duration, seek } = usePlayer()
  // seek is a new function every render: a stable wrapper keeps the memoised line list still between ticks
  const seekRef = useRef(seek)
  seekRef.current = seek
  const onSeek = useCallback((s: number) => seekRef.current(s), [])
  const box = useRef<HTMLDivElement>(null)
  const plainRef = useRef<HTMLDivElement>(null)
  const active = activeIndex(lyr.pairs, progress)
  // auto-scroll, unless the listener scrolled by hand in the last 4 s (reading ahead)
  const userAt = useRef(0)
  const autoAt = useRef(0)
  const lastActive = useRef(-2)

  const onScroll = () => { if (performance.now() - autoAt.current > 700) userAt.current = performance.now() }

  useLayoutEffect(() => {
    const b = box.current
    if (!b || active === lastActive.current) return
    const first = lastActive.current === -2
    const step = Math.abs(active - lastActive.current)
    lastActive.current = active
    if (!first && performance.now() - userAt.current < 4000) return
    const el = b.querySelector<HTMLElement>(`.npl-line[data-i="${Math.max(0, active)}"]`)
    if (!el) return
    autoAt.current = performance.now()
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
    b.scrollTo({ top: Math.max(0, el.offsetTop - b.clientHeight * 0.3), behavior: first || reduced || step > 1 ? 'auto' : 'smooth' })
  }, [active, lyr.pairs])

  // plain lyrics: follow the song proportionally (as before), unless scrolled by hand
  useEffect(() => {
    const el = plainRef.current
    if (!el || lyr.pairs.length || duration <= 0 || performance.now() - userAt.current < 4000) return
    const max = el.scrollHeight - el.clientHeight
    if (max > 0) { autoAt.current = performance.now(); el.scrollTop = (progress / duration) * max }
  }, [progress, duration, lyr.pairs.length])

  if (lyr.status === 'loading') {
    return (
      <div className="npl npl--loading" role="status">
        <p className="npl-note"><Icon name="sparkle" />{t('np.lyrics_loading')}</p>
        {[78, 56, 84, 48, 70].map(w => (
          <span key={w} className="npl-sk"><Skeleton width={`${w}%`} height={22} /><Skeleton width={`${w - 22}%`} height={12} /></span>
        ))}
      </div>
    )
  }
  if (lyr.status !== 'ready') {
    return (
      <div className="npl npl--none">
        <Icon name="lyrics" size={72} className="npl-ill" />
        <b>{lyr.status === 'error' ? t('np.lyrics_error') : t('np.lyrics_none')}</b>
        <p>{t('np.lyrics_none_body')}</p>
        <div className="npl-actions">
          <button type="button" className="np-chip is-solid" onClick={lyr.refresh}><Icon name="search" />{t('lyrics.retry')}</button>
          {onQueue && <button type="button" className="np-chip" onClick={onQueue}><Icon name="queue" />{t('np.see_queue')}</button>}
        </div>
      </div>
    )
  }

  const synced = lyr.pairs.length > 0
  const tr = lyr.trState
  return (
    <div className="npl">
      {synced && (
        <div className="npl-tools">
          <button
            type="button" className="np-chip" aria-pressed={lyr.showTr && tr !== 'failed'} aria-busy={tr === 'loading' || undefined}
            onClick={tr === 'failed' ? lyr.retryTr : lyr.toggleTr}
          >
            {tr === 'on' && <Icon name="check" />}
            {tr === 'off' && <Icon name="language" />}
            {tr === 'loading' ? t('np.tr_loading') : tr === 'failed' ? t('np.tr_failed') : t('np.tr')}
          </button>
        </div>
      )}
      {synced ? (
        <div className="npl-scroll" ref={box} onScroll={onScroll} tabIndex={-1}>
          <Lines pairs={lyr.pairs} active={active} showTr={lyr.showTr} onSeek={onSeek} />
          <p className="npl-src">
            {t('np.lyrics_source', { source: sourceLabel(lyr.data?.source ?? '') })}
            {lyr.showTr && lyr.hasTr && !lyr.bilingual ? ' · ' + t('np.tr_matched') : ''}
          </p>
        </div>
      ) : (
        <div className="npl-scroll npl-plain" ref={plainRef} onScroll={onScroll}>
          <p className="npl-note">{t('np.lyrics_unsynced')}</p>
          <p className="npl-plain-text" lang={langOf(lyr.plain)}>{lyr.plain}</p>
          <p className="npl-src">{t('np.lyrics_source', { source: sourceLabel(lyr.data?.source ?? '') })}</p>
        </div>
      )}
    </div>
  )
}
