import { useCallback, useState, type MouseEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { trackArt } from '../api'
import { usePlayer } from '../PlayerContext'
import { useDialogs } from '../DialogContext'
import { paths } from '../routes'
import { Button, Cover, Menu, MenuItem, Segmented, Sheet } from '../ui'
import type { Track } from '../types'
import { FAVORITES, usePlaylistActions, usePlaylists } from './playlists'
import { TrackTitle, langOf, useNames } from './text'
import type { OfflineCtl } from './useOffline'
import './TrackMenu.css'

/**
 * The ONE "⋯" menu of a song row, shared by every list (one instance per page, never one per row:
 * FE-D07). `open(track, event)` from TrackRow's onMore; render `element` once in the page.
 * Pass `offline` where songs can be kept for offline listening (playlist pages).
 */
export function useTrackMenu(offline?: OfflineCtl) {
  const [st, setSt] = useState<{ track: Track; anchor: HTMLElement | null } | null>(null)
  const open = useCallback((track: Track, e?: MouseEvent<HTMLElement>) => setSt({ track, anchor: e?.currentTarget ?? null }), [])
  const close = useCallback(() => setSt(null), [])
  const element = st ? <TrackMenu key={st.track.id} track={st.track} anchor={st.anchor} onClose={close} offline={offline} /> : null
  return { open, openId: st?.track.id ?? null, element }
}

function TrackMenu({ track, anchor, onClose, offline }: { track: Track; anchor: HTMLElement | null; onClose: () => void; offline?: OfflineCtl }) {
  const { t } = useTranslation()
  const names = useNames()
  const navigate = useNavigate()
  const { playNext } = usePlayer()
  const { toast } = useDialogs()
  const { all } = usePlaylists()
  const act = usePlaylistActions()
  const [view, setView] = useState<'main' | 'lists'>('main')
  const [name, setName] = useState('')
  const [shared, setShared] = useState<'local' | 'shared'>('local')
  const isYt = track.album_id?.startsWith('yt:')
  const starred = all.some(l => l.name === FAVORITES && l.track_ids.includes(track.id))
  const go = (to: string) => { onClose(); navigate(to) }

  const header = (
    <div className="mu-menu-head">
      <Cover src={trackArt(track, 120)} seed={track.album_id || track.id} label={track.title} size={52} />
      <span className="mu-menu-head-txt">
        <span className="mu-menu-head-title"><TrackTitle title={track.title} /></span>
        <span className="mu-menu-head-sub">{names.artist(track.artist_name)}</span>
      </span>
    </div>
  )

  return (
    <>
      <Sheet open onClose={onClose} label={t('music.menu_for', { title: names.title(track.title) })} header={header} cancelLabel={t('ui.close')} anchor={anchor} className="mu-menu">
        {view === 'main' ? (
          <Menu label={t('music.menu_for', { title: names.title(track.title) })}>
            <MenuItem icon="play-next" onSelect={() => { playNext(track); toast(t('music.queued', { title: names.title(track.title) }), 'success'); onClose() }}>{t('music.play_next')}</MenuItem>
            <MenuItem icon={starred ? 'heart-filled' : 'heart'} checked={starred} onSelect={() => act.toggleFavorite(all, track.id)}>{t('playlist.favorite')}</MenuItem>
            <MenuItem icon="plus" onSelect={() => setView('lists')}>{t('playlist.add_to_playlist')}</MenuItem>
            {!isYt && track.album_id && <MenuItem icon="album" onSelect={() => go(paths.album(track.album_id))}>{t('music.go_album')}</MenuItem>}
            {track.artist_id && <MenuItem icon="artist" onSelect={() => go(paths.artist(track.artist_id!))}>{t('music.go_artist')}</MenuItem>}
            {offline && !isYt && (
              <MenuItem icon={offline.ids.has(track.id) ? 'offline' : 'download'} disabled={offline.busy.has(track.id)} onSelect={() => offline.toggle(track.id)}>
                {offline.busy.has(track.id) ? t('music.offline_busy') : offline.ids.has(track.id) ? t('playlist.offline_remove') : t('playlist.offline_download')}
              </MenuItem>
            )}
          </Menu>
        ) : (
          <div className="mu-menu-lists">
            <Menu label={t('playlist.add_to_playlist')}>
              <MenuItem icon="chevron-left" onSelect={() => setView('main')}>{t('playlist.add_to_playlist')}</MenuItem>
              <div className="mu-menu-scroll">
                {all.filter(l => l.name !== FAVORITES).map(l => {
                  const on = l.track_ids.includes(track.id)
                  return (
                    <MenuItem key={l.id} icon="playlist" checked={on} onSelect={() => act.toggleTrack(l, track.id, !on)}>
                      <span className="mu-menu-pl"><span className="mu-menu-pl-n" lang={langOf(l.name)}>{l.name}</span><span className="mu-menu-kind">{l.is_local ? t('music.kind_local') : t('music.kind_shared')}</span></span>
                    </MenuItem>
                  )
                })}
                {!all.some(l => l.name !== FAVORITES) && <p className="mu-menu-empty">{t('playlist.no_playlists')}</p>}
              </div>
            </Menu>
            <form className="mu-menu-new" onSubmit={async e => { e.preventDefault(); if (await act.create(name, shared === 'shared')) setName('') }}>
              <input className="mu-field" type="text" value={name} onChange={e => setName(e.target.value)} placeholder={t('music.new_playlist')} aria-label={t('music.new_playlist')} />
              <div className="mu-menu-new-row">
                <Segmented
                  label={t('music.kind')} value={shared} onChange={setShared}
                  options={[{ value: 'local', label: t('music.kind_local') }, { value: 'shared', label: t('music.kind_shared') }]}
                />
                <Button variant="solid" type="submit" icon="plus" disabled={!name.trim()}>{t('playlist.create_btn')}</Button>
              </div>
            </form>
          </div>
        )}
      </Sheet>
      {act.sheet}
    </>
  )
}
