import { memo, useCallback, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { flushSync } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { usePlayer } from '../PlayerContext'
import { trackArt } from '../api'
import type { Track } from '../types'
import { Button, Cover, Icon, TrackRow, coverWidth } from '../ui'
import { GLIDE, still } from '../ui/motion'
import { fmtTime } from '../shell/format'
import './NpQueue.css'

// Pages of 50: a queue started from "Bài hát" holds all ~2,900 songs (FE-P13: paginate, never render them all).
const PAGE = 50

/** The row under the finger follows it, the others make room, and on letting go it settles into its place. */
function useDrag(move: (from: number, to: number) => void) {
  const live = useRef(false)
  return useCallback((e: PointerEvent<HTMLElement>, first: number) => {
    const grip = e.currentTarget, row = grip.closest<HTMLElement>('.npq-item'), list = row?.parentElement
    if (e.button || !row || !list || live.current) return
    e.preventDefault()
    live.current = true
    grip.setPointerCapture(e.pointerId)
    const rows = [...list.children] as HTMLElement[], from = rows.indexOf(row), H = row.offsetHeight
    let scroller: HTMLElement | null = list
    while (scroller && !(/auto|scroll/.test(getComputedStyle(scroller).overflowY) && scroller.scrollHeight > scroller.clientHeight)) scroller = scroller.parentElement
    const s0 = scroller?.scrollTop ?? 0, box = scroller?.getBoundingClientRect()
    let y = e.clientY, to = from, raf = 0
    row.setAttribute('data-held', '')
    const lay = () => {
      const dy = y - e.clientY + (scroller?.scrollTop ?? 0) - s0
      row.style.transform = `translateY(${dy}px)`
      const now = Math.max(0, Math.min(rows.length - 1, from + Math.round(dy / H)))
      if (now === to) return
      to = now
      rows.forEach((r, i) => { if (i !== from) r.style.transform = i > from && i <= to ? `translateY(${-H}px)` : i < from && i >= to ? `translateY(${H}px)` : '' })
    }
    // the song that plays may end while the finger holds: the list is another one then, so everything is put back and nothing moves
    const other = () => !row.isConnected || list.children[from] !== row
    // near the edge the list moves on under the finger
    const tick = () => {
      if (other()) { off(); return done() }
      if (scroller && box) { const up = box.top + 56 - y, down = y - box.bottom + 56; if (up > 0 || down > 0) { scroller.scrollTop += up > 0 ? -up / 6 : down / 6; lay() } }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    const onMove = (m: globalThis.PointerEvent) => { y = m.clientY; lay() }
    const off = () => { cancelAnimationFrame(raf); grip.removeEventListener('pointermove', onMove); grip.removeEventListener('pointerup', end); grip.removeEventListener('pointercancel', end) }
    const done = (goal = from) => {
      for (const r of rows) { r.style.transition = 'none'; r.style.transform = '' }
      row.removeAttribute('data-held')
      if (goal !== from && !other()) flushSync(() => move(first + from, first + goal))
      requestAnimationFrame(() => { for (const r of rows) r.style.transition = '' })
      live.current = false
    }
    const end = (u: globalThis.PointerEvent) => {
      off()
      const goal = u.type === 'pointerup' ? to : from
      const settle = row.animate([{ transform: row.style.transform || 'none' }, { transform: `translateY(${(goal - from) * H}px)` }], { duration: still() ? 1 : 220, easing: GLIDE })
      settle.finished.then(() => done(goal), () => done(goal))
    }
    grip.addEventListener('pointermove', onMove); grip.addEventListener('pointerup', end); grip.addEventListener('pointercancel', end)
  }, [move])
}

/** The same song may wait twice: a row is known by its song and which one of them it is, so it stays itself when it moves. */
const keysOf = (list: Track[]) => { const n = new Map<string, number>(); return list.map(x => { const k = n.get(x.id) ?? 0; n.set(x.id, k + 1); return `${x.id}#${k}` }) }

const QRow = memo(function QRow({ t, i, current, playing, onPlay }: { t: Track; i: number; current?: boolean; playing?: boolean; onPlay: (i: number) => void }) {
  const { t: tr } = useTranslation()
  const play = useCallback(() => onPlay(i), [onPlay, i])
  return (
    <TrackRow
      trackId={t.id} title={t.title} sub={t.artist_name ?? ''} subTail={fmtTime(t.duration_s)}
      lead={<Cover src={trackArt(t, coverWidth(48))} seed={t.album_id || t.id} label={t.title} size={48} />}
      playLabel={current ? tr('np.q_current_label', { title: t.title }) : tr('np.q_play_label', { title: t.title })}
      onPlay={play} current={current} playing={playing}
    />
  )
})

/**
 * The play queue: what is playing, what comes next (tap = play it now), and — folded — what already played.
 * Uses playFromQueue(), never play(): a tap here must not rebuild the queue or restart smart-fill.
 * Used by Now Playing (Hàng chờ tab, desktop right column) and the shell's queue sheet.
 * A song still to come is dragged by its handle to another place, or moved with the arrow keys (FE-A51).
 */
export function NpQueue({ showCurrent = true, className }: { showCurrent?: boolean; className?: string }) {
  // usePlayer() changes 4× a second (progress): the list below only re-renders when the queue does
  const { queue, queueIdx, isPlaying, playFromQueue, moveInQueue } = usePlayer()
  return <QueueBody queue={queue} queueIdx={queueIdx} isPlaying={isPlaying} playFromQueue={playFromQueue} move={moveInQueue} showCurrent={showCurrent} className={className} />
}

type BodyProps = { queue: Track[]; queueIdx: number; isPlaying: boolean; playFromQueue: (i: number) => void; move: (from: number, to: number) => void; showCurrent: boolean; className?: string }
const QueueBody = memo(function QueueBody({ queue, queueIdx, isPlaying, playFromQueue, move, showCurrent, className }: BodyProps) {
  const { t } = useTranslation()
  const [upTo, setUpTo] = useState(PAGE)
  const [pastOpen, setPastOpen] = useState(false)
  const drag = useDrag(move)
  const onPlay = useCallback((i: number) => { if (i !== queueIdx) playFromQueue(i) }, [playFromQueue, queueIdx])

  if (queue.length === 0) return <p className="npq-empty">{t('player.queue_empty')}</p>
  const cur = queue[queueIdx]
  const upNext = queue.slice(queueIdx + 1), shown = upNext.slice(0, upTo), keys = keysOf(shown), first = queueIdx + 1
  const onKey = (e: KeyboardEvent, k: number) => { const to = k + (e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0); if (to !== k) { e.preventDefault(); if (shown[to]) move(first + k, first + to) } }
  const pastFrom = Math.max(0, queueIdx - PAGE)
  const past = queueIdx > 0 ? queue.slice(pastFrom, queueIdx) : []

  return (
    <div className={className ? `npq ${className}` : 'npq'}>
      {past.length > 0 && (
        <>
          <button type="button" className="npq-past" aria-expanded={pastOpen} onClick={() => setPastOpen(v => !v)}>
            {t('np.q_played', { count: queueIdx })}
          </button>
          {pastOpen && <div className="npq-list">{past.map((x, k) => <QRow key={x.id + '@' + (pastFrom + k)} t={x} i={pastFrom + k} onPlay={onPlay} />)}</div>}
        </>
      )}
      {showCurrent && cur && (
        <>
          <h3 className="npq-h">{t('np.q_now')}</h3>
          <div className="npq-list"><QRow t={cur} i={queueIdx} current playing={isPlaying} onPlay={onPlay} /></div>
        </>
      )}
      <h3 className="npq-h">{t('np.q_next', { count: upNext.length })}</h3>
      {upNext.length === 0
        ? <p className="npq-empty">{t('np.q_end')}</p>
        : <div className="npq-list">{shown.map((x, k) => (
          <div key={keys[k]} className="npq-item">
            <QRow t={x} i={first + k} onPlay={onPlay} />
            {shown.length > 1 && <button type="button" className="npq-grip" data-nopress="" aria-label={t('np.q_move', { title: x.title })} onPointerDown={e => drag(e, first)} onKeyDown={e => onKey(e, k)}><Icon name="grip" /></button>}
          </div>
        ))}</div>}
      {upNext.length > upTo && (
        <Button variant="soft" className="npq-more" onClick={() => setUpTo(n => n + PAGE)}>
          {t('np.q_more', { count: Math.min(PAGE, upNext.length - upTo), left: upNext.length - upTo })}
        </Button>
      )}
    </div>
  )
})
