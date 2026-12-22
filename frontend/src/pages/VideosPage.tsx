import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { fetchVideos, type Video, LIBRARY_STALE_TIME } from '../api'
import { paths } from '../routes'
import { MEDIA } from '../endpoints'
import { Button, EmptyState, PageHeader } from '../ui'
import { fold } from '../music/text'
import { PosterGrid, PosterSkeleton, type ShelfSection } from '../shelf/PosterGrid'
import { Tile } from '../shelf/Tile'
import { episodeOf, fmtSize, videoGroups } from '../shelf/video'
import './VideosPage.css'

// Phim (/video): films grouped by series. Every episode of a series has the same frame as its poster and a
// long title ("Xem Phim Arcane- Liên Minh … - Arcane - Ep1"), so a tile leads with the episode ("Tập 1") and
// episodes run in number order (Ep2 before Ep10). ?q= (desktop sidebar search) filters.
export default function VideosPage() {
  const { t, i18n } = useTranslation()
  const { data: videos = [], isLoading, isError, refetch } = useQuery({ queryKey: ['videos'], queryFn: fetchVideos, staleTime: LIBRARY_STALE_TIME })
  const [params, setParams] = useSearchParams()
  const q = (params.get('q') ?? '').trim()
  const nf = new Intl.NumberFormat(i18n.language === 'en' ? 'en' : 'vi')

  const sections = useMemo<ShelfSection<Video>[]>(() => {
    const fq = fold(q)
    const shown = fq ? videos.filter(v => fold(`${v.title} ${v.group_name ?? ''}`).includes(fq)) : videos
    const groups = videoGroups(shown)
    return groups.map(([name, list]) => ({
      key: name || '-', items: list,
      title: name || (groups.length > 1 ? t('video.other') : undefined),
      count: t('video.n_videos', { count: list.length, n: nf.format(list.length) }),
    }))
  }, [videos, q, t, nf])

  return (
    <div className="sh-page vd-page">
      <PageHeader title={t('nav.films')} count={videos.length ? nf.format(videos.length) : undefined} />
      {q && (
        <div className="sh-filter">
          <span>{t('music.filter_on', { q })}</span>
          <Button variant="ghost" icon="close" onClick={() => setParams(p => { p.delete('q'); return p }, { replace: true })}>{t('music.filter_clear')}</Button>
        </div>
      )}
      {isLoading ? <PosterSkeleton shape="wide" count={6} />
        : isError ? <EmptyState icon="video" title={t('video.load_failed')} action={<Button variant="solid" onClick={() => refetch()}>{t('music.retry')}</Button>} />
        : !videos.length ? <EmptyState icon="video" title={t('video.empty')}>{t('video.empty_hint')}</EmptyState>
        : !sections.length ? <EmptyState icon="search" title={t('search.none', { q })}>{t('video.none_hint')}</EmptyState>
        : (
          <PosterGrid
            sections={sections} shape="wide" label={t('nav.films')} itemKey={v => v.id}
            render={v => {
              const ep = episodeOf(v)
              return (
                <Tile
                  to={paths.video(v.id)} seed={v.id} cover={v.poster_url || `${MEDIA}/video-posters/${v.id}`}
                  title={ep.n != null ? t('video.episode', { n: ep.n }) : v.title}
                  openLabel={ep.n != null ? `${t('video.episode', { n: ep.n })}, ${v.group_name || v.title}` : undefined}
                  sub={ep.rest ?? fmtSize(v.size_bytes, i18n.language)}
                  overlay={v.duration_s ? <span className="sh-status vd-dur">{fmtDuration(v.duration_s)}</span> : undefined}
                />
              )
            }}
          />
        )}
    </div>
  )
}

const fmtDuration = (s: number) => {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60)
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}` : `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`
}
