import { useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { fetchTrendingHistory } from '../api'
import type { TrendingRepo, StarPoint } from '../api'
import { Icon } from '../ui'
import { VIZ_ORD, useNear } from '../ui/chart'
import './TrendingRepoCard.css'

export type Tier = 'transformative' | 'significant' | 'incremental' | 'niche'
export const TIER_ORDER: Tier[] = ['transformative', 'significant', 'incremental', 'niche']
/** Impact tier is ordinal: one hue, strongest = most important (validated ramp, ≥ 3:1 on the card). */
export const TIER_COLORS: Record<Tier, string> = {
  transformative: VIZ_ORD[0], significant: VIZ_ORD[1], incremental: VIZ_ORD[2], niche: VIZ_ORD[3],
}

export function getTier(repo: TrendingRepo): Tier | '' {
  if ((TIER_ORDER as string[]).includes(repo.impact_label)) return repo.impact_label as Tier
  if (repo.impact_score >= 8) return 'transformative'
  if (repo.impact_score >= 6) return 'significant'
  if (repo.impact_score >= 4) return 'incremental'
  if (repo.impact_score >= 1) return 'niche'
  return ''
}

/**
 * Star history of one repo. One shared react-query key per repo, so the dashboard's growth charts,
 * every card's sparkline and the hover card ask the server once (FE-D01), same URL as before (FE-R04).
 */
export const trendingHistoryQuery = (id: string) => ({
  queryKey: ['trending-history', id] as const,
  queryFn: () => fetchTrendingHistory(id),
  staleTime: 5 * 60_000,
})

export function Sparkline({ repoId, large }: { repoId: string; large?: boolean }) {
  // asks for the history only when the card is about to be seen (a grid of 25 cards ≠ 25 requests on open)
  const box = useRef<HTMLSpanElement>(null)
  const near = useNear(box)
  const { data: points = [] } = useQuery({ ...trendingHistoryQuery(repoId), enabled: near })
  const W = large ? 140 : 80
  const H = large ? 40 : 24
  return <span ref={box} className="tr-spark-box" style={{ width: W, height: H }}>{points.length >= 2 && <SparkSvg points={points} W={W} H={H} />}</span>
}

function SparkSvg({ points, W, H }: { points: StarPoint[]; W: number; H: number }) {
  const stars = points.map(p => p.stars)
  const min = Math.min(...stars)
  const max = Math.max(...stars)
  const range = max - min || 1

  const pts = points
    .map((p, i) => {
      const x = (i / (points.length - 1)) * W
      const y = H - ((p.stars - min) / range) * (H - 2) - 1
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')

  return (
    <svg width={W} height={H} className="tr-spark" aria-hidden="true">
      <polyline points={pts} fill="none" stroke="var(--viz-1)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}

export function RepoCard({ repo, hero }: { repo: TrendingRepo; hero?: boolean }) {
  const { t, i18n } = useTranslation()
  const nf = new Intl.NumberFormat(i18n.language === 'en' ? 'en' : 'vi')
  const slash = repo.name.indexOf('/')
  const owner = slash >= 0 ? repo.name.slice(0, slash) : ''
  const repoName = slash >= 0 ? repo.name.slice(slash + 1) : repo.name
  const hasAI = repo.problem_solved || repo.tech_used || repo.simple_flow
  const tier = getTier(repo)

  return (
    <article className={hero ? 'tr-card tr-card--hero' : 'tr-card'} data-tier={tier || undefined}>
      <div className="tr-card-head">
        <h3 className="tr-card-name">
          {owner && <span className="tr-card-owner">{owner}/</span>}
          <span>{repoName}</span>
        </h3>
        <span className="tr-card-stars u-num">
          <span aria-label={t('trending.stars_n', { n: repo.stars })}>★ {nf.format(repo.stars)}</span>
          {repo.star_delta > 0 && <span className="tr-card-delta">+{nf.format(repo.star_delta)}</span>}
        </span>
      </div>

      <div className="tr-card-meta">
        {tier && (
          <span className="tr-tag tr-tag--tier">
            <i className="tr-tier-dot" style={{ background: TIER_COLORS[tier] }} aria-hidden="true" />
            {t(`trending.tiers.${tier}`)}
            {repo.impact_score > 0 && <span className="tr-tag-score">{repo.impact_score}/10</span>}
          </span>
        )}
        {repo.language && <span className="tr-tag">{repo.language}</span>}
        {repo.topics.slice(0, 4).map(t2 => <span key={t2} className="tr-tag tr-tag--topic">{t2}</span>)}
      </div>

      <dl className="tr-card-ai">
        {hasAI ? (
          <>
            {repo.problem_solved && <div className="tr-card-ai-row"><dt>{t('trending.solved')}</dt><dd>{repo.problem_solved}</dd></div>}
            {repo.tech_used && <div className="tr-card-ai-row"><dt>{t('trending.technology')}</dt><dd>{repo.tech_used}</dd></div>}
            {repo.simple_flow && <div className="tr-card-ai-row"><dt>{t('trending.flow')}</dt><dd>{repo.simple_flow}</dd></div>}
          </>
        ) : (
          <div className="tr-card-pending">{t('trending.ai_pending')}</div>
        )}
      </dl>

      <div className="tr-card-foot">
        <Sparkline repoId={repo.id} large={hero} />
        <a href={repo.url} target="_blank" rel="noopener noreferrer" className="tr-card-link" aria-label={t('trending.open_github', { name: repo.name })}>
          github.com <Icon name="chevron-right" />
        </a>
      </div>
    </article>
  )
}
