import { useMemo } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { fetchAlbum, fetchTracks, isNotFound } from '../api'
import { usePlayer } from '../PlayerContext'
import { paths } from '../routes'
import { Button, Cover, EmptyState, Icon, Skeleton, SkeletonRows, TrackRow, useCoverTone } from '../ui'
import { useDesktop } from '../shell/useDesktop'
import { TrackTitle, langOf, mmss, shuffled, useNames, useTotal } from '../music/text'
import { useTrackMenu } from '../music/TrackMenu'
import { Hero } from '../music/Hero'
import { openedFrom, placeOf } from '../ui/motion'
import type { Track } from '../types'

// Album: a header in the album's own colour (cover tone, capped per theme so text stays AA; designed tile
// and hash colour when there is no cover), Play + Shuffle, then the songs with one ⋯ menu each.
export default function AlbumPage() {
  const { t } = useTranslation()
  const names = useNames()
  const total = useTotal()
  const desktop = useDesktop()
  const { id = '' } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { play, track: current, isPlaying } = usePlayer()
  const menu = useTrackMenu()
  const { data: tracks = [], isLoading, refetch: refetchTracks } = useQuery({ queryKey: ['tracks', id], queryFn: () => fetchTracks(id), staleTime: 5 * 60_000 })
  const { data: album, isError, error, refetch } = useQuery({ queryKey: ['album', id], queryFn: () => fetchAlbum(id), staleTime: 5 * 60_000 })
  const card = useMemo(() => openedFrom(placeOf(paths.album(id)))?.src, [id])   // the picture of the card just pressed stands in
  const tone = useCoverTone(album?.cover_url ? id : null, id)

  if (isError && !tracks.length) {
    // 404 = the album is gone; anything else (tunnel down, 5xx) is worth a retry, not a "not found"
    return isNotFound(error)
      ? <div className="mu-page"><EmptyState icon="album" title={t('music.not_found')} action={<Button variant="solid" onClick={() => navigate(-1)}>{t('ui.back')}</Button>} /></div>
      : <div className="mu-page"><EmptyState icon="refresh" title={t('music.load_failed')} action={<Button variant="solid" onClick={() => { refetch(); refetchTracks() }}>{t('music.retry')}</Button>} /></div>
  }
  const title = album ? names.album(album.title) : ''
  const secs = tracks.reduce((n, x) => n + (x.duration_s || 0), 0)
  const meta = [t('library.album'), album?.year && album.year > 1 ? album.year : null, t('library.tracks_count', { n: tracks.length }), secs ? total(secs) : null].filter(Boolean).join(' · ')
  const playAll = (l: Track[]) => { if (l.length) play(l[0], l) }

  return (
    <div className="mu-page">
      <Hero
        tone={tone} onBack={() => navigate(-1)} label={title || t('library.album')}
        chip={album?.artist_id ? (
          <Link to={paths.artist(album.artist_id)} className="mu-hero-chip" aria-label={t('music.see_artist', { name: names.artist(album.artist_name) })}>
            <span lang={langOf(album.artist_name)}>{names.artist(album.artist_name)}</span><Icon name="chevron-right" />
          </Link>
        ) : undefined}
        cover={album || card
          ? <Cover src={album ? album.cover_url : card} under={card} seed={id} label={title} size={desktop ? 232 : 122} depth eager className="mu-hero-cover" />
          : <Skeleton shape="block" className="mu-hero-cover" />}
        title={album ? title : null} titleLang={langOf(title)} meta={album ? meta : ''}
        actions={<>
          <Button variant="solid" icon="play" disabled={!tracks.length} onClick={() => playAll(tracks)}>{t('tracks.play_all')}</Button>
          <Button variant="soft" icon="shuffle" disabled={!tracks.length} onClick={() => playAll(shuffled(tracks))} aria-label={t('music.shuffle_album')} className="mu-hero-icon-only">{t('tracks.shuffle')}</Button>
        </>}
      />

      {isLoading ? <SkeletonRows count={8} /> : !tracks.length ? (
        <EmptyState icon="music" title={t('playlist.no_tracks')} />
      ) : (
        <div className="mu-cols">
          {tracks.map((x, i) => (
            <TrackRow
              key={x.id}
              trackId={x.id}
              title={<TrackTitle title={x.title} />}
              sub={names.artist(x.artist_name)}
              subTail={x.duration_s ? mmss(x.duration_s) : undefined}
              lead={current?.id === x.id ? '' : x.track_num > 0 ? x.track_num : i + 1}
              cols={<span className="ui-row-col ui-row-col--num">{x.duration_s ? mmss(x.duration_s) : ''}</span>}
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
    </div>
  )
}
