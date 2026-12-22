import { useState, useMemo } from 'react'
import { useQueries } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { RepoCard, getTier, trendingHistoryQuery, TIER_ORDER, TIER_COLORS, type Tier } from '../components/TrendingRepoCard'
import {
  ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, Tooltip, Cell, CartesianGrid,
  PieChart, Pie, Sector,
  ScatterChart, Scatter, ZAxis,
  LineChart, Line,
  Treemap,
} from 'recharts'
import type { TrendingRepo, StarPoint } from '../api'
import { Button } from '../ui'
import { AXIS, ChartCard, GRID, GRID_V, TICK, TIP, TIP_LINE, VIZ, VizLegend } from '../ui/chart'
import type { OnFilter } from './TrendingPage'

// Languages: the 7 most common of the day get the first 7 categorical slots, the rest fold into
// "Khác" (a 9th generated hue would not be distinguishable). One map per day, used by every chart,
// so a language keeps its colour across the bubble chart, the language bars and the heat map.
const OTHER = 'var(--c-ink-3)'
function useLangColors(repos: TrendingRepo[]) {
  return useMemo(() => {
    const n = new Map<string, number>()
    repos.forEach(r => { if (r.language) n.set(r.language, (n.get(r.language) ?? 0) + 1) })
    const top = [...n.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 7).map(([l]) => l)
    const m = new Map(top.map((l, i) => [l, VIZ[i]]))
    return { color: (l: string) => m.get(l) ?? OTHER, top }
  }, [repos])
}
type LangColors = ReturnType<typeof useLangColors>

function fmtK(n: number) {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'm'
  if (n >= 1000) return (n / 1000).toFixed(1) + 'k'
  return String(n)
}

const isMobile = () => !window.matchMedia('(min-width: 900px)').matches
function ch(desktop: number, mobile: number) { return isMobile() ? mobile : desktop }

// ── Charts ────────────────────────────────────────────────────────────────────

const CustomCrosshairCursor = (props: any) => {
  // Recharts v3 ScatterChart passes x/y directly (not as a points array)
  const { x, y, width, height, top, left, payload } = props
  const cx = x
  const cy = y
  if (cx === undefined || cy === undefined) return null

  // Estimate active bubble radius from its impact score (0 to 10)
  const score = payload?.[0]?.payload?.score ?? 5
  const r = 4 + (score / 10) * 4
  const padding = 1
  const d = r + padding           // half-side of the square
  const cl = (2 * d) / 3         // corner arm length = 1/3 of full side

  const chartLeft = left ?? 0
  const chartTop = top ?? 0
  const chartWidth = width ?? 0
  const chartHeight = height ?? 0

  const s = 'var(--c-ink-2)'
  const sw = 1.2

  return (
    <g>
      {/* Corner brackets — only the outer-third of each side */}
      <polyline points={`${cx - d + cl},${cy - d} ${cx - d},${cy - d} ${cx - d},${cy - d + cl}`} fill="none" stroke={s} strokeWidth={sw} />
      <polyline points={`${cx + d - cl},${cy - d} ${cx + d},${cy - d} ${cx + d},${cy - d + cl}`} fill="none" stroke={s} strokeWidth={sw} />
      <polyline points={`${cx - d + cl},${cy + d} ${cx - d},${cy + d} ${cx - d},${cy + d - cl}`} fill="none" stroke={s} strokeWidth={sw} />
      <polyline points={`${cx + d - cl},${cy + d} ${cx + d},${cy + d} ${cx + d},${cy + d - cl}`} fill="none" stroke={s} strokeWidth={sw} />
      {/* Crosshair lines from mid-sides outwards */}
      <line x1={cx} y1={cy - d} x2={cx} y2={chartTop}               stroke={s} strokeWidth={sw} strokeDasharray="3 3" />
      <line x1={cx} y1={cy + d} x2={cx} y2={chartTop + chartHeight}  stroke={s} strokeWidth={sw} strokeDasharray="3 3" />
      <line x1={cx - d} y1={cy} x2={chartLeft}              y2={cy}  stroke={s} strokeWidth={sw} strokeDasharray="3 3" />
      <line x1={cx + d} y1={cy} x2={chartLeft + chartWidth} y2={cy}  stroke={s} strokeWidth={sw} strokeDasharray="3 3" />
    </g>
  )
}

// ── Momentum Bubble: X = star delta, Y = total stars (log), size = impact score ───
function ChartMomentum({ repos, onFilter, compact, lang }: { repos: TrendingRepo[]; onFilter: OnFilter; compact?: boolean; lang: LangColors }) {
  const { t } = useTranslation()
  const data = repos
    .filter(r => r.stars > 0 && r.star_delta > 0)
    .map(r => ({
      x:     r.star_delta,
      y:     r.stars,
      z:     Math.max(r.impact_score * 12, 30),
      name:  r.name,
      lang:  r.language,
      delta: r.star_delta,
      stars: r.stars,
      score: r.impact_score,
    }))

  return (
    <>
      <ResponsiveContainer width="100%" height={compact ? ch(260, 220) : ch(360, 260)}>
        <ScatterChart margin={{ top: 12, right: 12, bottom: 30, left: compact ? 0 : 8 }}>
          <CartesianGrid {...GRID} />
          <XAxis
            dataKey="x" type="number" name={t('charts.x_week')} {...AXIS} tickFormatter={fmtK}
            label={{ value: t('charts.x_week'), position: 'insideBottom', offset: -18, fill: 'var(--c-ink-2)', fontSize: 12 }}
          />
          <YAxis
            dataKey="y" type="number" name={t('charts.y_total')} scale="log" domain={['auto', 'auto']} {...AXIS} tickFormatter={fmtK} width={48}
            label={compact ? undefined : { value: t('charts.y_total'), angle: -90, position: 'insideLeft', offset: 4, fill: 'var(--c-ink-2)', fontSize: 12 }}
          />
          <ZAxis dataKey="z" range={[40, 520]} />
          <Tooltip cursor={<CustomCrosshairCursor />}
            content={({ payload }) => {
              if (!payload?.length || isMobile()) return null
              const repo = repos.find(r => r.name === payload[0].payload.name)
              if (!repo) return null
              return (
                <div className="tc-hovercard">
                  <RepoCard repo={repo} />
                </div>
              )
            }}
          />
          <Scatter data={data}
            shape={(props: any) => {
              const { cx, cy, lang: l, name } = props
              // radius grows with the impact score (0–10): 5 → 13 px
              const r = 5 + Math.min(10, Math.max(0, props.payload?.score ?? props.score ?? 0)) * 0.8
              const color = lang.color(l ?? '')
              return (
                <circle cx={cx} cy={cy} r={r} fill={color} fillOpacity={0.85}
                  stroke="var(--c-surface-1)" strokeWidth={1.5}
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    const found = repos.filter(repo => repo.name === name)
                    if (found.length) onFilter(name, found)
                  }}
                />
              )
            }}
          />
        </ScatterChart>
      </ResponsiveContainer>
      <VizLegend items={[...lang.top.map(l => ({ key: l, name: l, color: lang.color(l) })), ...(repos.some(r => r.language && !lang.top.includes(r.language)) ? [{ key: '_', name: t('charts.other'), color: OTHER }] : [])]} />
    </>
  )
}


function ChartBar({ repos, onFilter }: { repos: TrendingRepo[]; onFilter: OnFilter }) {
  const { t } = useTranslation()
  const data = [...repos]
    .sort((a, b) => b.star_delta - a.star_delta)
    .slice(0, 12)
    .map(r => ({ name: r.name.split('/')[1] ?? r.name, fullName: r.name, delta: r.star_delta, tier: getTier(r) }))
    .reverse()
  return (
    <>
      <ResponsiveContainer width="100%" height={ch(320, 300)}>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 12, bottom: 4, left: 4 }} barCategoryGap={4}>
          <CartesianGrid {...GRID_V} />
          <XAxis type="number" {...AXIS} tickFormatter={fmtK} />
          <YAxis type="category" dataKey="name" {...AXIS} tick={{ ...TICK, fill: 'var(--c-ink)' }} width={ch(160, 118)} interval={0} />
          <Tooltip {...TIP} formatter={(v: any) => [`+${fmtK(Number(v))}`, t('charts.star_delta')]} />
          <Bar dataKey="delta" radius={[0, 4, 4, 0]} style={{ cursor: 'pointer' }}
            onClick={(d: any) => {
              const found = repos.filter(r => r.name === d.fullName)
              if (found.length) onFilter(d.fullName, found)
            }}>
            {data.map((d, i) => <Cell key={i} fill={d.tier ? TIER_COLORS[d.tier as Tier] : OTHER} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <TierLegend />
    </>
  )
}

function TierLegend() {
  const { t } = useTranslation()
  return <VizLegend items={TIER_ORDER.map(tier => ({ key: tier, name: t(`trending.tiers.${tier}`), color: TIER_COLORS[tier] }))} />
}

function ChartDonut({ repos, onFilter }: { repos: TrendingRepo[]; onFilter: OnFilter }) {
  const { t } = useTranslation()
  // star-delta buckets are ordinal too: the tier ramp, biggest = strongest
  const buckets = [
    { name: '<100',    min: 0,    max: 99,       color: TIER_COLORS.niche },
    { name: '100–500', min: 100,  max: 499,      color: TIER_COLORS.incremental },
    { name: '500–2k',  min: 500,  max: 1999,     color: TIER_COLORS.significant },
    { name: '2k+',     min: 2000, max: Infinity, color: TIER_COLORS.transformative },
  ]

  const data = buckets.map(b => {
    const bucketRepos = repos.filter(r => r.star_delta >= b.min && r.star_delta <= b.max)
    return {
      ...b,
      count: bucketRepos.length,
      starDeltaSum: bucketRepos.reduce((sum, r) => sum + r.star_delta, 0),
      starsSum: bucketRepos.reduce((sum, r) => sum + r.stars, 0),
    }
  }).filter(d => d.count > 0)

  const totalCount = data.reduce((sum, d) => sum + d.count, 0)
  const totalStars = data.reduce((sum, d) => sum + d.starsSum, 0)
  const maxStarDelta = Math.max(...data.map(d => d.starDeltaSum), 1)
  const maxStars = Math.max(...data.map(d => d.starsSum), 1)

  // Nightingale parameters (stacked radially)
  const innerR1 = ch(25, 16)
  const maxOuterR1 = ch(65, 44) // Inner layer max outer radius
  const maxOuterR2 = ch(105, 78) // Outer layer max outer radius

  const renderInnerRose = (props: any) => {
    const { cx, cy, startAngle, endAngle, fill, payload } = props
    const outerR = innerR1 + Math.sqrt(payload.starDeltaSum / maxStarDelta) * (maxOuterR1 - innerR1)
    return <Sector cx={cx} cy={cy} innerRadius={innerR1} outerRadius={outerR} startAngle={startAngle} endAngle={endAngle} fill={fill} stroke="var(--c-surface-1)" strokeWidth={2} />
  }

  const renderOuterRose = (props: any) => {
    const { cx, cy, startAngle, endAngle, fill, payload } = props
    // Starts exactly at the end of the inner rose (no gap)
    const outerR1 = innerR1 + Math.sqrt(payload.starDeltaSum / maxStarDelta) * (maxOuterR1 - innerR1)
    const outerR2 = outerR1 + Math.sqrt(payload.starsSum / maxStars) * (maxOuterR2 - outerR1)
    return <Sector cx={cx} cy={cy} innerRadius={outerR1} outerRadius={outerR2} startAngle={startAngle} endAngle={endAngle} fill={fill} fillOpacity={0.45} stroke="var(--c-surface-1)" strokeWidth={2} />
  }

  const chartHeight = ch(230, 200)
  const pick = (d: any) => onFilter(t('charts.bucket_title', { name: d.name }), repos.filter(r => r.star_delta >= d.min && r.star_delta <= d.max))
  const pct = (a: number, b: number) => b > 0 ? `${((a / b) * 100).toFixed(0)}%` : '0%'

  return (
    <div className="tc-two">
      {/* 1. Donut (angle = number of repos) */}
      <figure className="tc-fig">
        <figcaption>{t('charts.donut_count')}</figcaption>
        <ResponsiveContainer width="100%" height={chartHeight}>
          <PieChart>
            <Pie isAnimationActive={false} data={data} cx="50%" cy="50%" innerRadius={ch(48, 40)} outerRadius={ch(92, 80)} paddingAngle={0}
              stroke="var(--c-surface-1)" strokeWidth={2} dataKey="count" nameKey="name" style={{ cursor: 'pointer' }} onClick={pick}>
              {data.map((d, i) => <Cell key={i} fill={d.color} />)}
            </Pie>
            <Tooltip {...TIP} formatter={(v: any) => [t('trending.n_repos', { n: Number(v) }), '']} separator="" />
          </PieChart>
        </ResponsiveContainer>
        <VizLegend items={data.map(d => ({ key: d.name, color: d.color, name: `${d.name} · ${pct(d.count, totalCount)}` }))} />
      </figure>

      {/* 2. Nightingale rose (inner radius = stars gained, outer = total stars) */}
      <figure className="tc-fig">
        <figcaption>{t('charts.donut_rose')}</figcaption>
        <ResponsiveContainer width="100%" height={chartHeight}>
          <PieChart>
            <Pie isAnimationActive={false} data={data.map(d => ({ ...d, value: 1 }))} cx="50%" cy="50%" dataKey="value" shape={renderOuterRose} style={{ cursor: 'pointer' }} onClick={pick}>
              {data.map((d, i) => <Cell key={i} fill={d.color} />)}
            </Pie>
            <Pie isAnimationActive={false} data={data.map(d => ({ ...d, value: 1 }))} cx="50%" cy="50%" dataKey="value" shape={renderInnerRose} legendType="none" style={{ cursor: 'pointer' }} onClick={pick}>
              {data.map((d, i) => <Cell key={i} fill={d.color} />)}
            </Pie>
            <Tooltip
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null
                const d = payload[0].payload
                return (
                  <div className="viz-tip">
                    <div className="viz-tip-t">{t('charts.rose_group', { name: d.name })}</div>
                    <div className="viz-tip-row">{t('charts.rose_inner')}: <b>+{fmtK(d.starDeltaSum)} ★</b></div>
                    <div className="viz-tip-row">{t('charts.rose_outer')}: <b>{fmtK(d.starsSum)} ★</b></div>
                  </div>
                )
              }}
            />
          </PieChart>
        </ResponsiveContainer>
        <VizLegend items={data.map(d => ({ key: d.name, color: d.color, name: `${d.name} · ★${fmtK(d.starsSum)} · ${pct(d.starsSum, totalStars)}` }))} />
      </figure>
    </div>
  )
}

function ChartHistogram({ repos, onFilter }: { repos: TrendingRepo[]; onFilter: OnFilter }) {
  const { t } = useTranslation()
  const buckets = [
    { name: '1–3',     filter: (r: TrendingRepo) => r.impact_score >= 1 && r.impact_score <= 3,  color: TIER_COLORS.niche },
    { name: '4–6',     filter: (r: TrendingRepo) => r.impact_score >= 4 && r.impact_score <= 6,  color: TIER_COLORS.incremental },
    { name: '7–8',     filter: (r: TrendingRepo) => r.impact_score >= 7 && r.impact_score <= 8,  color: TIER_COLORS.significant },
    { name: '9–10',    filter: (r: TrendingRepo) => r.impact_score >= 9,                          color: TIER_COLORS.transformative },
    { name: t('charts.pending'), filter: (r: TrendingRepo) => r.impact_score === 0,              color: OTHER },
  ]
  const data = buckets.map(b => ({ name: b.name, color: b.color, count: repos.filter(b.filter).length, filter: b.filter }))
  return (
    <ResponsiveContainer width="100%" height={ch(260, 220)}>
      <BarChart data={data} margin={{ top: 12, right: 8, bottom: 4, left: -8 }}>
        <CartesianGrid {...GRID} />
        <XAxis dataKey="name" {...AXIS} tick={{ ...TICK, fill: 'var(--c-ink)' }} interval={0} />
        <YAxis {...AXIS} allowDecimals={false} width={40} />
        <Tooltip {...TIP} formatter={(v: any) => [t('trending.n_repos', { n: Number(v) }), '']} separator="" />
        <Bar dataKey="count" radius={[4, 4, 0, 0]} style={{ cursor: 'pointer' }}
          onClick={(d: any) => {
            const found = repos.filter(d.filter)
            onFilter(`${t('charts.impact_dist')} ${d.name}`, found)
          }}>
          {data.map((d, i) => <Cell key={i} fill={d.color} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

function ChartLang({ repos, onFilter, lang }: { repos: TrendingRepo[]; onFilter: OnFilter; lang: LangColors }) {
  const { t } = useTranslation()
  const map = new Map<string, { count: number; total: number }>()
  repos.forEach(r => {
    if (!r.language) return
    const e = map.get(r.language) ?? { count: 0, total: 0 }
    e.count++; e.total += r.impact_score
    map.set(r.language, e)
  })
  const data = [...map.entries()]
    .map(([l, { count, total }]) => ({ lang: l, count, avg: +(total / count).toFixed(1) }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10)
    .reverse()
  return (
    <ResponsiveContainer width="100%" height={ch(320, 300)}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 12, bottom: 4, left: 4 }} barCategoryGap={4}>
        <CartesianGrid {...GRID_V} />
        <XAxis type="number" {...AXIS} allowDecimals={false} />
        <YAxis type="category" dataKey="lang" {...AXIS} tick={{ ...TICK, fill: 'var(--c-ink)' }} width={96} interval={0} />
        <Tooltip {...TIP} formatter={(v: any, name: any) => [name === 'count' ? t('trending.n_repos', { n: Number(v) }) : `${v}/10`, name === 'count' ? '' : t('charts.avg_impact')]} separator="" />
        <Bar dataKey="count" radius={[0, 4, 4, 0]} style={{ cursor: 'pointer' }}
          onClick={(d: any) => onFilter(d.lang, repos.filter(r => r.language === d.lang))}>
          {data.map((d, i) => <Cell key={i} fill={lang.color(d.lang)} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

function ChartLines({ top, history, loading, onFilter }: { top: TrendingRepo[]; history: Map<string, StarPoint[]>; loading: boolean; onFilter: OnFilter }) {
  const allDates = useMemo(() => {
    const s = new Set<string>()
    top.forEach(r => (history.get(r.id) ?? []).forEach(p => s.add(p.sampled_at.slice(0, 10))))
    return [...s].sort()
  }, [top, history])

  // Normalize: show star gain since first recorded snapshot per repo
  const baseline = useMemo(() => {
    const b: Record<string, number> = {}
    top.forEach(r => {
      const pts = [...(history.get(r.id) ?? [])].sort((a, b2) => a.sampled_at.localeCompare(b2.sampled_at))
      if (pts.length) b[r.name] = pts[0].stars
    })
    return b
  }, [top, history])

  const { t } = useTranslation()
  if (loading) return <div className="viz-empty">{t('charts.loading_history')}</div>
  if (!allDates.length) return <div className="viz-empty">{t('charts.no_history')}</div>

  const data = allDates.map(d => {
    const row: Record<string, any> = { date: d }
    top.forEach(r => {
      const pt = (history.get(r.id) ?? []).find(p => p.sampled_at.slice(0, 10) === d)
      const base = baseline[r.name] ?? 0
      if (pt) row[r.name] = pt.stars - base
    })
    return row
  })
  // Top-5 repos: one categorical slot each, in a fixed order (by star gain of the day).
  return (
    <>
      <ResponsiveContainer width="100%" height={ch(300, 220)}>
        <LineChart data={data} margin={{ top: 10, right: 12, bottom: 0, left: 0 }}>
          <CartesianGrid {...GRID} />
          <XAxis dataKey="date" {...AXIS} tickFormatter={(d: string) => `${+d.slice(8, 10)}/${+d.slice(5, 7)}`} minTickGap={20} />
          <YAxis {...AXIS} tickFormatter={fmtK} width={56} />
          <Tooltip {...TIP_LINE} formatter={(v: any, name: any) => [t('charts.stars_gain', { n: fmtK(Number(v)) }), String(name).split('/')[1] ?? name]} />
          {top.map((r, i) => (
            <Line key={r.id} type="monotone" dataKey={r.name}
              stroke={VIZ[i]} strokeWidth={2} dot={false} connectNulls
              activeDot={{ r: 5, stroke: 'var(--c-surface-1)', strokeWidth: 2, style: { cursor: 'pointer' }, onClick: () => onFilter(r.name, [r]) } as any}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
      <VizLegend items={top.map((r, i) => ({ key: r.id, name: r.name.split('/')[1] ?? r.name, color: VIZ[i] }))} />
    </>
  )
}

function ChartSlope({ repos, history, loading, onFilter }: { repos: TrendingRepo[]; history: Map<string, StarPoint[]>; loading: boolean; onFilter: OnFilter }) {
  const data = useMemo(() => {
    return [...repos]
      .sort((a, b) => b.star_delta - a.star_delta)
      .slice(0, 12)
      .map(r => {
        const pts = [...(history.get(r.id) ?? [])].sort((a, b) => a.sampled_at.localeCompare(b.sampled_at))
        if (pts.length < 2) return null
        return { name: r.name.split('/')[1] ?? r.name, fullName: r.name, delta: pts[pts.length - 1].stars - pts[0].stars }
      })
      .filter((x): x is { name: string; fullName: string; delta: number } => x !== null)
      .sort((a, b) => b.delta - a.delta)
  }, [repos, history])

  const { t } = useTranslation()
  if (loading) return <div className="viz-empty">{t('charts.loading_history')}</div>
  if (!data.length) return <div className="viz-empty">{t('charts.no_history')}</div>

  return (
    <ResponsiveContainer width="100%" height={ch(300, 240)}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: ch(24, 12), bottom: 4, left: 4 }} barCategoryGap={4}>
        <CartesianGrid {...GRID_V} />
        <XAxis type="number" {...AXIS} tickFormatter={fmtK} />
        <YAxis type="category" dataKey="name" {...AXIS} tick={{ ...TICK, fill: 'var(--c-ink)' }} width={ch(140, 118)} interval={0} />
        <Tooltip {...TIP} formatter={(v: any) => [`+${fmtK(Number(v))}`, t('charts.net_growth')]} />
        <Bar dataKey="delta" radius={[0, 4, 4, 0]} style={{ cursor: 'pointer' }}
          onClick={(d: any) => {
            const found = repos.filter(r => r.name === d.fullName)
            if (found.length) onFilter(d.fullName, found)
          }}>
          {data.map((d, i) => <Cell key={i} fill={d.delta >= 0 ? 'var(--viz-1)' : 'var(--viz-bad)'} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

function ChartTopics({ repos, prevRepos = [], onFilter }: { repos: TrendingRepo[]; prevRepos?: TrendingRepo[]; onFilter: OnFilter }) {
  const [hovered, setHovered] = useState<number | null>(null)

  const data = useMemo(() => {
    const freq = new Map<string, number>()
    repos.forEach(r => r.topics.forEach(t => freq.set(t, (freq.get(t) ?? 0) + 1)))
    return [...freq.entries()].sort((a, b) => b[1] - a[1]).slice(0, 40).map(([name, size]) => ({ name, size }))
  }, [repos])

  const total = useMemo(() => data.reduce((s, d) => s + d.size, 0), [data])
  const maxSize = useMemo(() => Math.max(1, ...data.map(d => d.size)), [data])

  const prevFreq = useMemo(() => {
    const freq = new Map<string, number>()
    prevRepos.forEach(r => r.topics.forEach(t => freq.set(t, (freq.get(t) ?? 0) + 1)))
    return freq
  }, [prevRepos])

  const prevTotal = useMemo(() => Array.from(prevFreq.values()).reduce((s, v) => s + v, 0), [prevFreq])

  const { t } = useTranslation()
  if (data.length < 5) return <div className="viz-empty">{t('charts.no_topics')}</div>

  // Area already encodes frequency; the tint repeats it (one hue, ≤ 46 % into the card) so the labels
  // stay ink on a light tint: ≥ 7:1 in every theme.
  return (
    <ResponsiveContainer width="100%" height={ch(280, 240)}>
      <Treemap data={data} dataKey="size" aspectRatio={isMobile() ? 4 / 3 : 16 / 5} isAnimationActive={false}
        content={(props: any) => {
          const { x, y, width, height, name, size, index, depth } = props
          if (depth !== 1 || !name || !width || !height || width < 4 || height < 4) return <g />

          const pctVal = total > 0 ? (size / total) * 100 : 0
          const pct = `${pctVal.toFixed(0)}%`

          const hasDelta = prevRepos && prevRepos.length > 0
          let deltaSize = 0
          let deltaPct = 0
          if (hasDelta) {
            const prevSize = prevFreq.get(name) ?? 0
            deltaSize = size - prevSize
            const prevPctVal = prevTotal > 0 ? (prevSize / prevTotal) * 100 : 0
            deltaPct = pctVal - prevPctVal
          }

          const isHovered = hovered === index
          const tint = Math.round(12 + (size / maxSize) * 30) + (isHovered ? 10 : 0)
          // Size the label to the TILE (not the name length) so it stays a
          // readable 10–13px, then truncate the name to whatever fits the width —
          // shows a (possibly clipped) name instead of hiding it entirely.
          const nameFontSize = Math.min(13, Math.max(10, Math.round(width / 8)))
          const canShow = width > 34 && height > 17
          const maxChars = Math.max(1, Math.floor(width / (nameFontSize * 0.58)))
          const label = name.length > maxChars ? name.slice(0, maxChars - 1) + '…' : name

          return (
            <g
              onMouseEnter={() => setHovered(index)}
              onMouseLeave={() => setHovered(null)}
              onClick={() => onFilter(`#${name}`, repos.filter(r => r.topics.includes(name)))}
              style={{ cursor: 'pointer' }}
            >
              <rect x={x} y={y} width={width} height={height} rx={4}
                fill={`color-mix(in srgb, var(--viz-heat) ${tint}%, var(--c-surface-1))`}
                stroke="var(--c-surface-1)" strokeWidth={2}
              />
              {canShow && (
                <>
                  <text
                    x={x + width / 2} y={y + height / 2 - (height > 36 ? 7 : 0)}
                    textAnchor="middle" dominantBaseline="middle"
                    fontSize={nameFontSize} fontWeight={700} fill="var(--c-ink)"
                    style={{ pointerEvents: 'none' }}
                  >{label}</text>

                  {height > 36 && (
                    <>
                      <text className="tc-flip-text"
                        x={x + width / 2} y={y + height / 2 + 10}
                        textAnchor="middle" dominantBaseline="middle"
                        fontSize={11} fill="var(--c-ink-2)"
                        style={{ opacity: isHovered ? 0 : 1, transform: isHovered ? 'scaleX(0)' : 'scaleX(1)' }}
                      >
                        <tspan fill="var(--c-ink)">{pct}</tspan>
                        {hasDelta && (
                          <tspan fill={deltaPct < 0 ? 'var(--c-ink-2)' : 'var(--c-ink)'} dx={4} fontWeight="bold">
                            ({deltaPct > 0 ? '+' : (deltaPct < 0 ? '' : '+')}{deltaPct.toFixed(0)}%)
                          </tspan>
                        )}
                      </text>

                      <text className="tc-flip-text"
                        x={x + width / 2} y={y + height / 2 + 10}
                        textAnchor="middle" dominantBaseline="middle"
                        fontSize={11} fill="var(--c-ink-2)"
                        style={{ opacity: isHovered ? 1 : 0, transform: isHovered ? 'scaleX(1)' : 'scaleX(0)' }}
                      >
                        <tspan fill="var(--c-ink)">{t('trending.n_repos', { n: size })}</tspan>
                        {hasDelta && (
                          <tspan fill={deltaSize < 0 ? 'var(--c-ink-2)' : 'var(--c-ink)'} dx={4} fontWeight="bold">
                            ({deltaSize > 0 ? '+' : (deltaSize < 0 ? '' : '+')}{deltaSize})
                          </tspan>
                        )}
                      </text>
                    </>
                  )}
                </>
              )}
            </g>
          )
        }}
      />
    </ResponsiveContainer>
  )
}

function ChartHeatmap({ repos, onFilter, lang }: { repos: TrendingRepo[]; onFilter: OnFilter; lang: LangColors }) {
  const langMap = useMemo(() => {
    const m = new Map<string, number>()
    repos.forEach(r => { if (r.language) m.set(r.language, (m.get(r.language) ?? 0) + 1) })
    return m
  }, [repos])
  const langs = [...langMap.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([l]) => l)

  const grid = useMemo(() => {
    const g: Record<string, Record<string, number>> = {}
    langs.forEach(l => { g[l] = {} })
    repos.forEach(r => {
      const tier = getTier(r)
      if (!tier || !r.language || !g[r.language]) return
      g[r.language][tier] = (g[r.language][tier] ?? 0) + 1
    })
    return g
  }, [repos, langs])

  const maxVal = Math.max(1, ...langs.flatMap(l => TIER_ORDER.map(tier => grid[l]?.[tier] ?? 0)))
  const { t } = useTranslation()
  if (!langs.length) return <div className="viz-empty">{t('charts.not_enough_data')}</div>

  return (
    <div className="tc-heatmap">
      <table>
        <thead>
          <tr>
            <th />
            {TIER_ORDER.map(tier => (
              <th key={tier} scope="col"><i className="viz-dot" style={{ background: TIER_COLORS[tier] }} aria-hidden="true" />{t(`trending.tiers.${tier}`)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {langs.map(l => (
            <tr key={l}>
              <th scope="row">
                <button type="button" className="tc-heat-lang" onClick={() => onFilter(l, repos.filter(r => r.language === l))}>
                  <i className="viz-dot" style={{ background: lang.color(l) }} aria-hidden="true" />{l}
                </button>
              </th>
              {TIER_ORDER.map(tier => {
                const v = grid[l]?.[tier] ?? 0
                // One hue whose share encodes the count; capped at 70 % so the ink number stays ≥ 5:1.
                const intensity = v === 0 ? 0 : Math.round(12 + (v / maxVal) * 58)
                return (
                  <td key={tier}>
                    {v > 0 ? (
                      <button type="button" className="tc-heat-cell"
                        style={{ background: `color-mix(in srgb, var(--viz-heat) ${intensity}%, var(--c-surface-1))` }}
                        aria-label={`${l} × ${t(`trending.tiers.${tier}`)}: ${t('trending.n_repos', { n: v })}`}
                        onClick={() => onFilter(`${l} × ${t(`trending.tiers.${tier}`)}`, repos.filter(r => r.language === l && getTier(r) === tier))}
                      >{v}</button>
                    ) : <span className="tc-heat-cell tc-heat-cell--0">—</span>}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ── Dashboard ─────────────────────────────────────────────────────────────────

export default function TrendingChartMode({ repos, prevRepos = [], onFilter }: { repos: TrendingRepo[]; prevRepos?: TrendingRepo[]; onFilter: OnFilter }) {
  const { t } = useTranslation()
  const [bubbleExpanded, setBubbleExpanded] = useState(false)
  const lang = useLangColors(repos)
  const m = isMobile()

  // Star history of the day's top 5 (by star gain): one shared query per repo (FE-D01), so the
  // sparklines and hover cards reuse it instead of asking again.
  const top5 = useMemo(() => [...repos].sort((a, b) => b.star_delta - a.star_delta).slice(0, 5), [repos])
  const historyQueries = useQueries({ queries: top5.map(r => trendingHistoryQuery(r.id)) })
  const historyLoading = historyQueries.some(q => q.isLoading)
  const historyKey = historyQueries.map(q => q.dataUpdatedAt).join(',')
  const history = useMemo(() => {
    const m = new Map<string, StarPoint[]>()
    top5.forEach((r, i) => { const d = historyQueries[i]?.data; if (d) m.set(r.id, d) })
    return m
  }, [top5, historyKey])

  return (
    <div className="viz-grid tc-dashboard">
      <ChartCard
        id="tc-momentum" lazy={m ? 300 : 340} title={t('charts.momentum')} sub={t('charts.momentum_sub')} span={bubbleExpanded ? 12 : 4}
        actions={
          <Button variant="ghost" icon={bubbleExpanded ? 'chevron-up' : 'chevron-down'} onClick={() => setBubbleExpanded(v => !v)} aria-expanded={bubbleExpanded} className="tc-expand">
            {bubbleExpanded ? t('charts.collapse') : t('charts.expand')}
          </Button>
        }
      >
        <ChartMomentum repos={repos} onFilter={onFilter} compact={!bubbleExpanded} lang={lang} />
      </ChartCard>

      <ChartCard id="tc-gains" lazy={m ? 330 : 350} title={t('charts.top_star_gains')} span={bubbleExpanded ? 12 : 8}>
        <ChartBar repos={repos} onFilter={onFilter} />
      </ChartCard>

      <ChartCard id="tc-lang" lazy={m ? 300 : 320} title={t('charts.languages')} span={6}>
        <ChartLang repos={repos} onFilter={onFilter} lang={lang} />
      </ChartCard>

      <ChartCard id="tc-heat" lazy={480} title={t('charts.impact_lang')} span={6}>
        <ChartHeatmap repos={repos} onFilter={onFilter} lang={lang} />
      </ChartCard>

      <ChartCard id="tc-dist" lazy={m ? 560 : 300} title={t('charts.star_delta_dist')} span={8}>
        <ChartDonut repos={repos} onFilter={onFilter} />
      </ChartCard>

      <ChartCard id="tc-impact" lazy={m ? 220 : 260} title={t('charts.impact_dist')} span={4}>
        <ChartHistogram repos={repos} onFilter={onFilter} />
      </ChartCard>

      <ChartCard id="tc-lines" lazy={m ? 250 : 330} title={t('charts.growth_lines')} span={8}>
        <ChartLines top={top5} history={history} loading={historyLoading} onFilter={onFilter} />
      </ChartCard>

      <ChartCard id="tc-net" lazy={m ? 240 : 300} title={t('charts.net_velocity')} span={4}>
        <ChartSlope repos={repos} history={history} loading={historyLoading} onFilter={onFilter} />
      </ChartCard>

      <ChartCard id="tc-topics" lazy={m ? 240 : 280} title={t('charts.topics')} span={12}>
        <ChartTopics repos={repos} prevRepos={prevRepos} onFilter={onFilter} />
      </ChartCard>
    </div>
  )
}
