import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { fetchAlbums, fetchArtists, fetchTracks, isNotFound } from '../api'
import { usePlayer } from '../PlayerContext'
import { Button, Cover, EmptyState, Skeleton, useCoverTone } from '../ui'
import { useDesktop } from '../shell/useDesktop'
import { Hero } from '../music/Hero'
import { langOf, shuffled, useNames } from '../music/text'
import { AlbumTile, SectionHead, TileSkeleton } from '../music/tiles'
import type { Track } from '../types'

// Nghệ sĩ: portrait header in the colour of the artist's first album cover, Play / Shuffle everything by
// the artist (the album track lists are fetched when tapped, the same GETs as opening each album), then
// the albums.
export default function ArtistPage() {
  const { t } = useTranslation()
  const names = useNames()
  const desktop = useDesktop()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { play } = usePlayer()
  const { id = '' } = useParams<{ id: string }>()
  const { data: albumsData, isLoading, isError, error, refetch } = useQuery({ queryKey: ['albums', id], queryFn: () => fetchAlbums(id), staleTime: 5 * 60_000 })
  // the API answers null, not [], for an artist with no album of their own (e.g. only featured on others' tracks)
  const albums = albumsData ?? []
  // name/picture when the artist has no album: the artists list, only if it is already cached (no extra GET)
  const { data: artists } = useQuery({ queryKey: ['artists'], queryFn: fetchArtists, enabled: false })
  const known = artists?.find(a => a.id === id)
  const name = names.artist(albums[0]?.artist_name ?? known?.name)
  const image = albums[0]?.artist_image_url ?? known?.image_url
  const tone = useCoverTone(albums.find(a => a.cover_url)?.id ?? null, id)
  const [busy, setBusy] = useState(false)

  const playAll = async (mix: boolean) => {
    setBusy(true)
    try {
      const lists = await Promise.all(albums.map(al => qc.fetchQuery({ queryKey: ['tracks', al.id], queryFn: () => fetchTracks(al.id), staleTime: 5 * 60_000 })))
      const all: Track[] = mix ? shuffled(lists.flat()) : lists.flat()
      if (all.length) play(all[0], all)
    } finally { setBusy(false) }
  }

  if (isError) return (
    <div className="mu-page">
      {isNotFound(error)
        ? <EmptyState icon="artist" title={t('music.not_found')} action={<Button variant="solid" onClick={() => navigate(-1)}>{t('ui.back')}</Button>} />
        : <EmptyState icon="refresh" title={t('music.load_failed')} action={<Button variant="solid" onClick={() => refetch()}>{t('music.retry')}</Button>} />}
    </div>
  )

  return (
    <div className="mu-page">
      <Hero
        round tone={tone} onBack={() => navigate(-1)} label={name}
        cover={isLoading ? <Skeleton shape="circle" className="mu-hero-cover" /> : <Cover src={image} seed={id} label={name} size={desktop ? 232 : 122} round depth eager className="mu-hero-cover" />}
        title={isLoading ? null : name} titleLang={langOf(name)}
        meta={isLoading ? '' : `${t('library.artist')} · ${t('music.n_albums', { n: albums.length })}`}
        actions={<>
          <Button variant="solid" icon="play" disabled={!albums.length || busy} onClick={() => playAll(false)}>{t('tracks.play_all')}</Button>
          <Button variant="soft" icon="shuffle" disabled={!albums.length || busy} onClick={() => playAll(true)} aria-label={t('music.shuffle_artist')} className="mu-hero-icon-only">{t('tracks.shuffle')}</Button>
        </>}
      />
      <section className="mu-sec" aria-labelledby="ar-albums">
        <SectionHead id="ar-albums" title={t('search.albums')} />
        {isLoading ? (
          <div className="mu-grid" aria-hidden="true">
            {Array.from({ length: 4 }, (_, i) => <TileSkeleton key={i} />)}
          </div>
        ) : albums.length ? (
          <div className="mu-grid">{albums.map(al => <AlbumTile key={al.id} al={al} sub={al.year > 1 ? al.year : '\u00a0'} />)}</div>
        ) : <EmptyState icon="album" title={t('music.no_albums')} />}
      </section>
    </div>
  )
}
