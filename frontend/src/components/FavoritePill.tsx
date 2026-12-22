import { useState, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useFlipUp } from '../useFlipPosition'
import { FAVORITES, usePlaylistActions, usePlaylists } from '../music/playlists'
import { fold } from '../music/text'
import { Icon } from '../ui'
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
 * Star (= the "Favorites" playlist) + a dropdown to add the track to any playlist. Song rows do not use it
 * (they have the ⋯ menu, music/TrackMenu); it sits once on the player bar, Now Playing and AI answers.
 * Data comes from the ONE shared playlists query (music/playlists): no request of its own (FE-D01/D07).
 */
export default function FavoritePill({ trackId, variant = 'pill', className }: FavoritePillProps) {
  const { t } = useTranslation()
  const { all } = usePlaylists()
  const act = usePlaylistActions()
  const [isOpen, setIsOpen] = useState(false)
  const [newName, setNewName] = useState('')
  const [isPerm, setIsPerm] = useState(false)
  const [creating, setCreating] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const pillRef = useRef<HTMLDivElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const flipUp = useFlipUp(pillRef, menuRef, isOpen)

  // Close on a click outside — listen only while open
  useEffect(() => {
    if (!isOpen) return
    const away = (e: MouseEvent) => { if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setIsOpen(false) }
    document.addEventListener('mousedown', away)
    return () => document.removeEventListener('mousedown', away)
  }, [isOpen])

  const query = fold(newName.trim())
  const shownLists = query ? all.filter(l => fold(l.name).includes(query)) : all
  const isStarred = all.some(l => l.name === FAVORITES && l.track_ids.includes(trackId))
  const star = (e: React.MouseEvent) => { e.stopPropagation(); act.toggleFavorite(all, trackId) }
  const create = async () => {
    setCreating(true)
    if (await act.create(newName, isPerm)) setNewName('')
    setCreating(false)
  }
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
    <div className="fav-pill-wrapper" style={{ display: 'inline-block' }} ref={dropdownRef}>
      <div className="fav-pill" ref={pillRef} onClick={e => e.stopPropagation()}>
        <button className={'fav-star' + (isStarred ? ' fav-star--active' : '')} onClick={star} title={starLabel} aria-label={starLabel} aria-pressed={isStarred}>
          <Icon name={isStarred ? 'heart-filled' : 'heart'} size={16} />
        </button>
        <div className="fav-sep" />
        <button className="fav-arrow" onClick={e => { e.stopPropagation(); setIsOpen(!isOpen) }} title={t('playlist.add_to_playlist')} aria-label={t('playlist.add_to_playlist')} aria-expanded={isOpen}>
          <Icon name="chevron-down" size={12} />
        </button>

        {isOpen && (
          <div className={'fav-dropdown' + (flipUp ? ' fav-dropdown--up' : '')} ref={menuRef}>
            <div className="dropdown-header">{t('playlist.my_playlists')}</div>
            <div className="dropdown-list">
              {shownLists.length === 0 ? (
                <div style={{ padding: '8px 12px', fontSize: 12, color: 'var(--c-ink-2)' }}>{query ? t('playlist.no_match') : t('playlist.no_playlists')}</div>
              ) : shownLists.map(list => {
                const inList = list.track_ids.includes(trackId)
                return (
                  <label key={list.id} className="dropdown-item" onClick={e => e.stopPropagation()}>
                    <input type="checkbox" checked={inList} onChange={() => act.toggleTrack(list, trackId, !inList)} />
                    <span>{list.name}</span>
                    <span className="dropdown-item-type">{list.is_local ? t('music.kind_local') : t('music.kind_shared')}</span>
                  </label>
                )
              })}
            </div>
            <div className="dropdown-create-form" onClick={e => e.stopPropagation()}>
              <input
                className="dropdown-input" type="text" placeholder={t('music.new_playlist')} aria-label={t('music.new_playlist')} value={newName}
                onChange={e => setNewName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') create() }}
              />
              <div className="dropdown-type-toggle">
                <button type="button" className={'dropdown-type-btn' + (!isPerm ? ' dropdown-type-btn--active' : '')} onClick={() => setIsPerm(false)}>{t('music.kind_local')}</button>
                <button type="button" className={'dropdown-type-btn' + (isPerm ? ' dropdown-type-btn--active' : '')} onClick={() => setIsPerm(true)}>{t('music.kind_shared')}</button>
              </div>
              <button type="button" className="dropdown-create-btn" onClick={create} disabled={creating || !newName.trim()}>
                {creating ? t('ui.loading') : t('playlist.create_btn')}
              </button>
            </div>
          </div>
        )}
      </div>
      {act.sheet}
    </div>
  )
}
