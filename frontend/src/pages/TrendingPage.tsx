import { useState, useMemo, useCallback, useEffect, useRef } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { fetchTrending, fetchTrendingDates, triggerTrendingRefresh } from '../api'
import type { TrendingRepo } from '../api'
import TrendingChartMode from './TrendingChartMode'
import { RepoCard, getTier, TIER_ORDER, TIER_COLORS } from '../components/TrendingRepoCard'
import { Button, Chip, EmptyState, PageHeader, Segmented, Sheet, Skeleton } from '../ui'
import './TrendingPage.css'

type Mode = 'chart' | 'grid'
export type OnFilter = (title: string, repos: TrendingRepo[]) => void

// Xu hướng (/explore/trending): today's GitHub trending, read on a laptop or the phone. The view switch,
// the day, "refresh" and the impact-tier shortcuts used to live in the old radial menu; they are on the
// page now (same behaviour, same requests).
export default function TrendingPage() {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const [selectedDate, setSelectedDate] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const [nothingNew, setNothingNew] = useState(false)
  const busy = useRef(false)
  const [mode, setMode] = useState<Mode>(() => (localStorage.getItem('trending-view-mode') as Mode) ?? 'chart')
  const [list, setList] = useState<{ title: string; repos: TrendingRepo[] } | null>(null)

  const datesQuery = useQuery({ queryKey: ['trending-dates'], queryFn: fetchTrendingDates, staleTime: 5 * 60_000 })
  const dates = datesQuery.data ?? []
  // Default to the newest day once the list is known; until then no repo request goes out, so the
  // page asks for one list instead of "latest" and then the same day again.
  const date = selectedDate || dates[0] || ''
  const datesKnown = datesQuery.isSuccess || datesQuery.isError

  const { data: repos = [], isLoading: loading } = useQuery({
    queryKey: ['trending-repos', date],
    queryFn: () => fetchTrending(date || undefined),
    enabled: datesKnown,
    staleTime: 5 * 60_000,
    // A new list arrives first and its scores one to two minutes later: keep looking until they are all in, at most
    // 30 times (24/12/2026: the page stood still at "not scored" until it was opened again).
    refetchInterval: q => date === dates[0] && q.state.dataUpdateCount < 30 && q.state.data?.some(r => !r.impact_score) ? 10_000 : false,
  })
  const scoring = date === dates[0] && repos.some(r => !r.impact_score)

  const currentIndex = dates.indexOf(date)
  const prevDate = currentIndex >= 0 && currentIndex + 1 < dates.length ? dates[currentIndex + 1] : null

  const { data: prevRepos = [] } = useQuery({
    queryKey: ['trending-repos', prevDate],
    queryFn: () => fetchTrending(prevDate || undefined),
    enabled: !!prevDate,
    staleTime: 5 * 60_000,
  })

  function switchMode(m: Mode) {
    setMode(m)
    localStorage.setItem('trending-view-mode', m)
  }

  // The server needs one to two minutes to read GitHub and says nothing when it is done, so we look every 6 s
  // until the list is a different one (it used to look once after 8 s and show yesterday's list again).
  const refresh = useCallback(async () => {
    if (busy.current) return
    busy.current = true; setRefreshing(true); setNothingNew(false)
    let found = false
    try {
      await triggerTrendingRefresh()
      const old = await Promise.all([fetchTrendingDates(), fetchTrending()])
      for (let i = 0; i < 25 && busy.current; i++) {
        await new Promise(r => setTimeout(r, 6000))
        const now = await Promise.all([fetchTrendingDates(), fetchTrending()])
        if (JSON.stringify(now) === JSON.stringify(old)) continue
        queryClient.setQueryData(['trending-dates'], now[0])
        await queryClient.invalidateQueries({ queryKey: ['trending-repos'] })
        setSelectedDate(''); found = true
        break
      }
    } catch { /* offline or refused: the list on screen stays */ }
    if (busy.current) setNothingNew(!found)
    busy.current = false; setRefreshing(false)
  }, [queryClient])
  useEffect(() => () => { busy.current = false }, [])

  // The server reads GitHub twice a day and skips the turn when the network is down (23/12/2026). The page then says
  // so and offers the day's list; it never asks by itself (FE-D04). Days are UTC, like the server's.
  const behind = !!dates[0] && date === dates[0] && dates[0] < new Date().toISOString().slice(0, 10)

  const tierCounts = useMemo(() => {
    const c = { transformative: 0, significant: 0, incremental: 0, niche: 0 }
    repos.forEach(r => { const tier = getTier(r); if (tier) c[tier]++ })
    return c
  }, [repos])

  // A tap on a mark, a tier chip or a heat cell: one repo → its card; several → the filtered list.
  const openList = useCallback<OnFilter>((title, found) => { if (found.length) setList({ title, repos: found }) }, [])

  const fmtDate = (d: string) => {
    const [y, m, dd] = d.split('-').map(Number)
    return y && m && dd ? new Date(y, m - 1, dd).toLocaleDateString(i18n.language === 'en' ? 'en' : 'vi', { weekday: 'short', day: 'numeric', month: 'numeric', year: 'numeric' }) : d
  }

  const champion = repos[0] ?? null
  const rest = repos.slice(1)
  const single = list?.repos.length === 1 ? list.repos[0] : null

  return (
    <div className="tr-page">
      <PageHeader title={t('trending.title')} />

      <div className="tr-controls">
        <Segmented
          label={t('trending.view')} value={mode} onChange={switchMode} className="tr-mode"
          options={[{ value: 'chart', label: t('trending.chart_mode'), icon: 'stats' }, { value: 'grid', label: t('trending.grid_mode'), icon: 'library' }]}
        />
        {dates.length > 0 && (
          <label className="tr-date">
            <span className="u-sr">{t('trending.day')}</span>
            <select value={date} onChange={e => setSelectedDate(e.target.value)}>
              {dates.map(d => <option key={d} value={d}>{fmtDate(d)}</option>)}
            </select>
          </label>
        )}
        <Button onClick={refresh} disabled={refreshing} className="tr-refresh" aria-live="polite">
          {refreshing ? t('trending.refreshing') : t('trending.refresh')}
        </Button>
      </div>

      {behind && (
        <p className="tr-behind">
          {refreshing ? t('trending.behind_loading') : t('trending.behind', { day: fmtDate(dates[0]) })}
          {!refreshing && <button type="button" onClick={refresh}>{t('trending.behind_get')}</button>}
        </p>
      )}
      {!refreshing && nothingNew && <p className="tr-behind" role="status">{t('trending.nothing_new')}</p>}
      {!behind && !nothingNew && scoring && <p className="tr-behind" role="status">{t('trending.scoring')}</p>}

      {repos.length > 0 && (
        <div className="tr-tiers" role="group" aria-label={t('trending.by_tier')}>
          {TIER_ORDER.map(tier => (
            <Chip key={tier} disabled={tierCounts[tier] === 0} className="tr-tier"
              onClick={() => openList(t(`trending.tiers.${tier}`), repos.filter(r => getTier(r) === tier))}>
              <i className="tr-tier-dot" style={{ background: TIER_COLORS[tier] }} aria-hidden="true" />
              {t(`trending.tiers.${tier}`)}
              <span className="tr-tier-n">{tierCounts[tier]}</span>
            </Chip>
          ))}
        </div>
      )}
      {repos.length > 0 && <p className="tr-note">{t('trending.ai_disclaimer')}</p>}

      {loading || !datesKnown ? (
        <div className="viz-grid tr-loading" aria-busy="true">
          {Array.from({ length: 4 }, (_, i) => <Skeleton key={i} shape="block" className="viz-span-6 tr-sk" />)}
        </div>
      ) : repos.length === 0 ? (
        <EmptyState icon="trending" title={t('trending.no_data')} />
      ) : mode === 'chart' ? (
        <TrendingChartMode repos={repos} prevRepos={prevRepos} onFilter={openList} />
      ) : (
        <div className="tr-grid">
          {champion && <RepoCard repo={champion} hero />}
          {rest.map(r => <RepoCard key={r.id} repo={r} />)}
        </div>
      )}

      <Sheet open={!!list} onClose={() => setList(null)} label={list?.title ?? ''} cancelLabel={t('ui.close')} className="tr-sheet"
        header={single ? undefined : <span className="tr-sheet-h"><b>{list?.title}</b><span>{t('trending.n_repos', { n: list?.repos.length ?? 0 })}</span></span>}>
        <div className="tr-sheet-list">
          {list?.repos.map(r => <RepoCard key={r.id} repo={r} />)}
        </div>
        {!single && <p className="tr-note tr-sheet-note">{t('trending.ai_disclaimer')}</p>}
      </Sheet>
    </div>
  )
}
