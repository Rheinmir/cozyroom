import { useRef, useState, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '../ui'
import { FAVORITES, usePlaylists, type AnyPlaylist, type usePlaylistActions } from './playlists'
import { PlaylistCover } from './tiles'
import { fold, langOf } from './text'
import './PlaylistPicker.css'

/**
 * Puts one song into playlists: a list to tick, and one field that finds a list or names a new one. The new one gets the
 * song at once. Used by the player bar's arrow and by the ⋯ menu of a song; stands inside a ui Sheet. FE-A41.
 */
export function PlaylistPicker({ trackId, act }: { trackId: string; act: ReturnType<typeof usePlaylistActions> }) {
  const { t } = useTranslation()
  const { all } = usePlaylists()
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const field = useRef<HTMLInputElement>(null)
  // the lists that have the song come first, then Favorites; a tick does not make its row jump
  const first = useRef<Set<string>>()
  if (!first.current && all.length) first.current = new Set(all.filter(l => l.track_ids.includes(trackId)).map(l => l.id))
  const rank = (l: AnyPlaylist) => first.current?.has(l.id) ? 0 : l.name === FAVORITES ? 1 : 2
  const called = (l: AnyPlaylist) => l.name === FAVORITES ? t('playlist.favorite') : l.name
  const q = fold(name.trim())
  const shown = all.filter(l => !q || fold(called(l)).includes(q) || fold(l.name).includes(q)).sort((a, b) => rank(a) - rank(b))
  const isNew = !!q && !all.some(l => fold(called(l)) === q || fold(l.name) === q)
  const create = async (shared: boolean) => {
    if (busy) return
    setBusy(true)
    if (await act.create(name, shared, trackId)) setName('')
    setBusy(false)
  }
  const type = (e: KeyboardEvent) => { if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey && e.target !== field.current) field.current?.focus() }   // a letter typed on the list goes to the field

  return (
    <div className="plp" onKeyDown={type}>
      <div className="plp-list" role="menu" aria-label={t('playlist.add_to_playlist')}>
        {shown.map(l => {
          const on = l.track_ids.includes(trackId)
          return (
            <button key={l.id} type="button" className="plp-row" role="menuitemcheckbox" aria-checked={on} title={called(l)} onClick={() => act.toggleTrack(l, trackId, !on)}>
              <span className="plp-cv">{l.name === FAVORITES ? <Icon name="heart-filled" /> : <PlaylistCover pl={l} size={40} />}</span>
              <span className="plp-t"><b lang={langOf(called(l))}>{called(l)}</b><span>{t('library.tracks_count', { n: l.track_ids.length })}{l.is_local && ` · ${t('music.kind_local')}`}</span></span>
              <span className="plp-mark" aria-hidden="true">{on && <Icon name="check" />}</span>
            </button>
          )
        })}
        {!all.length && !q && <p className="plp-none">{t('playlist.no_playlists')}</p>}
        {isNew && [true, false].map(shared => (
          <button key={String(shared)} type="button" className="plp-row" role="menuitem" disabled={busy} onClick={() => create(shared)}>
            <span className="plp-cv"><Icon name="plus" /></span>
            <span className="plp-t"><b>{t('playlist.create_named', { name: name.trim() })}</b><span>{t(shared ? 'playlist.for_all' : 'playlist.for_device')}</span></span>
          </button>
        ))}
      </div>
      <form className="plp-find" onSubmit={e => { e.preventDefault(); if (isNew) create(true); else if (q && shown.length === 1) act.toggleTrack(shown[0], trackId, !shown[0].track_ids.includes(trackId)) }}>
        <Icon name="search" />
        <input ref={field} type="text" value={name} onChange={e => setName(e.target.value)} placeholder={t('playlist.find_or_new')} aria-label={t('playlist.find_or_new')} enterKeyHint="done" autoComplete="off" />
      </form>
    </div>
  )
}
