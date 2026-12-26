import { Suspense, useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useDialogs } from '../DialogContext'
import { usePw } from '../forms/owner'
import { useOwnerGate } from '../music/ownerGate'
import { checkOwner } from '../ownerAuth'
import { lazyPage } from '../staleChunk'
import { Button, EmptyState, Icon, IconButton, Skeleton, SkeletonRows } from '../ui'
import { TraceError, loadNow, loadRun, settle, type Hour, type Now } from './api'
import { reasonOf, stepOf, stepsOf, titleOf, type Say, type Step, type Trouble } from './words'
import './trace.css'

const MachineLog = lazyPage(() => import('../pages/RequestLogPage'))

/** Times and numbers the way the language in use writes them. */
function useSay() {
  const { t, i18n } = useTranslation(), lang = i18n.language === 'en' ? 'en-GB' : 'vi-VN'
  const thing = (k?: string) => t(`trace.t_${k || 'some'}`)
  const app = (name = '') => { const k = `trace.part_${name.replace(/-/g, '_')}`; return i18n.exists(k) ? t(k) : name }
  const say = (prefix: 'x' | 's', s: Say) => {
    const line = t(`trace.${prefix}_${s.key}`, { thing: thing(s.thing), name: app(s.name) })
    return line[0].toUpperCase() + line.slice(1)
  }
  return {
    t, say, app,
    n: (x: number) => x.toLocaleString(lang),
    at: (ms: number) => new Date(ms).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' }),
    hour: (ms: number) => t('trace.hour', { h: String(new Date(ms).getHours()).padStart(2, '0') }),
    day: (d: string) => new Date(`${d}T00:00`).toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'numeric' }),
    took: (ms: number) => ms < 1000 ? t('trace.ms', { n: Math.round(ms) }) : ms < 90_000 ? t('trace.sec', { n: (ms / 1000).toLocaleString(lang, { maximumFractionDigits: 1 }) }) : t('trace.min', { n: Math.round(ms / 60_000) }),
  }
}
type Words = ReturnType<typeof useSay>

/** The one sentence the tab opens with, and the line under it. */
function headline(v: Now, w: Words): [string, string] {
  const { t } = w, uses = v.hours.reduce((s, h) => s + h.n, 0), bad = v.issues.reduce((s, x) => s + x.n, 0)
  const names = (l: Trouble[]) => l.slice(0, 2).map(x => w.say('x', titleOf(x))).join('. ') + '.'
  const quiet = t(v.day ? 'trace.uses_day' : 'trace.uses', { count: uses, n: w.n(uses) })
  if (v.day) return [t(bad ? 'trace.day_bad' : 'trace.day_good', { count: bad, n: w.n(bad) }), bad ? names(v.issues) : quiet]
  if (v.sight === 'lost') return [t('trace.lost', { at: w.at(v.since) }), t('trace.lost_line')]
  const now = v.places.filter(p => p.now === 'bad')
  if (now.length) {
    const loud = v.issues.filter(x => v.now - x.last < 3_600_000)
    return [now.length === 1 ? t('trace.bad_one', { place: t(`trace.at_${now[0].at}`) }) : t('trace.bad_many', { n: now.length }), names(loud.length ? loud : v.issues)]
  }
  if (v.sight === 'starting') return [t('trace.starting'), t('trace.starting_line')]
  return [t('trace.good'), bad ? t('trace.good_was', { count: bad, n: w.n(bad), at: w.at(Math.max(...v.issues.map(x => x.last))) }) : quiet]
}

/** A day in 24 columns: how much was used (bars), how often it broke (dots of their own row, so neither hides the other). */
function Hours({ hours, w }: { hours: Hour[]; w: Words }) {
  const { t } = w
  const top = Math.max(1, ...hours.map(h => h.n)), worst = Math.max(1, ...hours.map(h => h.bad)), peak = hours.find(h => h.n === top)
  const [on, setOn] = useState<number | null>(null)
  const h = on === null ? null : hours[on]
  const note = h ? t(h.bad ? 'trace.hour_bad' : 'trace.hour_ok', { at: w.hour(h.t), n: w.n(h.n), bad: w.n(h.bad) }) : peak ? t('trace.peak', { at: w.hour(peak.t), n: w.n(peak.n) }) : ''
  return (
    <figure className="tr-hours">
      <figcaption><span><i className="tr-key" />{t('trace.used')}</span><span><i className="tr-key tr-key--bad" />{t('trace.broken')}</span><span className="tr-note u-num">{note}</span></figcaption>
      <div className="tr-cols" aria-hidden="true" onPointerLeave={() => setOn(null)}>
        {hours.map((x, i) => (
          <div key={x.t} className="tr-col" data-on={i === on || undefined} onPointerEnter={() => setOn(i)} onPointerDown={() => setOn(i)}>
            <i className="tr-bar" style={{ height: x.n ? `max(2px, ${x.n / top * 100}%)` : 0 }} />
            <span className="tr-dot">{x.bad > 0 && <i style={{ width: `${5 + 7 * Math.sqrt(x.bad / worst)}px` }} />}</span>
          </div>
        ))}
      </div>
      <div className="tr-ticks" aria-hidden="true">{hours.map((x, i) => i % 6 === 0 && <span key={x.t} style={{ left: `${i / hours.length * 100}%` }}>{w.hour(x.t)}</span>)}</div>
      <details className="tr-more">
        <summary>{t('trace.table')}</summary>
        <div className="tr-scroll"><table>
          <thead><tr><th scope="col">{t('trace.col_hour')}</th><th scope="col">{t('trace.used')}</th><th scope="col">{t('trace.broken')}</th><th scope="col">{t('trace.col_bot')}</th></tr></thead>
          <tbody>{hours.map(x => <tr key={x.t}><th scope="row">{w.hour(x.t)}</th><td>{w.n(x.n)}</td><td>{w.n(x.bad)}</td><td>{w.n(x.bot)}</td></tr>)}</tbody>
        </table></div>
      </details>
    </figure>
  )
}

/** The way one tap went, from the finger to where it broke. */
function Steps({ runs, day, x, w }: { runs: string[]; day: string; x?: Trouble; w: Words }) {
  const { t } = w, [pw] = usePw()
  const q = useQuery({
    queryKey: ['trace', 'run', day, ...runs], staleTime: Infinity, retry: false,
    // the newest one; its details may be gone already, then the one before
    queryFn: async () => { for (const id of runs) { try { return await loadRun(pw, id, day) } catch (e) { if ((e as TraceError).status !== 404) throw e } } return [] },
  })
  if (q.isPending) return <SkeletonRows count={3} />
  const steps = q.data ? stepsOf(q.data, x) : []
  if (!steps.length) return <p className="tr-none">{t(q.error ? 'trace.off' : 'trace.no_steps')}</p>
  const from = steps[0].t, all = Math.max(1, ...steps.map(s => s.t + (s.ms ?? 0) - from))
  const who = q.data!.find(m => m.kind)?.kind
  // the deepest broken step is the one the trouble is named after; the ones above only pass it on
  const cause = steps.filter(s => s.bad).sort((a, b) => ['me', 'door', 'music', 'job', 'out', 'store'].indexOf(b.at) - ['me', 'door', 'music', 'job', 'out', 'store'].indexOf(a.at) || b.t - a.t)[0]
  return (
    <>
      <p className="tr-when">{t(who ? 'trace.run_on' : 'trace.run', { at: w.at(from), who })}</p>
      <ol className="tr-steps">{steps.map((s, i) => <Line key={i} s={s} from={from} all={all} cause={s === cause} w={w} />)}</ol>
    </>
  )
}

function Line({ s, from, all, cause, w }: { s: Step; from: number; all: number; cause: boolean; w: Words }) {
  const { t } = w, why = s.bad ? reasonOf(s) : '', took = s.ms ? w.took(s.ms) : ''
  return (
    <li className="tr-step" data-cause={cause || undefined}>
      <b>{cause && <Icon name="x-circle" label={t('trace.broken_here')} />}{w.say('s', stepOf(s))}{s.many > 1 && ` ${t('trace.times', { count: s.many })}`}</b>
      <span className="tr-took u-num">{cause && why ? t(`trace.w_${why}`) : took}</span>
      <small>{t(`trace.at_${s.at}`)}{cause && why && took ? `, ${took}` : ''}</small>
      <span className="tr-line" aria-hidden="true"><i style={{ left: `${Math.min(98.5, (s.t - from) / all * 100)}%`, width: `${Math.max(1.5, Math.min(100, (s.ms ?? 0) / all * 100))}%` }} /></span>
      {cause && s.why && <code>{s.why}</code>}
    </li>
  )
}

function Row({ x, day, now, w, children }: { x: Trouble; day: string; now: number; w: Words; children: ReactNode }) {
  const { t } = w, [open, setOpen] = useState(false), why = reasonOf(x)
  const late = !day && now - x.last < 3_600_000
  return (
    <li className="tr-row">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span><b>{w.say('x', titleOf(x))}</b><small>{[why && t(`trace.w_${why}`), t(late ? 'trace.last_now' : 'trace.last', { at: w.at(x.last) }), x.again && t('trace.again')].filter(Boolean).join(', ')}</small></span>
        <span className="tr-n u-num">{t('trace.n_times', { count: x.n, n: w.n(x.n) })}</span>
        <Icon name="chevron-down" />
      </button>
      {open && <div className="tr-open">{x.runs.length ? <Steps runs={x.runs} day={day} x={x} w={w} /> : x.why && <p className="tr-none">{t('trace.said')} <code>{x.why}</code></p>}{children}</div>}
    </li>
  )
}

function Jobs({ v, w }: { v: Now; w: Words }) {
  const { t } = w, today = new Date(v.now).toDateString()
  const line = (j: NonNullable<Now['jobs']>[number]) => {
    if (!j.t) return t('trace.job_none')
    if (!j.end) return t('trace.job_on', { at: w.at(j.t) })
    if (!j.ok) return t('trace.job_bad', { at: w.at(j.end) })
    return new Date(j.end).toDateString() === today ? t('trace.job_ok', { at: w.at(j.end) }) : t(j.late ? 'trace.job_late' : 'trace.job_wait', { at: j.by ?? '' })
  }
  return <ul className="tr-plain">{v.jobs?.map(j => <li key={j.job}><b>{w.app(j.job)}</b><span>{line(j)}</span></li>)}</ul>
}

/** /system/trace: is everything all right, and if not, where did it break. One sentence, six places, a day, the troubles; one press shows the way a tap went. */
export default function TracePage() {
  const w = useSay(), { t } = w, [pw, again] = usePw(), { withOwner, sheet } = useOwnerGate(), qc = useQueryClient(), { toast } = useDialogs()
  const [day, setDay] = useState(''), [log, setLog] = useState(false)
  const q = useQuery<Now, TraceError>({ queryKey: ['trace', 'now', day], queryFn: () => loadNow(pw, day), enabled: !!pw, retry: false, refetchInterval: day ? false : 30_000, placeholderData: old => old })
  const shut = useMutation({
    mutationFn: ({ id, state }: { id: string; state: 'fixed' | 'skip' | 'open' }) => settle(pw, id, state),
    onSuccess: (_, { state }) => { qc.invalidateQueries({ queryKey: ['trace', 'now'] }); if (state !== 'open') toast(t(`trace.done_${state}`), 'success') },
    onError: () => toast(t('trace.off')),
  })
  if (!pw || q.error?.status === 401) {
    // the service of the trace may be down while the password is right, so the password is asked of the house itself
    const enter = async () => { await withOwner(async p => { if (!await checkOwner(p)) throw new Error('401') }); again(); qc.invalidateQueries({ queryKey: ['trace', 'now'] }) }
    return <div className="tr"><h1 className="tr-name">{t('trace.title')}</h1><EmptyState icon="lock" title={t('trace.locked')} action={<Button variant="solid" onClick={enter}>{t('forms.enter')}</Button>}>{t('trace.locked_line')}</EmptyState>{sheet}</div>
  }
  if (q.isPending) return <div className="tr" aria-busy="true"><h1 className="tr-name">{t('trace.title')}</h1><Skeleton height={52} /><SkeletonRows count={6} /></div>
  if (!q.data) return <div className="tr"><h1 className="tr-name">{t('trace.title')}</h1><EmptyState icon="offline" title={t('trace.off')} action={<Button onClick={() => q.refetch()}>{t('forms.retry')}</Button>}>{t(q.error?.status === 429 ? 'trace.off_slow' : 'trace.off_line')}</EmptyState></div>
  const v = q.data, [say, line] = headline(v, w)
  const at = v.day ? v.have.indexOf(v.day) : 0, older = v.have[at + 1], newer = at > 0 ? v.have[at - 1] : undefined
  const close = (x: Trouble) => <div className="tr-acts"><Button variant="soft" icon="check" disabled={shut.isPending} onClick={() => shut.mutate({ id: x.id, state: 'fixed' })}>{t('trace.fixed')}</Button><Button variant="ghost" disabled={shut.isPending} onClick={() => shut.mutate({ id: x.id, state: 'skip' })}>{t('trace.skip')}</Button></div>
  return (
    <div className="tr">
      <header className="tr-top">
        <h1 className="ui-h1">{say}</h1>
        <p>{line}</p>
        {q.error && <p role="status">{t('trace.off_old', { at: w.at(v.now) })}</p>}
        {v.full && <p role="status">{t('trace.full')}</p>}
      </header>

      <ul className="tr-places">
        {v.places.map(p => {
          const lost = !v.day && v.sight === 'lost', bad = p.now === 'bad' || !!v.day && p.bad > 0
          return (
            <li key={p.at} data-state={lost ? 'lost' : bad ? 'bad' : p.now}>
              <Icon name={lost ? 'offline' : bad ? 'x-circle' : 'check'} />
              <span><b>{t(`trace.at_${p.at}`)}</b><small>{lost ? t('trace.place_lost') : p.bad ? t(bad ? 'trace.place_bad' : 'trace.place_was', { count: p.bad, n: w.n(p.bad) }) : t('trace.place_ok')}</small></span>
            </li>
          )
        })}
      </ul>

      <section aria-labelledby="tr-day">
        <div className="tr-h">
          <h2 id="tr-day">{v.day ? w.day(v.day) : t('trace.last_day')}</h2>
          <IconButton icon="chevron-left" label={t('trace.older')} disabled={!older} onClick={() => setDay(older)} />
          <IconButton icon="chevron-right" label={t('trace.newer')} disabled={!v.day} onClick={() => setDay(newer && at > 1 ? newer : '')} />
        </div>
        <Hours hours={v.hours} w={w} />
        {v.songs > 0 && <p className="tr-song">{t('trace.wait', { count: v.songs, n: w.n(v.songs), s: w.took(v.wait) })}</p>}
      </section>

      <div className="tr-two">
      <section aria-labelledby="tr-bad">
        <h2 id="tr-bad">{t('trace.troubles')}</h2>
        {v.issues.length ? <ul className="tr-list">{v.issues.map(x => <Row key={x.id} x={x} day={v.day} now={v.now} w={w}>{close(x)}</Row>)}</ul> : <p className="tr-none">{t('trace.no_troubles')}</p>}
      </section>

      <div>
      {!v.day && !!v.jobs?.length && <section aria-labelledby="tr-jobs"><h2 id="tr-jobs">{t('trace.jobs')}</h2><Jobs v={v} w={w} /></section>}

      <section className="tr-rest">
        {v.shut.length > 0 && <details className="tr-more"><summary>{t('trace.shut', { n: v.shut.length })}</summary><ul className="tr-list">{v.shut.map(x => <Row key={x.id} x={x} day={v.day} now={v.now} w={w}><div className="tr-acts"><Button variant="soft" disabled={shut.isPending} onClick={() => shut.mutate({ id: x.id, state: 'open' })}>{t('trace.reopen')}</Button></div></Row>)}</ul></details>}
        {v.newest.length > 0 && <details className="tr-more"><summary>{t('trace.newest')}</summary><ul className="tr-list">{v.newest.slice(0, 12).map(r => <TapRow key={r.id} r={r} w={w} />)}</ul></details>}
        {v.parts.length > 0 && <details className="tr-more"><summary>{t('trace.parts')}</summary><ul className="tr-plain">{v.parts.map(p => <li key={p.name}><b>{w.app(p.app)}</b><span>{t(p.ready ? 'trace.part_on' : 'trace.part_off', { at: `${w.at(p.since)} ${new Date(p.since).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' })}` })}{p.restarts > 0 && `, ${t('trace.part_again', { count: p.restarts })}`}</span></li>)}</ul></details>}
      </section>
      </div>
      </div>
      <section className="tr-rest">
        <details className="tr-more" onToggle={e => e.currentTarget.open && setLog(true)}><summary>{t('trace.machine')}</summary>{log && <Suspense fallback={<SkeletonRows count={4} />}><MachineLog password={pw} /></Suspense>}</details>
      </section>
      {sheet}
    </div>
  )
}

function TapRow({ r, w }: { r: Now['newest'][number]; w: Words }) {
  const [open, setOpen] = useState(false), { t } = w
  return (
    <li className="tr-row">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span><b>{w.say('s', stepOf({ t: r.t, at: /^[A-Z]+ /.test(r.do) ? 'door' : 'me', do: r.do, on: r.on }))}</b><small>{[w.at(r.t), r.kind, r.bad && t('trace.tap_bad')].filter(Boolean).join(', ')}</small></span>
        <span className="tr-n u-num">{r.ms ? w.took(r.ms) : ''}</span>
        <Icon name="chevron-down" />
      </button>
      {open && <div className="tr-open"><Steps runs={[r.id]} day="" w={w} /></div>}
    </li>
  )
}
