import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { fetchAlbums, fetchArtists, fetchPlayStats, fetchStats } from '../api'
import { usePlayer } from '../PlayerContext'
import { ROUTES } from '../routes'
import { Button, EmptyState, PageHeader, Skeleton } from '../ui'
import { hashString } from '../ui/coverColor'
import { useDesktop, useWide } from '../shell/useDesktop'
import { usePlaylists } from '../music/playlists'
import { AlbumTile, ArtistBubble, PlaylistTile, SectionHead, TileSkeleton } from '../music/tiles'
import { useWidth } from '../music/useWindowed'
import { ResumeCard } from '../music/ResumeCard'
import type { Album, Artist } from '../types'

// Thư viện (/music): the library at a glance for one thumb. "Nghe tiếp" (only when something is loaded),
// then the artists and albums the family actually plays (last 90 days), topped up with a selection that
// changes once a day so the rest of the library comes back into view, and the playlists. Each section has
// "Xem tất cả" to the full windowed list.
const day = () => new Date().toISOString().slice(0, 10)
/** Stable for a day, different tomorrow. */
const rotate = <T extends { id: string }>(l: T[]) => { const d = day(); return [...l].sort((a, b) => hashString(a.id + d) - hashString(b.id + d)) }
const norm = (s?: string) => (s ?? '').trim().toLowerCase()

export default function LibraryPage() {
  const { t, i18n } = useTranslation()
  const desktop = useDesktop()
  const { track } = usePlayer()
  const { data: stats } = useQuery({ queryKey: ['stats'], queryFn: fetchStats, staleTime: 5 * 60_000 })
  const { data: artists, isError: artistsFailed, refetch: refetchArtists } = useQuery({ queryKey: ['artists'], queryFn: fetchArtists, staleTime: 5 * 60_000 })
  const { data: albums, isError: albumsFailed, refetch: refetchAlbums } = useQuery({ queryKey: ['albums', 'all'], queryFn: () => fetchAlbums(), staleTime: 5 * 60_000 })
  // the tunnel is down: a readable message with a retry, never skeletons that wait forever
  const failed = (artistsFailed && !artists) || (albumsFailed && !albums)
  // same key as Khám phá: one request serves both
  const { data: plays, isLoading: playsLoading } = useQuery({ queryKey: ['stats', 'plays', 90], queryFn: () => fetchPlayStats(90), staleTime: 5 * 60_000 })
  const { all: playlists, isLoading: plLoading } = usePlaylists()
  const big = useWide()
  const [gridRef, gridW] = useWidth<HTMLDivElement>()
  // desktop: two full rows, whatever the width (tile + gap as in music.css .mu-grid)
  const nAlbums = desktop ? 2 * Math.max(3, Math.floor(((gridW || 1088) + 22) / ((big ? 200 : 160) + 22))) : 6
  const nArtists = big ? 20 : 14

  const topArtists = useMemo<Artist[]>(() => {
    if (!artists || playsLoading) return []   // one fill, not a reshuffle when the play counts arrive
    const byName = new Map(artists.map(a => [norm(a.name), a]))
    const out = new Map<string, Artist>()
    for (const p of plays?.top ?? []) {
      for (const n of [p.artist_name, ...(p.artist_name ?? '').split(/,\s*/)]) { const a = byName.get(norm(n)); if (a) { out.set(a.id, a); break } }
    }
    for (const a of rotate(artists.filter(a => a.image_url))) { if (out.size >= nArtists) break; out.set(a.id, a) }
    return [...out.values()]
  }, [artists, plays, playsLoading, nArtists])

  const topAlbums = useMemo<Album[]>(() => {
    if (!albums || playsLoading) return []
    const byKey = new Map(albums.map(a => [norm(a.title) + '|' + norm(a.artist_name), a]))
    const byTitle = new Map(albums.map(a => [norm(a.title), a]))
    const out = new Map<string, Album>()
    for (const p of plays?.top ?? []) { const a = byKey.get(norm(p.album_title) + '|' + norm(p.artist_name)) ?? byTitle.get(norm(p.album_title)); if (a) out.set(a.id, a) }
    for (const a of rotate(albums.filter(a => a.cover_url))) { if (out.size >= nAlbums) break; out.set(a.id, a) }
    return [...out.values()].slice(0, nAlbums)
  }, [albums, plays, playsLoading, nAlbums])

  const nf = new Intl.NumberFormat(i18n.language === 'en' ? 'en' : 'vi')
  return (
    <div className="mu-page lib">
      <PageHeader
        title={t('shell.library')}
        sub={stats ? t('home.stats', { artists: nf.format(stats.artists), albums: nf.format(stats.albums), tracks: nf.format(stats.tracks) }) : '\u00a0'}
      />
      {track && <ResumeCard />}
      {failed && (
        <EmptyState icon="refresh" title={t('music.load_failed')}
          action={<Button variant="solid" onClick={() => { refetchArtists(); refetchAlbums() }}>{t('music.retry')}</Button>} />
      )}

      <section className="mu-sec" aria-labelledby="lib-artists">
        <SectionHead id="lib-artists" title={t('nav.artists')} to={ROUTES.artists} />
        <div className="mu-art-row">
          {topArtists.length ? topArtists.map(a => <ArtistBubble key={a.id} a={a} />)
            : artistsFailed ? null : Array.from({ length: 5 }, (_, i) => <span key={i} className="mu-art" aria-hidden="true"><Skeleton shape="circle" className="mu-art-sk" /><span className="mu-art-n"><Skeleton width={60} /></span></span>)}
        </div>
      </section>

      <section className="mu-sec" aria-labelledby="lib-albums">
        <SectionHead id="lib-albums" title={t('search.albums')} to={ROUTES.albums} />
        <div className="mu-grid lib-albums" ref={gridRef}>
          {topAlbums.length ? topAlbums.map(al => <AlbumTile key={al.id} al={al} />)
            : albumsFailed ? null : Array.from({ length: nAlbums }, (_, i) => <TileSkeleton key={i} />)}
        </div>
      </section>

      <section className="mu-sec" aria-labelledby="lib-playlists">
        <SectionHead id="lib-playlists" title={t('shell.playlists')} to={ROUTES.playlists} />
        {plLoading && !playlists.length ? <div className="mu-hrow" aria-hidden="true">{Array.from({ length: 4 }, (_, i) => <TileSkeleton key={i} />)}</div> : playlists.length ? (
          <div className="mu-hrow">{playlists.map(pl => <PlaylistTile key={pl.id} pl={pl} local={pl.is_local} to={`${ROUTES.playlists}?id=${encodeURIComponent(pl.id)}`} />)}</div>
        ) : <p className="mu-note">{t('playlist.no_playlists_yet')}</p>}
      </section>
    </div>
  )
}
