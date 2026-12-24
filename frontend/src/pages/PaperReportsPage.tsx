import { useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ROUTES } from '../routes'
import { CopyJob, Mast, useStill } from '../paper/Mast'
import { LivePhoto } from '../paper/LivePhoto'
import { dayOf, issueQuery, issuesQuery, photoUrl, type Evidence, type Job, type Report, type Visual } from '../paper/paper'

function Zoom({ v }: { v: Extract<Visual, { type: 'image' }> }) {
  const { t } = useTranslation()
  const box = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState(false)   // the big picture is asked for when it is wanted
  return (
    <>
      <button type="button" className="np-zoom" aria-label={t('paper.zoom', { what: v.cap })} onClick={() => { setOpen(true); box.current?.showModal() }}><LivePhoto photo={v.photo} /></button>
      <dialog ref={box} className="np-box" onClick={() => box.current?.close()} onClose={() => setOpen(false)}>{open && <><img src={photoUrl(v.photo)} width={v.photo.w} height={v.photo.h} alt={v.photo.alt} /><p lang="vi">{v.cap}</p></>}</dialog>
    </>
  )
}

function Line({ v }: { v: Extract<Visual, { type: 'line' }> }) {
  const { t, i18n } = useTranslation()
  const n = new Intl.NumberFormat(i18n.language === 'en' ? 'en' : 'vi')
  const time = v.points.map(p => dayOf(p[0]).getTime()), val = v.points.map(p => p[1])
  const lo = Math.min(...val), hi = Math.max(...val), last = v.points.length - 1
  const d = v.points.map((p, i) => `${i ? 'L' : 'M'}${(4 + (time[i] - time[0]) / ((time[last] - time[0]) || 1) * 392).toFixed(1)} ${(104 - (p[1] - lo) / ((hi - lo) || 1) * 88).toFixed(1)}`).join('')
  const day = (iso: string) => dayOf(iso).toLocaleDateString(i18n.language === 'en' ? 'en' : 'vi', { day: 'numeric', month: 'numeric' })
  return (
    <div className="np-line">
      <p>{[0, last].map(i => <span key={i}><b>{n.format(val[i])}</b> {t('paper.on_day', { day: day(v.points[i][0]) })}</span>)}</p>
      <svg viewBox="0 0 400 112" preserveAspectRatio="none" aria-hidden="true"><path d={d} fill="none" stroke="var(--np-mark)" strokeWidth="2" vectorEffect="non-scaling-stroke" /></svg>
    </div>
  )
}

function Figure({ v }: { v: Visual }) {
  const { i18n } = useTranslation()
  const n = new Intl.NumberFormat(i18n.language === 'en' ? 'en' : 'vi', { minimumFractionDigits: v.type === 'bars' && v.pre ? 2 : 0 })
  return (
    <figure className="np-fig">
      {v.type === 'image' ? <Zoom v={v} /> : v.type === 'line' ? <Line v={v} /> : (
        <ul className="np-bars">{v.points.map(([name, y]) => <li key={name}><span>{name}</span><i><b style={{ width: `${y / v.max * 100}%` }} /></i><em>{v.pre ? v.unit + n.format(y) : n.format(y) + v.unit}</em></li>)}</ul>
      )}
      <figcaption lang="vi">{v.cap} · {v.src}</figcaption>
    </figure>
  )
}

function Source({ e }: { e: Evidence }) {
  const { t } = useTranslation()
  return (
    <a className="np-ev" href={e.url} target="_blank" rel="noreferrer noopener">
      {e.kind === 'quote' && <q lang="en">{e.quote}</q>}
      <span className="np-ev-t">{e.kind === 'number' && <b>{e.value}</b>}{e.text}</span>
      <span className="np-by">{e.handle ?? e.src}, {e.date}{e.ok ? `. ${t('paper.checked')}` : ''}</span>
    </a>
  )
}

function ReportCard({ r, lead, job }: { r: Report; lead?: boolean; job?: Job }) {
  const { t } = useTranslation()
  const fig = r.visual && <Figure v={r.visual} />
  return (
    <article className={`np-rep${lead && fig ? ' np-lead-rep' : ''}`}>
      {lead && fig}
      <div className="np-head">
        <p className="np-rep-top"><span>{r.topic}</span><span>{t('paper.sources', { n: new Set(r.ev.map(e => e.handle ?? e.src)).size })}</span></p>
        <h2>{r.text}</h2>
        <p className="np-todo">{r.todo}</p>
        {job && <CopyJob sheet={job.sheet} label={t('paper.copy')} />}
      </div>
      {!lead && fig}
      <div className="np-evs">{r.ev.map(e => <Source key={e.url + e.text} e={e} />)}</div>
    </article>
  )
}

/** /explore/reports "Báo cáo": longer pieces, each claim with its picture or numbers and every source it stands on. */
export default function PaperReportsPage() {
  const { t, i18n } = useTranslation()
  const still = useStill()
  const [params] = useSearchParams()
  const { data: all, isError } = useQuery(issuesQuery)
  const issues = all?.filter(i => i.reports > 0)   // most mornings bring news only: the newest reports stay on the page
  const date = issues?.find(i => i.date === params.get('so'))?.date ?? issues?.[0]?.date
  const { data: issue, isError: noIssue } = useQuery(issueQuery(date))
  const day = (iso: string) => dayOf(iso).toLocaleDateString(i18n.language === 'en' ? 'en' : 'vi', { weekday: 'long', day: 'numeric', month: 'numeric' })
  const job = (id: string) => issue?.jobs.find(j => j.ref === id)
  return (
    <div className="np" data-still={still || undefined}>
      <Mast date={date} left={t('paper.reports_line')} right={issue && t('paper.reports_count', { n: issue.reports.length })} />
      {issues && issues.length > 1 && (
        <nav className="np-days" aria-label={t('paper.pick_issue')}>
          {issues.map(i => <Link key={i.date} to={`${ROUTES.reports}?so=${i.date}`} replace aria-current={i.date === date || undefined}>{day(i.date)}</Link>)}
        </nav>
      )}
      {isError || noIssue ? <p className="np-wait">{t('paper.failed')}</p> : !issue ? <p className="np-wait" aria-busy="true">{t('paper.loading')}</p>
        : issue.reports.length === 0 ? <p className="np-wait">{t('paper.no_reports')}</p> : (
          <div lang="vi">
            <ReportCard r={issue.reports[0]} lead job={job(issue.reports[0].id)} />
            <div className="np-cols">{issue.reports.slice(1).map(r => <ReportCard key={r.id} r={r} job={job(r.id)} />)}</div>
          </div>
        )}
    </div>
  )
}
