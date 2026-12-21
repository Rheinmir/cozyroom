import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { fetchTracks, trackArt } from '../api'
import { usePlayer } from '../PlayerContext'
import FavoritePill from '../components/FavoritePill'
import LibraryStatsBar from '../components/LibraryStatsBar'
import Spinner from '../components/Spinner'
import { IconShuffle } from '../components/Icons'
import { paths } from '../routes'
import type { Track } from '../types'

const AZ = ['#', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('')]
function letterOf(name: string) {
  const c = (name ?? '').trim().charAt(0).toUpperCase()
  return /[A-Z]/.test(c) ? c : '#'
}
// 1px transparent image: a missing cover shows the plain tile, not the browser's broken-image icon
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

// Sort keys follow the music-dashboard pattern (uiux.giatbh.io.vn/patterns/music-dashboard.html):
// a segmented control above a table with a cover + artist line per row and an EQ on the playing row.
type SortKey = 'title' | 'artist' | 'album' | 'long'
const SORTS: SortKey[] = ['title', 'artist', 'album', 'long']
const cmp: Record<SortKey, (a: Track, b: Track) => number> = {
  title: (a, b) => a.title.localeCompare(b.title),
  artist: (a, b) => (a.artist_name ?? '').localeCompare(b.artist_name ?? '') || a.title.localeCompare(b.title),
  album: (a, b) => (a.album_title ?? '').localeCompare(b.album_title ?? '') || a.track_num - b.track_num,
  long: (a, b) => b.duration_s - a.duration_s,
}

export default function TracksPage() {
  const { t } = useTranslation()
  const { play, track: current, isPlaying } = usePlayer()
  const { data: tracks = [], isLoading } = useQuery({
    queryKey: ['tracks', 'all'],
    queryFn: () => fetchTracks(''),
    staleTime: 5 * 60_000,
  })
  const [sort, setSort] = useState<SortKey>('title')
  const [params, setParams] = useSearchParams()
  const qRaw = params.get('q') ?? ''
  const q = qRaw.trim().toLowerCase()

  const sorted = useMemo(() => [...tracks].sort(cmp[sort]), [tracks, sort])
  const shown = useMemo(() => q ? sorted.filter(x => `${x.title} ${x.artist_name ?? ''} ${x.album_title ?? ''}`.toLowerCase().includes(q)) : sorted, [sorted, q])
  const availableLetters = useMemo(() => new Set(sorted.map(x => letterOf(x.title))), [sorted])
  const total = useMemo(() => tracks.reduce((n, x) => n + (x.duration_s || 0), 0), [tracks])
  const rail = !q && sort === 'title'
  let lastLetter = ''

  if (isLoading) return <div className="loading"><Spinner size={28} label={t('library.loading')} /></div>

  const shuffle = () => {
    const l = [...shown]
    for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]] }
    if (l.length) play(l[0], l)
  }

  return (
    <div className="page">
      <div className="tl-head">
        <h1 className="page-title">{t('search.tracks')}</h1>
        {/* the count is already on the tab below; the subtitle only adds the play time */}
        <p className="tl-sub">{t('tracks.total', { h: Math.floor(total / 3600), m: Math.floor((total % 3600) / 60) })}</p>
        <LibraryStatsBar current="tracks" />
      </div>
      <div className="tl-bar">
        <input
          className={'tl-search' + (qRaw ? ' tl-search--on' : '')} type="search" value={qRaw} placeholder={t('tracks.filter')} aria-label={t('tracks.filter')}
          onChange={e => setParams(p => { const v = e.target.value; if (v) p.set('q', v); else p.delete('q'); return p }, { replace: true })}
        />
        <div className="tl-seg" role="group" aria-label={t('tracks.sort')}>
          {SORTS.map(k => <button key={k} type="button" aria-pressed={sort === k} onClick={() => setSort(k)}>{t(`tracks.sort_${k}`)}</button>)}
        </div>
        {/* phones: the same sort as one native picker */}
        <select className="tl-sort" value={sort} aria-label={t('tracks.sort')} onChange={e => setSort(e.target.value as SortKey)}>
          {SORTS.map(k => <option key={k} value={k}>{t(`tracks.sort_${k}`)}</option>)}
        </select>
        {q && <span className="tl-sub">{t('library.tracks_count', { n: shown.length })}</span>}
        <div className="tl-actions">
          <button type="button" className="tl-play" disabled={!shown.length} onClick={() => play(shown[0], shown)}>▶ {t('tracks.play_all')}</button>
          <button type="button" className="tl-ghost" disabled={!shown.length} onClick={shuffle} ><IconShuffle size={15} /> {t('tracks.shuffle')}</button>
        </div>
      </div>
      <div className="artist-grid-wrap">
        <table className="track-table tl-table">
          <thead>
            <tr>
              <th className="col-num">#</th>
              <th>{t('search.title_col')}</th>
              <th className="col-album">{t('search.album_col')}</th>
              <th className="col-fav"></th>
              <th className="col-dur">{t('search.duration_col')}</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((x, i) => {
              const letter = letterOf(x.title)
              const isFirstOfLetter = rail && letter !== lastLetter
              if (isFirstOfLetter) lastLetter = letter
              const on = current?.id === x.id
              return (
                <tr
                  key={x.id}
                  className={'track-row' + (on ? ' track-row--active' : '')}
                  id={isFirstOfLetter ? `track-letter-${letter}` : undefined}
                  onClick={() => play(x, shown)}
                  role="button"
                  tabIndex={0}
                  aria-current={on ? 'true' : undefined}
                  onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); play(x, shown) } }}
                >
                  <td className="col-num">
                    {on
                      ? <span className={'tl-eq' + (isPlaying ? '' : ' tl-eq--paused')} aria-label={t(isPlaying ? 'tracks.playing' : 'tracks.paused')}><i /><i /><i /></span>
                      : <span className="track-num-text">{i + 1}</span>}
                  </td>
                  <td>
                    <span className="tl-t">
                      {on && <span className={'tl-eq tl-eq--cover' + (isPlaying ? '' : ' tl-eq--paused')} aria-hidden="true"><i /><i /><i /></span>}
                      <img className="tl-cv" src={trackArt(x, 96)} alt="" loading="lazy" onError={e => { e.currentTarget.src = BLANK }} />
                      <span className="tl-meta">
                        <span className="track-title tt-clamp">{x.title}</span>
                        <span className="track-artist">{x.artist_name}</span>
                      </span>
                    </span>
                  </td>
                  <td className="col-album">
                    <Link to={paths.album(x.album_id)} className="text-muted" onClick={e => e.stopPropagation()}>{x.album_title}</Link>
                  </td>
                  <td className="col-fav" onClick={e => e.stopPropagation()}><FavoritePill trackId={x.id} variant="menu" /></td>
                  <td className="col-dur">{x.duration_s ? mmss(x.duration_s) : ''}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {rail && (
          <div className="artist-az-rail">
            {AZ.map(letter => (
              <button
                key={letter}
                className="artist-az-btn"
                disabled={!availableLetters.has(letter)}
                onClick={() => document.getElementById(`track-letter-${letter}`)?.scrollIntoView({ block: 'start' })}
              >
                {letter}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
