import { useRef, type CSSProperties, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { usePlayer } from '../PlayerContext'
import { trackArt } from '../api'
import { Cover, IconButton, coverWidth, coverToneStyle, useCoverTone } from '../ui'
import { GLIDE, still } from '../ui/motion'
import { fmtTime } from './format'
import './MiniPlayer.css'

/**
 * Phone mini player, docked right above the tab bar: a slab of the playing cover's own colour (.ui-tone,
 * contrast proven by coverColor.check.ts). The progress is a 3 px line UNDER the text, never behind it
 * (FE-A11). Tapping the cover/title opens Now Playing (`setNpoOpen(true)`); play/pause and next act at once.
 * A sideways swipe over it is the next song (to the left) or the one before (FE-A51).
 */
export function MiniPlayer() {
  const { t } = useTranslation()
  const { track, isPlaying, progress, duration, toggle, next, prev, setNpoOpen } = usePlayer()
  const tone = useCoverTone(track?.album_id || null, track?.album_id || track?.id)
  const held = useRef<{ id: number; x: number; y: number; dx: number; on: boolean } | null>(null), moved = useRef(false)
  if (!track) return null
  const down = (e: PointerEvent<HTMLElement>) => { moved.current = false; if (e.pointerType !== 'mouse') held.current = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, on: false } }
  const move = (e: PointerEvent<HTMLElement>) => {
    const d = held.current, el = e.currentTarget
    if (!d || d.id !== e.pointerId) return
    d.dx = e.clientX - d.x
    if (!d.on) {
      if (Math.abs(d.dx) < 10 || Math.abs(d.dx) < Math.abs(e.clientY - d.y)) return
      d.on = moved.current = true
      el.setPointerCapture(e.pointerId)
    }
    el.style.transform = `translateX(${d.dx}px)`
    el.style.opacity = String(1 - Math.min(.7, Math.abs(d.dx) / el.offsetWidth))
  }
  const up = (e: PointerEvent<HTMLElement>) => {
    const d = held.current, el = e.currentTarget
    held.current = null
    if (!d?.on) return
    const from = { transform: el.style.transform, opacity: el.style.opacity }, go = e.type === 'pointerup' && Math.abs(d.dx) > Math.min(90, el.offsetWidth * .28), side = Math.sign(d.dx)
    el.style.transform = el.style.opacity = ''
    if (go) { if (side < 0) next(); else prev() }
    // changed: the song now playing comes in from the other side; not far enough: it slides back
    if (!still()) el.animate([go ? { transform: `translateX(${-side * 60}px)`, opacity: 0 } : from, { transform: 'none', opacity: 1 }], { duration: 320, easing: GLIDE })
  }
  const pct = duration > 0 ? Math.min(100, (progress / duration) * 100) : 0
  return (
    <section className="mini ui-tone" style={{ ...coverToneStyle(tone), '--pct': `${pct}%` } as CSSProperties} aria-label={t('player.now_playing')}>
      <button type="button" className="mini-open" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClick={() => { if (!moved.current) setNpoOpen(true) }} aria-label={t('shell.open_now_playing', { title: track.title })}>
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
