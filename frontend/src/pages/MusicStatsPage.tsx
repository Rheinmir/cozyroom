import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { BarChart, Bar, Cell, LabelList, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { fetchPlayStats, fetchLastfmStatus, backfillLastfmPlayCounts, fetchLastfmBackfillStatus, fetchMusicInsight } from '../api'
import type { LastfmBackfillStatus } from '../api'
import { Button, Cover, EmptyState, PageHeader, Skeleton } from '../ui'
import { AXIS, BAR, ChartCard, Figure, GRID, TIP, Unfinished } from '../ui/chart'
import { langOf, useNames } from '../music/text'
import { useDesktop } from '../shell/useDesktop'
import './MusicStatsPage.css'

// Thống kê nghe (/music/stats): "what has the family been listening to lately". One headline number
// (plays in 30 days), the most-played song told as a fact, the AI note, then the top 10 as a ranked
// list (real text: Chinese/Vietnamese titles stay readable and screen readers read it) and plays per day.
const dayLabel = (d: string) => `${+d.slice(8, 10)}/${+d.slice(5, 7)}`

export default function MusicStatsPage() {
  const { t, i18n } = useTranslation()
  const names = useNames()
  const desktop = useDesktop()
  const nf = new Intl.NumberFormat(i18n.language === 'en' ? 'en' : 'vi')
  // staleTime ngắn (30s) — khác các trang danh sách tĩnh (5 phút) — vì đây là số liệu
  // "lượt nghe" tăng theo thời gian thực khi user đang nghe nhạc; cache dài sẽ làm số liệu
  // bị đứng khi quay lại tab này ngay sau khi vừa nghe xong một bài.
  const statsQuery = useQuery({ queryKey: ['music-play-stats', 30], queryFn: () => fetchPlayStats(30), staleTime: 30_000 })
  const lastfmQuery = useQuery({ queryKey: ['lastfm-status'], queryFn: fetchLastfmStatus, staleTime: 5 * 60_000, retry: false })
  const insightQuery = useQuery({ queryKey: ['music-insight'], queryFn: fetchMusicInsight, staleTime: 5 * 60_000, retry: false })

  const stats = statsQuery.data ?? null
  const lastfmConnected = lastfmQuery.data?.connected ?? false
  const insight = insightQuery.isLoading ? null : (insightQuery.data?.insight ?? '')

  const [backfill, setBackfill] = useState<LastfmBackfillStatus | null>(null)
  const [backfillError, setBackfillError] = useState(false)

  // Poll backfill status while a job is running, so progress + final counts update live.
  useEffect(() => {
    if (!backfill?.running) return
    const id = setInterval(() => {
      fetchLastfmBackfillStatus().then(s => {
        setBackfill(s)
        if (!s.running) statsQuery.refetch()
      }).catch(() => {})
    }, 2000)
    return () => clearInterval(id)
  }, [backfill?.running])

  const handleBackfill = () => {
    setBackfillError(false)
    backfillLastfmPlayCounts()
      .then(() => fetchLastfmBackfillStatus())
      .then(setBackfill)
      .catch(() => setBackfillError(true))
  }

  const top = stats?.top ?? []
  const daily = stats?.daily ?? []
  const topTrack = top[0]
  const totalRecent = daily.reduce((s, d) => s + d.plays, 0)
  const now = new Date(), today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const peak = daily.reduce((m, d, i) => (d.plays > (daily[m]?.plays ?? 0) ? i : m), 0), running = daily.some(d => d.date.slice(0, 10) === today)
  const maxPlays = Math.max(1, ...top.map(x => x.plays))

  const sync = (
    <Button
      icon="lastfm" onClick={handleBackfill} disabled={!lastfmConnected || backfill?.running}
      title={lastfmConnected ? undefined : t('mstats.lastfm_off')} className="ms-sync"
    >
      {backfill?.running ? t('mstats.syncing', { done: backfill.done, total: backfill.total }) : t('mstats.sync')}
    </Button>
  )

  return (
    <div className="ms-page">
      <PageHeader title={t('shell.music_stats')} actions={desktop ? sync : undefined} />
      {!desktop && <div className="ms-sync-row">{sync}</div>}
      {!lastfmConnected && lastfmQuery.isFetched && <p className="ms-note">{t('mstats.lastfm_off')}</p>}
      {backfillError && <p className="ms-err" role="alert">{t('mstats.sync_failed')}</p>}

      {statsQuery.isLoading ? (
        <div className="ms-top" aria-busy="true">
          <div className="ms-hero"><Skeleton width={180} /><Skeleton width={120} height={44} style={{ marginTop: 10 }} /></div>
          <div className="ms-spot"><Skeleton shape="block" width={64} height={64} /><span className="u-grow"><Skeleton width="70%" /><Skeleton width="40%" style={{ marginTop: 8 }} /></span></div>
        </div>
      ) : statsQuery.isError || top.length === 0 ? (
        <EmptyState icon="stats" title={t('mstats.empty')}>{t('mstats.empty_hint')}</EmptyState>
      ) : (
        <>
          <div className="ms-top">
            {/* the one headline number */}
            <div className="ms-hero">
              <span className="ui-eyebrow">{t('mstats.plays_30d')}</span>
              <span className="ms-hero-n"><Figure>{nf.format(totalRecent)}</Figure></span>
            </div>
            {/* the #1 song, told as a fact rather than buried in the chart */}
            {topTrack && (
              <div className="ms-spot">
                <Cover src={topTrack.cover_url} seed={topTrack.id} label={topTrack.title} size={64} />
                <span className="ms-spot-txt">
                  <span className="ui-eyebrow">{t('mstats.top_track')}</span>
                  <span className="ms-spot-t" lang={langOf(topTrack.title)}>{names.title(topTrack.title)}</span>
                  <span className="ms-spot-a">{names.artist(topTrack.artist_name)}</span>
                </span>
                <span className="ms-spot-n"><b>{nf.format(topTrack.plays)}</b>{t('mstats.plays_unit')}</span>
              </div>
            )}
          </div>

          {/* AI-written note: a nice-to-have, never load-bearing */}
          {insight === null ? <p className="ms-note">{t('mstats.insight_loading')}</p>
            : insight ? <blockquote className="ms-insight">{insight}</blockquote> : null}

          <div className="viz-grid ms-grid">
            <ChartCard title={t('mstats.top10')} span={6} id="ms-top10" lazy={460}>
              <ol className="viz-bars">
                {top.slice(0, 10).map((x, i) => (
                  <li key={x.id} className="viz-bar">
                    <span className="viz-bar-n">{i + 1}</span>
                    <span className="viz-bar-txt">
                      <span className="viz-bar-name"><span lang={langOf(x.title)}>{names.title(x.title)}</span> <small>· {names.artist(x.artist_name)}</small></span>
                      <span className="viz-bar-track" aria-hidden="true"><i className="viz-bar-fill" style={{ '--w': `${(x.plays / maxPlays) * 100}%`, '--i': i } as React.CSSProperties} /></span>
                    </span>
                    <span className="viz-bar-v" aria-label={t('mstats.plays_n', { n: x.plays })}>{nf.format(x.plays)}</span>
                  </li>
                ))}
              </ol>
            </ChartCard>

            <ChartCard title={t('mstats.daily')} sub={running ? `${t('mstats.daily_sub')}. ${t('mstats.daily_now')}` : t('mstats.daily_sub')} span={6} id="ms-daily" lazy={desktop ? 420 : 240}>
              <ResponsiveContainer width="100%" height={desktop ? 420 : 240}>
                <BarChart data={daily} barCategoryGap="18%" margin={{ top: 22, right: 8, left: -12, bottom: 0 }}>
                  <defs><Unfinished id="ms-today" /></defs>
                  <CartesianGrid {...GRID} />
                  <XAxis dataKey="date" {...AXIS} tickFormatter={dayLabel} interval="preserveStartEnd" minTickGap={24} />
                  <YAxis {...AXIS} allowDecimals={false} width={44} />
                  <Tooltip {...TIP} labelFormatter={l => dayLabel(String(l))} formatter={v => [t('mstats.plays_n', { n: Number(v) }), '']} separator="" />
                  <Bar dataKey="plays" fill="var(--viz-1)" radius={[4, 4, 0, 0]} {...BAR}>
                    {daily.map(d => <Cell key={d.date} fill={d.date.slice(0, 10) === today ? 'url(#ms-today)' : 'var(--viz-1)'} />)}
                    {/* only the busiest day says its number */}
                    <LabelList position="top" fill="var(--c-ink)" fontSize={13} fontWeight={700} valueAccessor={(_e: unknown, i: number) => (i === peak && daily[i] ? nf.format(daily[i].plays) : '')} />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </div>
        </>
      )}
    </div>
  )
}
