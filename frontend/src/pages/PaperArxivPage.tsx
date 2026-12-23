import { useState } from 'react'
import { useInfiniteQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ROUTES } from '../routes'
import { Mast, useStill } from '../paper/Mast'
import { DigestText, useDigest } from '../paper/Digest'
import { dayOf } from '../paper/paper'
import { TOPICS, papersQuery, topicOf, type Paper, type Topic } from '../paper/feeds'

const localDay = (at: string) => { const d = new Date(at); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }

function Entry({ p }: { p: Paper }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const digest = useDigest(p.id)
  const topic = topicOf(p.cat), more = p.authors.length - 3
  return (
    <article className="np-paper">
      <a className="np-paper-a" href={p.url} target="_blank" rel="noreferrer noopener">
        <span className="np-kick">{t(`paper.topic_${topic ?? 'other'}`)}</span>
        <h3 lang="en">{p.title}</h3>
      </a>
      <p className="np-by">{p.authors.slice(0, 3).join(', ')}{more > 0 && ` ${t('paper.more_authors', { n: more })}`}</p>
      {digest && <DigestText d={digest} />}
      {(!digest || open) && <p className={open ? undefined : 'np-clip'} lang="en">{p.sum}</p>}
      <div className="np-acts">
        <button type="button" className="np-more" aria-expanded={open} onClick={() => setOpen(!open)}>{t(open ? 'paper.fold' : digest ? 'paper.read_source' : 'paper.read_abstract')}</button>
        {p.code && <a className="np-more" href={p.code} target="_blank" rel="noreferrer noopener">{t('paper.get_code')}</a>}
      </div>
    </article>
  )
}

/** /explore/arxiv: new technology papers on arXiv, newest first, under the day they were sent in. ?topic= narrows them. */
export default function PaperArxivPage() {
  const { t, i18n } = useTranslation()
  const still = useStill()
  const [params] = useSearchParams()
  const topic: Topic = TOPICS.find(x => x === params.get('topic')) ?? TOPICS[0]
  const { data, isError, isFetching, isFetchingNextPage, hasNextPage, fetchNextPage, refetch } = useInfiniteQuery(papersQuery(topic))
  // while someone reads, new papers push the list down: the next hundred then starts with some already shown
  const seen = new Set<string>(), days = new Map<string, Paper[]>()
  for (const p of data?.pages.flat() ?? []) {
    if (seen.has(p.id)) continue
    seen.add(p.id)
    const d = localDay(p.at); days.set(d, [...days.get(d) ?? [], p])
  }
  const day = (iso: string) => dayOf(iso).toLocaleDateString(i18n.language === 'en' ? 'en' : 'vi', { weekday: 'long', day: 'numeric', month: 'numeric' })
  return (
    <div className="np" data-still={still || undefined}>
      <Mast date={[...days.keys()][0]} left={t('paper.arxiv_line')} right={data && t('paper.arxiv_count', { n: seen.size })} />
      <nav className="np-days" aria-label={t('paper.pick_topic')}>
        {TOPICS.map(x => <Link key={x} to={x === TOPICS[0] ? ROUTES.arxiv : `${ROUTES.arxiv}?topic=${x}`} replace aria-current={x === topic || undefined}>{t(`paper.topic_${x}`)}</Link>)}
      </nav>
      {!data && !isError && <p className="np-wait" aria-busy="true">{t('paper.loading_papers')}</p>}
      {[...days].map(([d, list]) => (
        <section key={d} className="np-day">
          <h2>{day(d)}</h2>
          <div className="np-feed">{list.map(p => <Entry key={p.id} p={p} />)}</div>
        </section>
      ))}
      {isError ? (
        <div className="np-wait"><p>{t('paper.feed_failed', { src: 'arXiv' })}</p><button type="button" className="np-copy" disabled={isFetching} onClick={() => data ? fetchNextPage() : refetch()}>{t('paper.retry')}</button></div>
      ) : hasNextPage && <div className="np-wait"><button type="button" className="np-copy" disabled={isFetchingNextPage} onClick={() => fetchNextPage()}>{t(isFetchingNextPage ? 'paper.loading_papers' : 'paper.more_papers')}</button></div>}
      {data && <p className="np-credit"><a href="https://arxiv.org" target="_blank" rel="noreferrer noopener">{t('paper.arxiv_credit')}</a></p>}
    </div>
  )
}
