import { useMemo, type CSSProperties } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { fetchPlayStats, fetchAlbums, fetchArtists, fetchTracks, fetchSmartQueue, fetchStats, trackArt } from '../api'
import type { Album, Track } from '../types'
import { usePlayer } from '../PlayerContext'
import { paths, ROUTES } from '../routes'
import { Button, Cover, EmptyState, Icon, PageHeader, Skeleton, SkeletonRows, TrackRow, coverToneStyle, useCoverTone } from '../ui'
import { useWide } from '../shell/useDesktop'
import { AlbumTile, ArtistBubble, SectionHead, TileSkeleton } from '../music/tiles'
import { TrackTitle, langOf, useNames } from '../music/text'
import { useTrackMenu } from '../music/TrackMenu'
import './DiscoverPage.css'

// Fisher-Yates, seeded off the array length + a rotating salt so the mix is
// fresh-ish per mount but stable across a render pass (not re-shuffled on every
// re-render, which would make rows jump around).
function shuffle<T>(arr: T[], salt: number): T[] {
  const a = [...arr]
  let seed = a.length * 2654435761 + salt
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff }
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1));[a[i], a[j]] = [a[j], a[i]] }
  return a
}

/** A featured album in its own cover colour (text contrast proven by coverColor.check.ts). */
function HeroCard({ al }: { al: Album }) {
  const names = useNames()
  const tone = useCoverTone(al.cover_url ? al.id : null, al.id)
  const title = names.album(al.title)
  return (
    <Link to={paths.album(al.id)} className="dc-hero-card ui-tone" style={coverToneStyle(tone) as CSSProperties}>
      <Cover src={al.cover_url} seed={al.id} label={title} size={112} className="dc-hero-cover" eager />
      <span className="dc-hero-txt">
        <span className="dc-hero-t" lang={langOf(title)}>{title}</span>
        <span className="dc-hero-a u-muted">{names.artist(al.artist_name)}</span>
      </span>
      <Icon name="chevron-right" className="dc-hero-go" />
    </Link>
  )
}

/** Songs to try: rows with the ONE ⋯ menu; a tap plays the song with the rest of the list queued. */
function TrackSection({ id, title, tracks, loading }: { id: string; title: string; tracks: Track[]; loading?: boolean }) {
  const { t } = useTranslation()
  const names = useNames()
  const { play, track: current, isPlaying } = usePlayer()
  const menu = useTrackMenu()
  if (!loading && !tracks.length) return null
  return (
    <section className="mu-sec" aria-labelledby={id}>
      <div className="mu-sec-h">
        <h2 id={id} className="ui-h2" lang={langOf(title)}>{title}</h2>
        {!loading && <Button variant="soft" icon="play" onClick={() => play(tracks[0], tracks)} className="dc-play">{t('discover.play_all')}</Button>}
      </div>
      {loading ? <SkeletonRows count={6} /> : (
        <div className="dc-rows">
          {tracks.map((x, i) => (
            <TrackRow
              key={x.id + i}
              trackId={x.id}
              title={<TrackTitle title={x.title} />}
              sub={names.artist(x.artist_name)}
              lead={<Cover src={trackArt(x, 96)} seed={x.album_id || x.id} label={x.title} size={48} />}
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
    </section>
  )
}

// "Khám phá" — a discovery landing page. The centrepiece is an algorithmic mix
// (mostly tracks the listener has NOT been playing, sprinkled with a few
// familiar ones) plus a song-analysis row from the smart-queue engine — not
// just a "most played" list. Each part shows as soon as its own data arrives.
export default function DiscoverPage() {
  const { t, i18n } = useTranslation()
  const { data: stats, isError: statsFailed } = useQuery({ queryKey: ['stats'], queryFn: fetchStats, staleTime: 5 * 60_000 })
  const { data: playStats, isLoading: playsLoading } = useQuery({ queryKey: ['stats', 'plays', 90], queryFn: () => fetchPlayStats(90), staleTime: 5 * 60_000 })
  const { data: allTracks = [], isLoading, isError: tracksFailed, refetch: refetchTracks } = useQuery({ queryKey: ['tracks', 'all'], queryFn: () => fetchTracks(''), staleTime: 5 * 60_000 })
  const { data: albums = [], isLoading: albumsLoading } = useQuery({ queryKey: ['albums', 'all'], queryFn: () => fetchAlbums(), staleTime: 5 * 60_000 })
  const { data: artists = [], isLoading: artistsLoading } = useQuery({ queryKey: ['artists'], queryFn: fetchArtists, staleTime: 5 * 60_000 })

  const top = playStats?.top ?? []
  const seed = top[0]
  const { data: smart = [], isLoading: smartLoading } = useQuery({
    queryKey: ['smart-queue', seed?.id],
    queryFn: () => fetchSmartQueue(seed!.id),
    enabled: !!seed?.id,
    staleTime: 5 * 60_000,
  })

  // The discovery mix: unplayed tracks shuffled, with a few familiar ones
  // sprinkled in so it feels grounded, not random noise.
  const discovery = useMemo(() => {
    if (!allTracks.length) return []
    const topIds = new Set(top.map(x => x.id))
    const familiar = allTracks.filter(x => topIds.has(x.id))
    const fresh = shuffle(allTracks.filter(x => !topIds.has(x.id)), top.length)
    const mix: Track[] = []
    let fi = 0
    fresh.slice(0, 12).forEach((tk, i) => {
      mix.push(tk)
      if ((i + 1) % 4 === 0 && fi < familiar.length && fi < 3) mix.push(familiar[fi++])
    })
    return mix.slice(0, 12)   // 12 fills whole rows at 2, 3 and 4 columns
  }, [allTracks, top])

  const nHero = useWide() ? 4 : 3   // one row (DiscoverPage.css)
  const hero = albums.slice(0, nHero)
  const shelfAlbums = albums.slice(nHero, nHero + 18)
  const shelfArtists = artists.slice(0, 18)
  const smartPending = playsLoading || (!!seed && smartLoading)
  const nf = new Intl.NumberFormat(i18n.language === 'en' ? 'en' : 'vi')

  return (
    <div className="mu-page dc">
      <PageHeader title={t('nav.discover')} />
      {/* the library at a glance; each figure opens its full list */}
      <nav className="dc-stats" aria-label={t('discover.library_links')}>
        {stats ? <>
          <Link to={ROUTES.artists} className="dc-stat">{t('discover.n_artists', { n: nf.format(stats.artists) })}</Link>
          <Link to={ROUTES.albums} className="dc-stat">{t('discover.n_albums', { n: nf.format(stats.albums) })}</Link>
          <Link to={ROUTES.tracks} className="dc-stat">{t('discover.n_tracks', { n: nf.format(stats.tracks) })}</Link>
        </> : statsFailed ? null : <><Skeleton width={110} height={44} /><Skeleton width={100} height={44} /><Skeleton width={90} height={44} /></>}
      </nav>

      <div className="dc-hero" aria-label={t('discover.featured')} role="group">
        {albumsLoading ? Array.from({ length: nHero }, (_, i) => <Skeleton key={i} shape="block" className="dc-hero-sk" />)
          : hero.map(al => <HeroCard key={al.id} al={al} />)}
      </div>

      {/* the tunnel is down: say so with a retry instead of an empty page */}
      {tracksFailed && !allTracks.length && (
        <EmptyState icon="refresh" title={t('music.load_failed')} action={<Button variant="solid" onClick={() => refetchTracks()}>{t('music.retry')}</Button>} />
      )}
      <TrackSection id="dc-mix" title={t('discover.for_you')} tracks={discovery} loading={isLoading} />

      {(smartPending || smart.length > 0) && (
        <TrackSection id="dc-smart" title={seed ? t('discover.from_seed', { title: seed.title }) : t('discover.for_you')} tracks={smart.slice(0, 12)} loading={smartPending} />
      )}

      {(albumsLoading || shelfAlbums.length > 0) && (
        <section className="mu-sec" aria-labelledby="dc-albums">
          <SectionHead id="dc-albums" title={t('search.albums')} to={ROUTES.albums} />
          <div className="mu-hrow">
            {albumsLoading ? Array.from({ length: 6 }, (_, i) => <TileSkeleton key={i} />) : shelfAlbums.map(al => <AlbumTile key={al.id} al={al} />)}
          </div>
        </section>
      )}

      {(artistsLoading || shelfArtists.length > 0) && (
        <section className="mu-sec" aria-labelledby="dc-artists">
          <SectionHead id="dc-artists" title={t('nav.artists')} to={ROUTES.artists} />
          <div className="mu-art-row">
            {artistsLoading
              ? Array.from({ length: 6 }, (_, i) => <span key={i} className="mu-art" aria-hidden="true"><Skeleton shape="circle" className="mu-art-sk" /></span>)
              : shelfArtists.map(a => <ArtistBubble key={a.id} a={a} />)}
          </div>
        </section>
      )}
    </div>
  )
}
