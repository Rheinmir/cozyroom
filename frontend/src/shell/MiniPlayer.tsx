import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { usePlayer } from '../PlayerContext'
import { trackArt } from '../api'
import { Cover, IconButton, coverWidth, coverToneStyle, useCoverTone } from '../ui'
import { fmtTime } from './format'
import './MiniPlayer.css'

/**
 * Phone mini player, docked right above the tab bar: a slab of the playing cover's own colour (.ui-tone,
 * contrast proven by coverColor.check.ts). The progress is a 3 px line UNDER the text, never behind it
 * (FE-A11). Tapping the cover/title opens Now Playing (`setNpoOpen(true)`); play/pause and next act at once.
 */
export function MiniPlayer() {
  const { t } = useTranslation()
  const { track, isPlaying, progress, duration, toggle, next, setNpoOpen } = usePlayer()
  const tone = useCoverTone(track?.album_id || null, track?.album_id || track?.id)
  if (!track) return null
  const pct = duration > 0 ? Math.min(100, (progress / duration) * 100) : 0
  return (
    <section className="mini ui-tone" style={{ ...coverToneStyle(tone), '--pct': `${pct}%` } as CSSProperties} aria-label={t('player.now_playing')}>
      <button type="button" className="mini-open" onClick={() => setNpoOpen(true)} aria-label={t('shell.open_now_playing', { title: track.title })}>
        <Cover src={trackArt(track, coverWidth(48))} seed={track.album_id || track.id} label={track.title} size={48} className="mini-cover" />
        <span className="mini-text">
          <span className="mini-title">{track.title}</span>
          <span className="mini-artist">{track.artist_name ?? ''}</span>
        </span>
      </button>
      <IconButton icon={isPlaying ? 'pause' : 'play'} label={isPlaying ? t('player.pause') : t('player.play')} variant="solid" className="mini-pp" onClick={toggle} />
      <IconButton icon="next" label={t('player.next')} className="mini-next" onClick={next} />
      <span className="mini-prog" role="progressbar" aria-label={t('shell.progress', { pos: fmtTime(progress), dur: fmtTime(duration) })}
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}><i /></span>
    </section>
  )
}
