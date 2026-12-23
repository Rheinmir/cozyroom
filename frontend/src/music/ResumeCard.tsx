import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { usePlayer } from '../PlayerContext'
import { trackArt } from '../api'
import { Cover, IconButton, coverWidth, coverToneStyle, useCoverTone } from '../ui'
import { fmtTime } from '../shell/format'
import './ResumeCard.css'

/**
 * "Nghe tiếp": the current (or restored) track in its cover colour. One tap on the round button plays;
 * the rest of the card opens Now Playing. Rendering it sends nothing but GETs (FE-D04).
 */
export function ResumeCard() {
  const { t } = useTranslation()
  const { track, isPlaying, progress, duration, toggle, setNpoOpen } = usePlayer()
  const tone = useCoverTone(track?.album_id || null, track?.album_id || track?.id)
  if (!track) return null
  const dur = duration || track.duration_s || 0
  const pct = dur > 0 ? Math.min(100, (progress / dur) * 100) : 0
  return (
    <section className="resume ui-tone" style={{ ...coverToneStyle(tone), '--pct': `${pct}%` } as CSSProperties} aria-label={t('home.resume')}>
      <button type="button" className="resume-main" onClick={() => setNpoOpen(true)} aria-label={t('shell.open_now_playing', { title: track.title })}>
        <Cover src={trackArt(track, coverWidth(104))} seed={track.album_id || track.id} label={track.title} size={76} className="resume-cover" eager />
        <span className="resume-text">
          <span className="resume-eyebrow">{t('home.resume')}</span>
          <span className="resume-title">{track.title}</span>
          <span className="resume-sub">{track.artist_name ? `${track.artist_name} · ` : ''}<span className="u-num">{fmtTime(progress)} / {fmtTime(dur)}</span></span>
          <span className="resume-bar" aria-hidden="true"><i /></span>
        </span>
      </button>
      <IconButton icon={isPlaying ? 'pause' : 'play'} label={isPlaying ? t('player.pause') : t('player.play')} size="lg" variant="solid" onClick={toggle} />
    </section>
  )
}
