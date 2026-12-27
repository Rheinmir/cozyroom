import { useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FAVORITES, usePlaylistActions, usePlaylists } from '../music/playlists'
import { PlaylistPicker } from '../music/PlaylistPicker'
import { Icon, Sheet } from '../ui'
import { burst, pop } from '../ui/motion'
import './FavoritePill.css'

// Re-exported for older imports; the store lives in music/playlists.
export { getLocalPlaylists, saveLocalPlaylists } from '../music/playlists'

type FavoritePillProps = {
  trackId: string
  // 'heart': only the favorite toggle, as a heart button (same Favorites action and state as the star). Default: the full pill.
  variant?: 'pill' | 'heart'
  className?: string
}

/**
 * Star (= the "Favorites" playlist) + an arrow that opens the picker (music/PlaylistPicker). Song rows do not use it
 * (they have the ⋯ menu, music/TrackMenu); it sits once on the player bar, Now Playing and AI answers.
 * Data comes from the ONE shared playlists query (music/playlists): no request of its own (FE-D01/D07).
 */
export default function FavoritePill({ trackId, variant = 'pill', className }: FavoritePillProps) {
  const { t } = useTranslation()
  const { all } = usePlaylists()
  const act = usePlaylistActions()
  const [from, setFrom] = useState<HTMLElement | null>(null)   // the arrow, while the picker is open
  const isStarred = all.some(l => l.name === FAVORITES && l.track_ids.includes(trackId))
  // the heart answers when the song is really in, not when it is asked for: a password may come first (FE-A51)
  const sign = useRef<Element | null>(null)
  useLayoutEffect(() => {
    const heart = sign.current?.querySelector('svg') ?? null
    sign.current = null
    pop(heart)
    if (isStarred) burst(heart)
  }, [isStarred])
  const star = (e: React.MouseEvent) => { e.stopPropagation(); sign.current = e.currentTarget; act.toggleFavorite(all, trackId) }
  const starLabel = isStarred ? t('playlist.remove_star') : t('playlist.add_star')

  if (variant === 'heart') {
    return (
      <>
        <button type="button" className={className} aria-pressed={isStarred} aria-label={starLabel} title={starLabel} onClick={star}>
          <svg viewBox="0 0 24 24" width="22" height="22" fill={isStarred ? '#1b1b1d' : 'none'} stroke="#1b1b1d" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.7a4.3 4.3 0 0 1 7.5 2.6c0 5.6-7.5 10.2-7.5 10.2z" />
          </svg>
        </button>
        {act.sheet}
      </>
    )
  }

  return (
    <>
      <div className="fav-pill">
        <button type="button" className={'fav-star' + (isStarred ? ' fav-star--active' : '')} onClick={star} title={starLabel} aria-label={starLabel} aria-pressed={isStarred}>
          <Icon name={isStarred ? 'heart-filled' : 'heart'} size={16} />
        </button>
        <div className="fav-sep" />
        <button type="button" className="fav-arrow" onClick={e => { e.stopPropagation(); setFrom(e.currentTarget) }} title={t('playlist.add_to_playlist')} aria-label={t('playlist.add_to_playlist')} aria-expanded={!!from}>
          <Icon name="chevron-down" size={12} />
        </button>
      </div>
      <Sheet open={!!from} onClose={() => setFrom(null)} anchor={from} label={t('playlist.add_to_playlist')}>
        <h2 className="app-sheet-title">{t('playlist.add_to_playlist')}</h2>
        <PlaylistPicker trackId={trackId} act={act} />
      </Sheet>
      {act.sheet}
    </>
  )
}
