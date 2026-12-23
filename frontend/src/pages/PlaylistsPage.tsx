import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { fetchPlaylistTracks, fetchTracks, trackArt } from '../api'
import { usePlayer } from '../PlayerContext'
import { useDialogs } from '../DialogContext'
import { ROUTES } from '../routes'
import { Button, Cover, EmptyState, Icon, IconButton, Menu, MenuItem, PageHeader, Sheet, Skeleton, SkeletonRows, TrackRow, useCoverTone } from '../ui'
import { Hero } from '../music/Hero'
import { usePlaylistActions, usePlaylists, type AnyPlaylist } from '../music/playlists'
import { TrackTitle, langOf, mmss, shuffled, useNames, useTotal } from '../music/text'
import { PlaylistCover, PlaylistTile, TileSkeleton } from '../music/tiles'
import { useTrackMenu } from '../music/TrackMenu'
import { useOffline } from '../music/useOffline'
import type { Track } from '../types'

// Playlists (/music/playlists, one playlist at ?id=). Lists on this device and shared lists (owner
// password to change those) come from ONE shared query (music/playlists). A playlist's songs can be kept
// for offline listening from each row's ⋯ menu.
export default function PlaylistsPage() {
  const [params] = useSearchParams()
  const id = params.get('id')
  const { all, isLoading } = usePlaylists()
  const pl = id ? all.find(l => l.id === id) : undefined
  if (id && pl) return <PlaylistDetail key={pl.id} pl={pl} />
  if (id && isLoading) return <div className="mu-page"><SkeletonRows count={8} /></div>
  return <PlaylistList lists={all} loading={isLoading} />
}

function PlaylistList({ lists, loading }: { lists: AnyPlaylist[]; loading: boolean }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  return (
    <div className="mu-page">
      <PageHeader title={t('shell.playlists')} count={lists.length || undefined} onBack={() => navigate(ROUTES.music)} backLabel={t('shell.library')} />
      {loading && !lists.length ? (
        <div className="mu-grid" aria-hidden="true">
          {Array.from({ length: 4 }, (_, i) => <TileSkeleton key={i} />)}
        </div>
      ) : lists.length ? (
        <div className="mu-grid">
          {lists.map(pl => <PlaylistTile key={pl.id} pl={pl} local={pl.is_local} to={`${ROUTES.playlists}?id=${encodeURIComponent(pl.id)}`} />)}
        </div>
      ) : <EmptyState icon="playlist" title={t('playlist.no_playlists')}>{t('music.playlists_hint')}</EmptyState>}
    </div>
  )
}

function PlaylistDetail({ pl }: { pl: AnyPlaylist }) {
  const { t } = useTranslation()
  const names = useNames()
  const total = useTotal()
  const navigate = useNavigate()
  const { confirm } = useDialogs()
  const { play, track: current, isPlaying } = usePlayer()
  const offline = useOffline()
  const menu = useTrackMenu(offline)
  const act = usePlaylistActions()
  const [more, setMore] = useState<HTMLElement | null>(null)
  const [renaming, setRenaming] = useState(false)
  const [draft, setDraft] = useState(pl.name)

  // shared list: its own tracks endpoint; list on this device: resolved from the whole library (one cached query)
  const perm = useQuery({ queryKey: ['playlist-tracks', pl.id], queryFn: () => fetchPlaylistTracks(pl.id), enabled: !pl.is_local, staleTime: 30_000 })
  const lib = useQuery({ queryKey: ['tracks', 'all'], queryFn: () => fetchTracks(''), enabled: pl.is_local, staleTime: 5 * 60_000 })
  const tracks: Track[] = pl.is_local
    ? pl.track_ids.map(tid => lib.data?.find(x => x.id === tid)).filter((x): x is Track => !!x)
    : perm.data ?? []
  const loading = pl.is_local ? lib.isLoading : perm.isLoading
  const tone = useCoverTone(pl.cover_ids?.[0] || null, pl.id)
  const secs = tracks.reduce((n, x) => n + (x.duration_s || 0), 0)
  const meta = [pl.is_local ? t('music.kind_local') : t('music.kind_shared'), t('library.tracks_count', { n: tracks.length || pl.track_ids.length }), secs ? total(secs) : null].filter(Boolean).join(' · ')
  const playAll = (l: Track[]) => { if (l.length) play(l[0], l) }
  const back = () => navigate(ROUTES.playlists)

  const remove = async () => {
    setMore(null)
    if (!await confirm({ message: t('playlist.delete_confirm'), danger: true, confirmLabel: t('music.delete'), cancelLabel: t('playlist.cancel') })) return
    if (await act.remove(pl)) back()
  }

  return (
    <div className="mu-page">
      <Hero
        tone={tone} onBack={back} label={pl.name}
        cover={<PlaylistCover pl={pl} size={232} className="mu-hero-cover" />}
        title={pl.name} titleLang={langOf(pl.name)} meta={meta}
        actions={<>
          <Button variant="solid" icon="play" disabled={!tracks.length} onClick={() => playAll(tracks)}>{t('tracks.play_all')}</Button>
          <Button variant="soft" icon="shuffle" disabled={!tracks.length} onClick={() => playAll(shuffled(tracks))} aria-label={t('music.shuffle_playlist')} className="mu-hero-icon-only">{t('tracks.shuffle')}</Button>
          <IconButton icon="more" label={t('music.playlist_options')} variant="soft" aria-haspopup="menu" aria-expanded={!!more} onClick={e => setMore(e.currentTarget)} className="pl-more" />
        </>}
      />

      {loading ? <SkeletonRows count={6} /> : !tracks.length ? (
        <EmptyState icon="playlist" title={t('playlist.no_tracks')}>{t('music.playlist_empty_hint')}</EmptyState>
      ) : (
        <div className="mu-cols">
          {tracks.map(x => (
            <TrackRow
              key={x.id}
              trackId={x.id}
              title={<TrackTitle title={x.title} />}
              sub={<>{offline.ids.has(x.id) && <Icon name="offline" className="pl-offline" label={t('music.offline_saved')} />}{names.artist(x.artist_name)}</>}
              subTail={x.duration_s ? mmss(x.duration_s) : undefined}
              lead={<Cover src={trackArt(x, 96)} seed={x.album_id || x.id} label={x.title} size={48} />}
              cols={<>
                <span className="ui-row-col" lang={langOf(x.album_title)}>{names.album(x.album_title)}</span>
                <span className="ui-row-col ui-row-col--num">{x.duration_s ? mmss(x.duration_s) : ''}</span>
              </>}
              playLabel={names.playLabel(x)}
              onPlay={() => play(x, tracks)}
              onMore={e => menu.open(x, e)}
              moreLabel={t('music.more_for', { title: names.title(x.title) })}
              moreOpen={menu.openId === x.id}
              current={current?.id === x.id}
              playing={isPlaying}
            />
          ))}
        </div>
      )}
      {menu.element}

      <Sheet open={!!more} onClose={() => setMore(null)} label={t('music.playlist_options')} anchor={more} cancelLabel={t('ui.close')}>
        <Menu label={t('music.playlist_options')}>
          <MenuItem icon="edit" onSelect={() => { setMore(null); setDraft(pl.name); setRenaming(true) }}>{t('music.rename')}</MenuItem>
          <MenuItem icon="trash" danger onSelect={remove}>{t('playlist.delete')}</MenuItem>
        </Menu>
      </Sheet>
      <Sheet open={renaming} onClose={() => setRenaming(false)} label={t('music.rename')}>
        <form className="mu-pw" onSubmit={e => { e.preventDefault(); setRenaming(false); act.rename(pl, draft) }}>
          <h2 className="mu-pw-title">{t('music.rename')}</h2>
          <input className="mu-field" type="text" value={draft} autoFocus onChange={e => setDraft(e.target.value)} aria-label={t('music.rename')} />
          <div className="mu-pw-act">
            <Button variant="soft" onClick={() => setRenaming(false)}>{t('playlist.cancel')}</Button>
            <Button variant="solid" type="submit" disabled={!draft.trim()}>{t('music.save')}</Button>
          </div>
        </form>
      </Sheet>
      {act.sheet}
    </div>
  )
}
