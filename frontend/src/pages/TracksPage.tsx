import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { fetchTracks, trackArt } from '../api'
import { usePlayer } from '../PlayerContext'
import { Button, Chip, Cover, EmptyState, IconButton, PageHeader, SkeletonRows, TrackRow } from '../ui'
import { useDesktop } from '../shell/useDesktop'
import { Scrubber } from '../music/Scrubber'
import { sectioned } from '../music/sections'
import { TrackTitle, fold, langOf, mmss, shuffled, useNames } from '../music/text'
import { useTrackMenu } from '../music/TrackMenu'
import { sectionHeads, stuckHead, useWindowed } from '../music/useWindowed'
import type { Track } from '../types'
import './TracksPage.css'

// Bài hát: every song (~2,900) in ONE windowed list (FE-P13): only the rows on screen are in the DOM.
// Sort chips, A–Z sections with a header that stays on top, the right-edge scrubber to jump, one ⋯ menu.
// Tapping a row plays it with the whole shown list as the queue (as before). The desktop sidebar's search
// field filters this list through ?q= (the phone has no second search box here, FE-A08).
type SortKey = 'title' | 'artist' | 'album' | 'long'
const SORTS: SortKey[] = ['title', 'artist', 'album', 'long']
const SORT_KEY = 'cozyroom-tracks-sort'   // per tab: coming back lands on the same row
const ROW = 62

export default function TracksPage() {
  const { t, i18n } = useTranslation()
  const names = useNames()
  const desktop = useDesktop()
  const { play, track: current, isPlaying } = usePlayer()
  const menu = useTrackMenu()
  const { data: tracks = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['tracks', 'all'],
    queryFn: () => fetchTracks(''),
    staleTime: 5 * 60_000,
  })
  const [sort, setSortState] = useState<SortKey>(() => (SORTS as string[]).includes(sessionStorage.getItem(SORT_KEY) ?? '') ? sessionStorage.getItem(SORT_KEY) as SortKey : 'title')
  const setSort = (k: SortKey) => { setSortState(k); sessionStorage.setItem(SORT_KEY, k) }
  const [params, setParams] = useSearchParams()
  const q = (params.get('q') ?? '').trim()
  const fq = fold(q)

  const shown = useMemo(() => fq
    ? tracks.filter(x => fold(`${x.title} ${x.artist_name ?? ''} ${x.album_title ?? ''}`).includes(fq))
    : tracks, [tracks, fq])
  const { rows, secs, ordered } = useMemo(() => {
    if (sort === 'long') {
      const o = [...shown].sort((a, b) => (b.duration_s || 0) - (a.duration_s || 0))
      return { rows: o.map((item, i) => ({ item, i })), secs: [] as string[], ordered: o }
    }
    const key = sort === 'artist' ? (x: Track) => names.artist(x.artist_name) : sort === 'album' ? (x: Track) => names.album(x.album_title) : (x: Track) => x.title
    const tie = sort === 'album' ? (x: Track) => `${String(x.track_num || 999).padStart(3, '0')} ${x.title}` : (x: Track) => x.title
    return sectioned(shown, key, tie)
  }, [shown, sort, names])

  const H = desktop ? 40 : 36
  const size = (i: number) => 'sec' in rows[i] ? H : ROW
  const { listRef, v, margin } = useWindowed({ count: rows.length, size, key: `${sort}|${fq}|${H}|${rows.length}` })

  // where each section starts (for the header that stays on top and for the scrubber)
  const heads = useMemo(() => sectionHeads(rows, H, () => ROW), [rows, H])
  const stuck = stuckHead(heads, (v.scrollOffset ?? 0) - margin)

  const nf = new Intl.NumberFormat(i18n.language === 'en' ? 'en' : 'vi')
  const shuffle = () => { const l = shuffled(ordered); if (l.length) play(l[0], l) }
  const scrub = secs.length > 1

  return (
    <div className={scrub ? 'mu-page tl mu-has-scrub' : 'mu-page tl'}>
      <PageHeader
        title={t('search.tracks')}
        count={tracks.length ? t('library.tracks_count', { n: nf.format(q ? shown.length : tracks.length) }) : undefined}
        actions={<IconButton icon="shuffle" label={t('music.shuffle_all')} variant="soft" onClick={shuffle} disabled={!ordered.length} />}
      />
      <div className="tl-chips" role="group" aria-label={t('tracks.sort')}>
        {SORTS.map(k => <Chip key={k} pressed={sort === k} onClick={() => setSort(k)}>{t(`tracks.sort_${k}`)}</Chip>)}
      </div>
      {q && (
        <div className="mu-filter">
          <span>{t('music.filter_on', { q })}</span>
          <Button variant="ghost" icon="close" onClick={() => setParams(p => { p.delete('q'); return p }, { replace: true })}>{t('music.filter_clear')}</Button>
        </div>
      )}

      {isLoading ? <SkeletonRows count={10} /> : isError ? (
        <EmptyState icon="music" title={t('music.load_failed')} action={<Button variant="solid" onClick={() => refetch()}>{t('music.retry')}</Button>} />
      ) : !rows.length ? (
        <EmptyState icon="search" title={q ? t('search.none', { q }) : t('music.no_tracks')}>{q ? t('search.none_hint') : null}</EmptyState>
      ) : (
        <>
          {stuck && <div className="mu-shead mu-sticky" aria-hidden="true" lang={langOf(stuck.sec)}>{stuck.sec}</div>}
          <div ref={listRef} className="mu-vlist" style={{ height: v.getTotalSize() }} data-tracks-list="">
            {v.getVirtualItems().map(it => {
              const r = rows[it.index]
              const style = { height: it.size, transform: `translateY(${it.start - margin}px)` }
              if ('sec' in r) return <h2 key={'s' + r.sec} className="mu-vitem mu-shead" style={style} lang={langOf(r.sec)} data-sec={r.sec}>{r.sec}</h2>
              const x = r.item
              return (
                <div key={x.id} className="mu-vitem" style={style}>
                  <TrackRow
                    trackId={x.id}
                    title={<TrackTitle title={x.title} />}
                    sub={sort === 'album' ? names.album(x.album_title) : names.artist(x.artist_name)}
                    subTail={x.duration_s ? mmss(x.duration_s) : undefined}
                    lead={<Cover src={trackArt(x, 96)} seed={x.album_id || x.id} label={x.title} size={48} />}
                    cols={<>
                      <span className="ui-row-col" lang={langOf(x.album_title)}>{sort === 'album' ? names.artist(x.artist_name) : names.album(x.album_title)}</span>
                      <span className="ui-row-col ui-row-col--num">{x.duration_s ? mmss(x.duration_s) : ''}</span>
                    </>}
                    playLabel={names.playLabel(x)}
                    onPlay={() => play(x, ordered)}
                    onMore={e => menu.open(x, e)}
                    moreLabel={t('music.more_for', { title: names.title(x.title) })}
                    moreOpen={menu.openId === x.id}
                    current={current?.id === x.id}
                    playing={isPlaying}
                  />
                </div>
              )
            })}
          </div>
          {scrub && <Scrubber secs={secs} onJump={sec => { const h = heads.find(x => x.sec === sec); if (h) v.scrollToIndex(h.i, { align: 'start' }) }} />}
        </>
      )}
      {menu.element}
    </div>
  )
}
