import { useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { usePlayer, type ShuffleMode, type RepeatMode } from '../PlayerContext'
import { useBgSounds } from '../BgSoundsContext'
import { trackArt } from '../api'
import FavoritePill from '../components/FavoritePill'
import { Cover, IconButton, Icon, Sheet, coverWidth, coverToneStyle, useCoverTone } from '../ui'
import { fmtTime } from './format'
import { BgSoundsList } from './Settings'
import './PlayerBar.css'

const NEXT_SHUFFLE: Record<ShuffleMode, ShuffleMode> = { off: 'smart', smart: 'shuffle', shuffle: 'off' }
const NEXT_REPEAT: Record<RepeatMode, RepeatMode> = { off: 'all', all: 'one', one: 'off' }

/**
 * Desktop bottom player bar (≥ 900 px), full width under the content, in the playing cover's colour.
 * Left: cover + title (click = Now Playing) · centre: transport + seek · right: favourite, Lời, Hàng chờ,
 * background sounds. Phone uses MiniPlayer instead (CSS hides this bar below 900 px).
 */
export function PlayerBar() {
  const { t } = useTranslation()
  const {
    track, isPlaying, progress, duration, repeat, shuffleMode, toggle, seek, prev, next,
    setRepeat, setShuffleMode, setNpoOpen, setNpoTab, queueOpen, setQueueOpen,
  } = usePlayer()
  const bg = useBgSounds()
  // beside its button, with nothing dark over the page: on Trang chủ one sees in the room what is chosen (FE-A39)
  const [sounds, setSounds] = useState<HTMLElement | null>(null)
  const tone = useCoverTone(track?.album_id || null, track?.album_id || track?.id)
  if (!track) return null
  const pct = duration > 0 ? Math.min(100, (progress / duration) * 100) : 0
  const shuffleLabel = shuffleMode === 'off' ? t('player.smart_radio_hint') : shuffleMode === 'smart' ? t('player.smart_radio_active') : t('player.shuffle_active')
  const repeatLabel = `${t('player.repeat')}: ${t(`player.repeat_${repeat}`)}`

  return (
    <footer className="pbar ui-tone" style={coverToneStyle(tone) as CSSProperties} aria-label={t('player.now_playing')}>
      <button type="button" className="pbar-open" onClick={() => setNpoOpen(true)} aria-label={t('shell.open_now_playing', { title: track.title })}>
        <Cover src={trackArt(track, coverWidth(62))} seed={track.album_id || track.id} label={track.title} size={62} className="pbar-cover" />
        <span className="pbar-text">
          <span className="pbar-title">{track.title}</span>
          <span className="pbar-artist">{track.artist_name ?? ''}</span>
        </span>
      </button>

      <div className="pbar-center">
        <div className="pbar-ctrls">
          <IconButton icon={shuffleMode === 'smart' ? 'sparkle' : 'shuffle'} label={shuffleLabel} pressed={shuffleMode !== 'off'} onClick={() => setShuffleMode(NEXT_SHUFFLE[shuffleMode])} />
          <IconButton icon="prev" label={t('player.previous')} onClick={prev} />
          <IconButton icon={isPlaying ? 'pause' : 'play'} label={isPlaying ? t('player.pause') : t('player.play')} variant="solid" className="pbar-pp" onClick={toggle} />
          <IconButton icon="next" label={t('player.next')} onClick={next} />
          <IconButton icon={repeat === 'one' ? 'repeat-one' : 'repeat'} label={repeatLabel} pressed={repeat !== 'off'} onClick={() => setRepeat(NEXT_REPEAT[repeat])} />
        </div>
        <div className="pbar-seekrow">
          <span className="u-num">{fmtTime(progress)}</span>
          <input
            type="range" className="pbar-seek" min={0} max={duration || 1} step={0.5} value={Math.min(progress, duration || 1)}
            aria-label={t('shell.progress', { pos: fmtTime(progress), dur: fmtTime(duration) })}
            style={{ '--pct': `${pct}%` } as CSSProperties}
            onChange={e => seek(Number(e.target.value))}
          />
          <span className="u-num">{fmtTime(duration)}</span>
        </div>
      </div>

      <div className="pbar-extra">
        <FavoritePill trackId={track.id} />
        <button type="button" className="pbar-x" onClick={() => { setNpoTab('lyrics'); setNpoOpen(true) }}>
          <Icon name="lyrics" /><span>{t('shell.lyrics')}</span>
        </button>
        <button type="button" className="pbar-x" aria-pressed={queueOpen} onClick={() => setQueueOpen(v => !v)}>
          <Icon name="queue" /><span>{t('shell.queue')}</span>
        </button>
        <IconButton icon="sound" label={t('shell.bg_sounds')} pressed={bg.isPlaying} onClick={e => setSounds(e.currentTarget)} />
        <Sheet open={!!sounds} onClose={() => setSounds(null)} anchor={sounds} label={t('settings.bg')}>
          <h2 className="app-sheet-title">{t('settings.bg')}</h2>
          <BgSoundsList />
        </Sheet>
      </div>
    </footer>
  )
}
