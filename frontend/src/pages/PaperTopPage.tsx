import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Mast, useStill } from '../paper/Mast'
import { DigestText, useDigest } from '../paper/Digest'
import { dayOf } from '../paper/paper'
import { papersOf, weeksQuery, type TopPaper, type TopWeek } from '../paper/feeds'

function Ranked({ p, week }: { p: TopPaper; week: string }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const digest = useDigest(p.arxiv?.slice('https://arxiv.org/abs/'.length) ?? `top:${week}:${p.rank}`)
  return (
    <li className="np-rank">
      <span className="np-no" aria-hidden="true">{p.rank}</span>
      <div>
        <h2 lang="en">{p.name}</h2>
        {digest && <DigestText d={digest} />}
        {(!digest || open) && <p lang="en">{p.sum}</p>}
        {p.points.length > 0 && (!digest || open) && (
          <details>
            <summary>{t('paper.points', { n: p.points.length })}</summary>
            <ul lang="en">{p.points.map(x => <li key={x.text}>{x.head && <b>{x.head}. </b>}{x.text}</li>)}</ul>
          </details>
        )}
        <div className="np-acts">
          {digest && <button type="button" className="np-more" aria-expanded={open} onClick={() => setOpen(!open)}>{t(open ? 'paper.fold' : 'paper.read_source')}</button>}
          {p.url && p.url !== p.arxiv && <a className="np-more" href={p.url} target="_blank" rel="noreferrer noopener">{t(p.url.startsWith('https://academy.dair.ai/') ? 'paper.on_dair' : 'paper.read_original')}</a>}
          {p.arxiv && <a className="np-more" href={p.arxiv} target="_blank" rel="noreferrer noopener">{t('paper.on_arxiv')}</a>}
        </div>
      </div>
    </li>
  )
}

/** /explore/top "Top 10": the ten papers DAIR.AI picks each week, in their order. ?week=YYYY-MM-DD opens an older week. */
export default function PaperTopPage() {
  const { t, i18n } = useTranslation()
  const still = useStill()
  const [params, setParams] = useSearchParams()
  const { data: weeks, isError, isFetching, refetch } = useQuery(weeksQuery)
  const at = Math.max(0, weeks?.findIndex(w => w.id === params.get('week')) ?? 0), week = weeks?.[at]
  const papers = week ? papersOf(week) : []
  const go = (i: number) => setParams(i ? { week: weeks![i].id } : {}, { replace: true })
  const d = (iso: string) => dayOf(iso).toLocaleDateString(i18n.language === 'en' ? 'en' : 'vi', { day: 'numeric', month: 'numeric' })
  const range = (w: TopWeek) => t('paper.week', { from: d(w.from), to: d(w.id) })
  return (
    <div className="np" data-still={still || undefined}>
      <Mast date={week?.id} left={t('paper.top_line')} right={week && range(week)} />
      {isError ? <div className="np-wait"><p>{t('paper.feed_failed', { src: 'DAIR.AI' })}</p><button type="button" className="np-copy" disabled={isFetching} onClick={() => refetch()}>{t('paper.retry')}</button></div>
        : !weeks ? <p className="np-wait" aria-busy="true">{t('paper.loading_papers')}</p> : (
          <>
            <div className="np-weeks">
              <button type="button" className="np-more" disabled={at === weeks.length - 1} onClick={() => go(at + 1)}>{t('paper.week_before')}</button>
              <select aria-label={t('paper.pick_week')} value={week!.id} onChange={e => go(weeks.findIndex(w => w.id === e.target.value))}>{weeks.map(w => <option key={w.id} value={w.id}>{range(w)}</option>)}</select>
              <button type="button" className="np-more" disabled={at === 0} onClick={() => go(at - 1)}>{t('paper.week_after')}</button>
            </div>
            <ol className="np-top" key={week!.id}>{papers.map(p => <Ranked key={p.rank} p={p} week={week!.id} />)}</ol>
            <p className="np-credit"><a href="https://github.com/dair-ai/AI-Papers-of-the-Week" target="_blank" rel="noreferrer noopener">{t('paper.top_credit')}</a></p>
          </>
        )}
    </div>
  )
}
