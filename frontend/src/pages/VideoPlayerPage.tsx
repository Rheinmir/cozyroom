import { useEffect, useMemo, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import Hls from 'hls.js'
import { fetchVideos, LIBRARY_STALE_TIME } from '../api'
import { ROUTES, paths } from '../routes'
import { MEDIA } from '../endpoints'
import { Button, EmptyState, PageHeader } from '../ui'
import { Tile } from '../shelf/Tile'
import { episodeOf, videoGroups } from '../shelf/video'
import './VideoPlayerPage.css'

// Xem phim (/video/:id): the HLS stream in a 16:9 frame (hls.js; Safari plays HLS natively), the series'
// other episodes under it. A stream the server cannot give yet (503 while it is being prepared) shows a
// message and "Thử lại" instead of a black box.
export default function VideoPlayerPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const videoRef = useRef<HTMLVideoElement>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const { data: videos = [] } = useQuery({ queryKey: ['videos'], queryFn: fetchVideos, staleTime: LIBRARY_STALE_TIME })
  const video = videos.find(v => v.id === id)
  const ep = video ? episodeOf(video) : {}
  const title = video ? (ep.n != null ? `${video.group_name || ''} · ${t('video.episode', { n: ep.n })}`.replace(/^ · /, '') : video.title) : ''
  const siblings = useMemo(() => {
    if (!video) return []
    return videoGroups(videos).find(([g]) => g === (video.group_name || '').trim())?.[1] ?? []
  }, [videos, video])

  useEffect(() => {
    const el = videoRef.current
    if (!el || !id) return
    setFailed(false)
    const src = `${MEDIA}/hls/${id}/index.m3u8`
    if (Hls.isSupported()) {
      const hls = new Hls()
      hls.on(Hls.Events.ERROR, (_e, d) => { if (d.fatal) setFailed(true) })
      hls.loadSource(src)
      hls.attachMedia(el)
      return () => hls.destroy()
    } else if (el.canPlayType('application/vnd.apple.mpegurl')) {
      // Safari plays HLS natively
      el.src = src
    }
  }, [id, attempt])

  const i = siblings.findIndex(v => v.id === id)
  const next = i >= 0 ? siblings[i + 1] : undefined

  return (
    <div className="vp-page">
      <PageHeader
        className="vp-head" title={title || t('nav.films')} onBack={() => navigate(ROUTES.videos)} backLabel={t('nav.films')}
        sub={ep.rest}
      />
      <div className={failed ? 'vp-frame vp-frame--fail' : 'vp-frame'}>
        <video
          ref={videoRef} controls autoPlay playsInline aria-label={title || t('nav.films')}
          onError={() => { if (!Hls.isSupported()) setFailed(true) }}
        />
        {failed && (
          <div className="vp-fail" role="alert">
            <EmptyState icon="video" title={t('video.not_ready')} action={<Button variant="solid" icon="repeat" onClick={() => setAttempt(n => n + 1)}>{t('music.retry')}</Button>}>
              {t('video.not_ready_hint')}
            </EmptyState>
          </div>
        )}
      </div>
      {next && (
        <div className="vp-next">
          <Button variant="soft" icon="next" onClick={() => navigate(paths.video(next.id))}>
            {episodeOf(next).n != null ? t('video.next_episode', { n: episodeOf(next).n }) : t('video.next')}
          </Button>
        </div>
      )}
      {siblings.length > 1 && (
        <section className="vp-more">
          <h2 className="ui-h2 vp-more-h">{t('video.episodes')}</h2>
          <div className="vp-list sh-wide" role="list">
            {siblings.map(v => {
              const e = episodeOf(v)
              const here = v.id === id
              return (
                <div key={v.id} role="listitem" className={here ? 'vp-ep vp-ep--here' : 'vp-ep'} aria-current={here ? 'true' : undefined}>
                  <Tile
                    to={here ? undefined : paths.video(v.id)} seed={v.id} cover={v.poster_url || `${MEDIA}/video-posters/${v.id}`}
                    title={e.n != null ? t('video.episode', { n: e.n }) : v.title}
                    sub={here ? t('video.watching') : e.rest}
                  />
                </div>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}
