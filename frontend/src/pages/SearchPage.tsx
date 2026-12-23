import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { usePlayer } from '../PlayerContext'
import { searchYoutube, fetchYouTubeChannel, downloadYoutube, fetchGenres, fetchGenreDetail, trackArt } from '../api'
import type { Artist, Album, Track } from '../types'
import type { YouTubeResult } from '../api'
import { ROUTES, paths } from '../routes'
import { API } from '../endpoints'
import { Button, Chip, Cover, EmptyState, Icon, PageHeader, SkeletonRows, TrackRow } from '../ui'
import { usePlaylists } from '../music/playlists'
import { Hl, TrackTitle, fold, langOf, mmss, useNames } from '../music/text'
import { AlbumTile, LinkRow, PlaylistCover } from '../music/tiles'
import { useTrackMenu } from '../music/TrackMenu'
import './SearchPage.css'

// Tìm kiếm (/music/search?q=). The ONE search field is the shell's (bottom of the screen on the phone,
// top of the sidebar on desktop); this page shows what it finds. Same API calls as before: /search?q=,
// YouTube search, genres. Results grouped Bài hát · Nghệ sĩ · Album · Playlist · YouTube, the matching
// part underlined. Empty field: recent searches + genres to browse.
type SearchResult = {
  artists: Artist[]
  albums:  Album[]
  tracks:  (Track & { album_title: string })[]
}
const fetchSearch = (q: string): Promise<SearchResult> =>
  fetch(`${API}/search?q=${encodeURIComponent(q)}`).then(r => r.json())

const RECENT_KEY = 'cozyroom-recent-searches'
const readRecent = (): string[] => { try { return JSON.parse(localStorage.getItem(RECENT_KEY) || '[]') } catch { return [] } }
const saveRecent = (l: string[]) => { try { localStorage.setItem(RECENT_KEY, JSON.stringify(l)) } catch { /* private mode */ } }

export default function SearchPage() {
  const { t } = useTranslation()
  const [params] = useSearchParams()
  const q = (params.get('q') ?? '').trim()
  const { play } = usePlayer()
  const [downloading, setDownloading] = useState<Record<string, 'loading' | 'done' | 'failed'>>({})
  const [channel, setChannel] = useState<{ url: string; name: string } | null>(null)
  useEffect(() => { setChannel(null) }, [q])

  const stream = (r: YouTubeResult) => play({
    id: `yt:${r.id}`, album_id: `yt:${r.id}`, title: r.title, track_num: 1, duration_s: r.duration,
    artist_name: r.uploader, artist_id: '', album_title: r.uploader,
  })
  const download = async (r: YouTubeResult) => {
    setDownloading(p => ({ ...p, [r.id]: 'loading' }))
    try { await downloadYoutube(r.id, r.title, r.uploader); setDownloading(p => ({ ...p, [r.id]: 'done' })) }
    catch { setDownloading(p => ({ ...p, [r.id]: 'failed' })) }
  }
  const yt = { downloading, stream, download }

  if (channel) return <ChannelView channel={channel} onBack={() => setChannel(null)} {...yt} />
  return (
    <div className="mu-page sr">
      <PageHeader title={t('search.title')} />
      {q ? <Results q={q} onChannel={setChannel} {...yt} /> : <Idle />}
    </div>
  )
}

// ── empty field: recent searches + genres ──
function Idle() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [recent, setRecent] = useState(readRecent)
  const [genre, setGenre] = useState<string | null>(null)
  const { data: genres } = useQuery({ queryKey: ['genres'], queryFn: fetchGenres })
  if (genre) return <GenreView genre={genre} onBack={() => setGenre(null)} />
  return (
    <>
      <p className="sr-hint">{t('search.idle_hint')}</p>
      {recent.length > 0 && (
        <section className="sr-sec" aria-labelledby="sr-recent">
          <div className="sr-label-row">
            <h2 id="sr-recent" className="sr-label">{t('search.recent')}</h2>
            <Button variant="ghost" onClick={() => { saveRecent([]); setRecent([]) }}>{t('search.clear_recent')}</Button>
          </div>
          <div className="sr-chips">{recent.map(r => <Chip key={r} outline lang={langOf(r)} onClick={() => navigate(paths.search(r))}>{r}</Chip>)}</div>
        </section>
      )}
      {genres && genres.length > 0 && (
        <section className="sr-sec" aria-labelledby="sr-genres">
          <h2 id="sr-genres" className="sr-label">{t('search.browse_genres')}</h2>
          <div className="sr-chips">{genres.map(g => <Chip key={g.name} outline onClick={() => setGenre(g.name)}>{g.name}</Chip>)}</div>
        </section>
      )}
    </>
  )
}

function GenreView({ genre, onBack }: { genre: string; onBack: () => void }) {
  const { t } = useTranslation()
  const { data, isLoading } = useQuery({ queryKey: ['genre-detail', genre], queryFn: () => fetchGenreDetail(genre) })
  const albums = data?.albums ?? [], tracks = data?.tracks ?? []
  return (
    <>
      <div className="sr-genre-head">
        <Button variant="soft" icon="chevron-left" onClick={onBack}>{t('search.back_to_genres')}</Button>
        <h2 className="ui-h2">{genre}</h2>
      </div>
      {isLoading ? <SkeletonRows count={6} /> : !albums.length && !tracks.length ? <EmptyState title={t('search.no_results')} /> : (
        <>
          {tracks.length > 0 && <TrackGroup label={t('search.tracks')} tracks={tracks} />}
          {albums.length > 0 && (
            <section className="sr-sec">
              <h2 className="sr-label">{t('search.albums')} · {albums.length}</h2>
              <div className="mu-grid">{albums.map(al => <AlbumTile key={al.id} al={al} />)}</div>
            </section>
          )}
        </>
      )}
    </>
  )
}

// ── results ──
type YtProps = { downloading: Record<string, 'loading' | 'done' | 'failed'>; stream: (r: YouTubeResult) => void; download: (r: YouTubeResult) => void }

function Results({ q, onChannel, ...yt }: YtProps & { q: string; onChannel: (c: { url: string; name: string }) => void }) {
  const { t } = useTranslation()
  const names = useNames()
  const long = q.length >= 2
  const { data, isLoading } = useQuery({ queryKey: ['search', q], queryFn: () => fetchSearch(q), enabled: long })
  const { data: ytResults } = useQuery({ queryKey: ['youtube-search', q], queryFn: () => searchYoutube(q), enabled: long })
  const { all: playlists } = usePlaylists()

  const { artists = [], albums = [], tracks = [] } = data ?? {}
  const fq = fold(q)
  const lists = playlists.filter(l => fold(l.name).includes(fq))
  const found = artists.length + albums.length + tracks.length + lists.length
  // remember searches that found something (newest first, 8 at most)
  useEffect(() => {
    if (!data || !found) return
    saveRecent([q, ...readRecent().filter(r => fold(r) !== fq)].slice(0, 8))
  }, [data, found, q, fq])

  if (!long) return <p className="sr-hint">{t('search.too_short')}</p>
  if (isLoading) return <SkeletonRows count={8} />
  return (
    <>
      {found > 0 && <p className="sr-hint">{t('search.results_hint')}</p>}
      {!found && (
        <EmptyState title={t('search.none', { q })} action={<Link to={ROUTES.ai} state={{ prompt: q }} className="ui-btn ui-btn--soft"><Icon name="ai" /><span className="ui-btn-label">{t('search.ask_ai_short')}</span></Link>}>
          {t('search.none_hint')} {t('search.ask_ai')}
        </EmptyState>
      )}
      {tracks.length > 0 && <TrackGroup label={t('search.tracks')} tracks={tracks} q={q} />}
      {artists.length > 0 && (
        <section className="sr-sec" aria-labelledby="sr-artists">
          <h2 id="sr-artists" className="sr-label">{t('search.artists')} · {artists.length}</h2>
          {artists.map(a => {
            const name = names.artist(a.name)
            return <LinkRow key={a.id} to={paths.artist(a.id)} round cover={<Cover src={a.image_url} seed={a.id} label={name} size={48} round />}
              title={<span lang={langOf(name)}><Hl text={name} q={q} /></span>} sub={t('search.artist')} />
          })}
        </section>
      )}
      {albums.length > 0 && (
        <section className="sr-sec" aria-labelledby="sr-albums">
          <h2 id="sr-albums" className="sr-label">{t('search.albums')} · {albums.length}</h2>
          {albums.map(al => {
            const title = names.album(al.title)
            return <LinkRow key={al.id} to={paths.album(al.id)} cover={<Cover src={al.cover_url} seed={al.id} label={title} size={48} />}
              title={<span lang={langOf(title)}><Hl text={title} q={q} /></span>} sub={<>{t('library.album')} · <Hl text={names.artist(al.artist_name)} q={q} /></>} />
          })}
        </section>
      )}
      {lists.length > 0 && (
        <section className="sr-sec" aria-labelledby="sr-lists">
          <h2 id="sr-lists" className="sr-label">{t('search.playlists')} · {lists.length}</h2>
          {lists.map(pl => (
            <LinkRow key={pl.id} to={`${ROUTES.playlists}?id=${encodeURIComponent(pl.id)}`} cover={<span className="sr-plcover"><PlaylistCover pl={pl} size={48} /></span>}
              title={<span lang={langOf(pl.name)}><Hl text={pl.name} q={q} /></span>} sub={t('library.tracks_count', { n: pl.track_ids.length })} />
          ))}
        </section>
      )}
      {ytResults && ytResults.length > 0 && (
        <section className="sr-sec" aria-labelledby="sr-yt">
          <h2 id="sr-yt" className="sr-label">{t('youtube.title')} · {ytResults.length}</h2>
          {ytResults.map(r => <YouTubeRow key={r.id} r={r} localTracks={tracks} onChannel={onChannel} {...yt} />)}
        </section>
      )}
      {ytResults && !ytResults.length && !found && <p className="sr-hint">{t('youtube.no_results')}</p>}
    </>
  )
}

/** Songs found: rows with the ONE ⋯ menu; a tap plays the song (smart radio continues from it, as before). */
function TrackGroup({ label, tracks, q }: { label: string; tracks: Track[]; q?: string }) {
  const { t } = useTranslation()
  const names = useNames()
  const { play, track: current, isPlaying } = usePlayer()
  const menu = useTrackMenu()
  return (
    <section className="sr-sec" aria-label={label}>
      <h2 className="sr-label">{label} · {tracks.length}</h2>
      {tracks.map(x => (
        <TrackRow
          key={x.id}
          trackId={x.id}
          title={<TrackTitle title={x.title} q={q} />}
          sub={<Hl text={names.artist(x.artist_name)} q={q} />}
          subTail={x.duration_s ? mmss(x.duration_s) : undefined}
          lead={<Cover src={trackArt(x, 96)} seed={x.album_id || x.id} label={x.title} size={48} />}
          cols={<>
            <span className="ui-row-col" lang={langOf(x.album_title)}><Hl text={names.album(x.album_title)} q={q} /></span>
            <span className="ui-row-col ui-row-col--num">{x.duration_s ? mmss(x.duration_s) : ''}</span>
          </>}
          playLabel={names.playLabel(x)}
          onPlay={() => play(x)}
          onMore={e => menu.open(x, e)}
          moreLabel={t('music.more_for', { title: names.title(x.title) })}
          moreOpen={menu.openId === x.id}
          current={current?.id === x.id}
          playing={isPlaying}
        />
      ))}
      {menu.element}
    </section>
  )
}

// ── YouTube ──
function YouTubeRow({ r, localTracks, downloading, stream, download, onChannel }: YtProps & {
  r: YouTubeResult
  localTracks: { title: string }[]
  onChannel?: (c: { url: string; name: string }) => void
}) {
  const { t } = useTranslation()
  const isLocal = localTracks.some(x => x.title.toLowerCase() === r.title.toLowerCase())
  const st = downloading[r.id] || (isLocal ? 'done' : undefined)
  return (
    <div className="sr-yt">
      <img className="sr-yt-thumb" src={`https://i.ytimg.com/vi/${r.id}/mqdefault.jpg`} alt="" loading="lazy" />
      <div className="sr-yt-txt">
        <span className="sr-yt-title" lang={langOf(r.title)}>{r.title}</span>
        <span className="sr-yt-sub">
          {r.channel_url && onChannel
            ? <button type="button" className="sr-yt-ch" onClick={() => onChannel({ url: r.channel_url!, name: r.uploader })} aria-label={t('youtube.channel_of', { name: r.uploader })}>{r.uploader}</button>
            : r.uploader}
          {' · '}<span className="u-num">{mmss(r.duration)}</span>
        </span>
        <span className="sr-yt-act">
          <Button variant="soft" icon="play" onClick={() => stream(r)}>{t('youtube.stream')}</Button>
          <Button variant="soft" icon={st === 'done' ? 'check' : 'download'} disabled={!!st && st !== 'failed'} onClick={() => download(r)}>
            {st === 'loading' ? t('youtube.downloading') : st === 'done' ? t('youtube.downloaded') : st === 'failed' ? t('youtube.failed') : t('youtube.download')}
          </Button>
        </span>
      </div>
    </div>
  )
}

function ChannelView({ channel, onBack, ...yt }: YtProps & { channel: { url: string; name: string }; onBack: () => void }) {
  const { t } = useTranslation()
  const [videos, setVideos] = useState<YouTubeResult[]>([])
  const [offset, setOffset] = useState(0)
  const [hasMore, setHasMore] = useState(true)
  const [input, setInput] = useState('')
  const [active, setActive] = useState('')
  const [found, setFound] = useState<YouTubeResult[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const searching = active !== ''

  const loadPage = async (at: number) => {
    setLoading(true); setError(false)
    try {
      const res = await fetchYouTubeChannel(channel.url, at)
      setVideos(prev => { const seen = new Set(prev.map(v => v.id)); return [...prev, ...res.filter(v => !seen.has(v.id))] })
      if (res.length < 20) setHasMore(false)
      setOffset(at + 20)
    } catch { setError(true) } finally { setLoading(false) }
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setVideos([]); setOffset(0); setHasMore(true); loadPage(0) }, [channel.url])

  const doSearch = async (s: string) => {
    if (!s.trim()) return
    setActive(s); setFound([]); setLoading(true); setError(false)
    try { setFound(await fetchYouTubeChannel(channel.url, 0, s)) } catch { setError(true) } finally { setLoading(false) }
  }
  const clear = () => { setInput(''); setActive(''); setFound([]); setError(false) }
  const shown = searching ? found : videos

  return (
    <div className="mu-page sr">
      <PageHeader title={channel.name} onBack={onBack} backLabel={t('search.title')}
        sub={searching ? t('youtube.results_for', { q: active }) : videos.length ? t('youtube.loaded', { n: videos.length }) : undefined} />
      <form className="sr-ch-search" onSubmit={e => { e.preventDefault(); doSearch(input) }}>
        <input className="mu-field" type="text" value={input} onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') clear() }}
          placeholder={t('youtube.search_in', { name: channel.name })} aria-label={t('youtube.search_in', { name: channel.name })} />
        <Button variant="solid" type="submit" icon="search" disabled={!input.trim() || loading}>{t('search.title')}</Button>
        {input && <Button variant="ghost" icon="close" onClick={clear}>{t('music.filter_clear')}</Button>}
      </form>
      {error && !shown.length && <EmptyState title={t('youtube.load_failed')} action={<Button variant="soft" onClick={() => searching ? doSearch(active) : loadPage(offset)}>{t('music.retry')}</Button>} />}
      {!loading && !error && !shown.length && <EmptyState title={searching ? t('search.none', { q: active }) : t('youtube.no_videos')} />}
      <div className="sr-sec">{shown.map(r => <YouTubeRow key={r.id} r={r} localTracks={[]} {...yt} />)}</div>
      {loading && <SkeletonRows count={4} />}
      {!searching && !loading && hasMore && videos.length > 0 && <Button variant="soft" block onClick={() => loadPage(offset)} className="sr-more">{t('youtube.load_more')}</Button>}
    </div>
  )
}
