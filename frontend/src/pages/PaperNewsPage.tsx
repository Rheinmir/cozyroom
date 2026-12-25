import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ROUTES } from '../routes'
import { CopyJob, Mast, useStill } from '../paper/Mast'
import { LivePhoto } from '../paper/LivePhoto'
import { DayLookButton } from '../shell/DayLook'
import { dayOf, issueQuery, issuesQuery, type NewsItem } from '../paper/paper'

function Story({ item, lead, photo, short }: { item: NewsItem; lead?: boolean; photo?: boolean; short?: boolean }) {
  const { t } = useTranslation()
  const H = lead ? 'h2' : 'h3'
  return (
    <a className={`np-st${lead ? ' np-lead' : ''}`} href={item.url} target="_blank" rel="noreferrer noopener">
      {photo && item.photo && <LivePhoto photo={item.photo} />}
      <span className="np-kick">{item.topic}</span>
      <H>{item.title}</H>
      {!short && <p>{item.sum}</p>}
      <span className="np-by">{t('paper.by', { src: item.src })}</span>
    </a>
  )
}

const useDay = () => {
  const { i18n } = useTranslation()
  return (iso: string) => dayOf(iso).toLocaleDateString(i18n.language === 'en' ? 'en' : 'vi', { weekday: 'long', day: 'numeric', month: 'numeric' })
}

function OldIssue({ date }: { date: string }) {
  const { t } = useTranslation()
  const day = useDay()
  const { data } = useQuery(issueQuery(date))
  const [open, setOpen] = useState(false)
  return (
    <div className="np-old">
      <div className="np-old-h">
        <h3>{day(date)}</h3>
        <button type="button" className="np-more" aria-expanded={open} onClick={() => setOpen(!open)}>{t(open ? 'paper.fold' : 'paper.unfold')}</button>
      </div>
      <div className="np-old-l">{data?.news.map(n => <Story key={n.id} item={n} short={!open} />)}</div>
    </div>
  )
}

/**
 * /explore/news "Điểm tin": the front page. The newest issue, or ?so=YYYY-MM-DD for an older one. The lead story has
 * the wide middle column; no issue ever disappears: the two before it are printed below, the rest are links.
 */
export default function PaperNewsPage() {
  const { t } = useTranslation()
  const day = useDay()
  const still = useStill()
  const [params] = useSearchParams()
  const { data: issues, isError } = useQuery(issuesQuery)
  const date = issues?.find(i => i.date === params.get('so'))?.date ?? issues?.[0]?.date
  const { data: issue, isError: noIssue } = useQuery(issueQuery(date))
  // the jobs for agents stay until an issue brings new ones
  const jobDay = issues?.find(i => date && i.date <= date && i.jobs > 0)?.date
  const { data: jobIssue } = useQuery(issueQuery(jobDay))
  const jobs = jobIssue?.jobs ?? []
  const older = issues?.filter(i => date && i.date < date) ?? []
  const news = issue?.news ?? []
  const words = news.reduce((n, i) => n + (i.title + ' ' + i.sum).split(/\s+/).length, 0)
  // the lead and two stories in the middle; each other story goes to the side column that is shorter so far
  const sides: [NewsItem[], NewsItem[]] = [[], []], height = [0, 0]
  for (const n of news.slice(3)) {
    const k = height[0] <= height[1] ? 0 : 1
    sides[k].push(n); height[k] += 170 + n.title.length * 1.2 + n.sum.length * .55 + (n.photo ? 210 : 0)
  }

  return (
    <div className="np" data-still={still || undefined}>
      <Mast date={date} left={t('paper.news_line')} right={issue && t('paper.news_count', { n: news.length, min: Math.max(1, Math.round(words / 230)) })} />
      {isError || noIssue ? <p className="np-wait">{t('paper.failed')}</p> : !issue ? <p className="np-wait" aria-busy="true">{t('paper.loading')}</p> : (
        <>
          <div className="np-front" lang="vi">
            <div className="np-mid">
              <Story item={news[0]} lead photo />
              <div className="np-two">{news.slice(1, 3).map(n => <Story key={n.id} item={n} photo />)}</div>
            </div>
            <div className="np-left">{sides[0].map(n => <Story key={n.id} item={n} photo />)}</div>
            <div className="np-right">{sides[1].map(n => <Story key={n.id} item={n} photo />)}</div>
          </div>
          {date === issues?.[0]?.date && issue.look && <div className="np-sec np-look"><DayLookButton /></div>}
          {jobs.length > 0 && jobDay && (
            <section className="np-sec">
              <h2>{t('paper.jobs')}{jobDay !== date && <small> {day(jobDay)}</small>}</h2>
              <p>{t('paper.jobs_hint')}</p>
              <div className="np-jobs">
                {jobs.map(j => <div key={j.id} className="np-job"><h3 lang="vi">{j.title}</h3><p lang="vi">{j.short}</p><CopyJob sheet={j.sheet} label={t('paper.copy')} /></div>)}
              </div>
            </section>
          )}
        </>
      )}
      {older.length > 0 && (
        <section className="np-sec">
          <h2>{t('paper.older')}</h2>
          <div className="np-olds" lang="vi">{older.slice(0, 2).map(i => <OldIssue key={i.date} date={i.date} />)}</div>
          {older.length > 2 && <nav className="np-days">{older.slice(2).map(i => <Link key={i.date} to={`${ROUTES.news}?so=${i.date}`}>{day(i.date)}</Link>)}</nav>}
        </section>
      )}
    </div>
  )
}
