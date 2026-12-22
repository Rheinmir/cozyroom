import { memo, useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePlayer } from '../PlayerContext'
import { trackArt } from '../api'
import type { Track } from '../types'
import { Button, Cover, TrackRow, coverWidth } from '../ui'
import { fmtTime } from '../shell/format'
import './NpQueue.css'

// Pages of 50: a queue started from "Bài hát" holds all ~2,900 songs (FE-P13: paginate, never render them all).
const PAGE = 50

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
 * PlayerContext has no reorder/remove, so neither does this list.
 */
export function NpQueue({ showCurrent = true, className }: { showCurrent?: boolean; className?: string }) {
  // usePlayer() changes 4× a second (progress): the list below only re-renders when the queue does
  const { queue, queueIdx, isPlaying, playFromQueue } = usePlayer()
  return <QueueBody queue={queue} queueIdx={queueIdx} isPlaying={isPlaying} playFromQueue={playFromQueue} showCurrent={showCurrent} className={className} />
}

type BodyProps = { queue: Track[]; queueIdx: number; isPlaying: boolean; playFromQueue: (i: number) => void; showCurrent: boolean; className?: string }
const QueueBody = memo(function QueueBody({ queue, queueIdx, isPlaying, playFromQueue, showCurrent, className }: BodyProps) {
  const { t } = useTranslation()
  const [upTo, setUpTo] = useState(PAGE)
  const [pastOpen, setPastOpen] = useState(false)
  const onPlay = useCallback((i: number) => { if (i !== queueIdx) playFromQueue(i) }, [playFromQueue, queueIdx])

  if (queue.length === 0) return <p className="npq-empty">{t('player.queue_empty')}</p>
  const cur = queue[queueIdx]
  const upNext = queue.slice(queueIdx + 1)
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
        : <div className="npq-list">{upNext.slice(0, upTo).map((x, k) => <QRow key={x.id + '@' + (queueIdx + 1 + k)} t={x} i={queueIdx + 1 + k} onPlay={onPlay} />)}</div>}
      {upNext.length > upTo && (
        <Button variant="soft" className="npq-more" onClick={() => setUpTo(n => n + PAGE)}>
          {t('np.q_more', { count: Math.min(PAGE, upNext.length - upTo), left: upNext.length - upTo })}
        </Button>
      )}
    </div>
  )
})
