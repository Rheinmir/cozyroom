import { useState, type CSSProperties } from 'react'
import { useQuery } from '@tanstack/react-query'
import { usePw } from '../forms/owner'
import { Icon, SkeletonRows, type IconName } from '../ui'
import { TraceError, loadRun } from './api'
import type { Words } from './TracePage'
import { blocks, pick, talk, wayOf, type Ask, type Block, type Lane, type Msg, type Way } from './way'
import { orderOf, reasonOf, stepOf } from './words'

/* What one tap set off, in three pictures: the commands it waited for, the places one of them went through, and who said what to whom.
 * Drawn with plain boxes and text, so it can be read aloud, selected, and follows every look. */
const FACE: Record<Lane, IconName> = { me: 'install', door: 'home', music: 'music', forms: 'notes', job: 'history', store: 'library', out: 'language' }
const pct = (x: number, all: number) => `${Math.max(0, Math.min(100, x / all * 100))}%`

export function TapWay({ runs, day, road, w }: { runs: string[]; day: string; road?: string; w: Words }) {
  const { t } = w, [pw] = usePw()
  const q = useQuery({
    queryKey: ['trace', 'run', day, ...runs], staleTime: Infinity, retry: false,
    // the newest one; its details may be gone already, then the one before
    queryFn: async () => { for (const id of runs) { try { return await loadRun(pw, id, day) } catch (e) { if ((e as TraceError).status !== 404) throw e } } return [] },
  })
  if (q.isPending) return <SkeletonRows count={3} />
  if (!q.data?.length) return <p className="tr-none">{t(q.error ? 'trace.off' : 'trace.no_steps')}</p>
  return <Pictures way={wayOf(q.data)} road={road} w={w} />
}

function Pictures({ way, road, w }: { way: Way; road?: string; w: Words }) {
  const { t } = w, all = [...way.asks, ...way.later], [key, setKey] = useState(() => pick(way, road)?.key), ask = all.find(a => a.key === key)
  const f = way.first, thing = f ? w.say('s', stepOf(f)) : ''
  const lead = [t(way.who ? 'trace.run_on' : 'trace.run', { at: w.at(way.begun), who: way.who }) + '.', thing && way.shown !== undefined && t(f!.do === 'play' ? 'trace.d_sound' : 'trace.d_shown', { what: thing, s: w.took(way.shown) }),
    f?.do !== 'play' && way.asks.length > 0 && t('trace.d_last', { s: w.took(way.last) })].filter(Boolean).join(' ')
  return (
    <div className="tr-way">
      <p className="tr-when">{lead}</p>
      {f?.bad && !ask && <p className="tr-none"><b>{thing}</b>{f.why && <> <code>{f.why}</code></>}</p>}
      {all.length > 1 && <Asks way={way} on={key} pick={setKey} w={w} />}
      {!ask ? !f?.bad && <p className="tr-none">{t('trace.d_none')}</p> : <><Places ask={ask} w={w} /><Talk ask={ask} w={w} /></>}
    </div>
  )
}

/** The commands beside each other in time. Pressing one opens its two pictures below. */
function Asks({ way, on, pick, w }: { way: Way; on?: string; pick: (k: string) => void; w: Words }) {
  const { t } = w, [open, setOpen] = useState(false), FEW = 6
  const top = new Set([...way.asks].sort((a, b) => Number(b.bad) - Number(a.bad) || Number(b.key === on) - Number(a.key === on) || b.ms - a.ms).slice(0, FEW))
  const all = [...way.asks, ...way.later], list = open || all.length <= FEW + 1 ? all : way.asks.filter(a => top.has(a)), scale = Math.max(1, way.last)
  return (
    <section>
      <h3>{t('trace.d_asks', { n: way.asks.length })}</h3>
      <ol className="tr-asks">{list.map(a => {
        const late = way.later.includes(a)
        return (
          <li key={a.key}>
            <button type="button" aria-pressed={a.key === on} data-bad={a.bad || undefined} onClick={() => pick(a.key)}>
              <span><b>{a.bad && <Icon name="x-circle" label={t('trace.broken_here')} />}{w.say('d', orderOf(a.do))}</b><code>{a.do}</code></span>
              <span className="tr-line" aria-hidden="true">{!late && <i style={{ left: `min(${pct(a.t, scale)}, 98.5%)`, width: `max(1.5%, ${pct(a.ms, scale)})` }} />}{!late && way.shown !== undefined && <em style={{ left: pct(way.shown, scale) }} />}</span>
              <span className="tr-took u-num">{late ? t('trace.d_later', { s: w.took(a.t) }) : w.took(a.ms)}</span>
            </button>
          </li>
        )
      })}</ol>
      {way.shown !== undefined && <p className="tr-none"><i className="tr-tick" />{t(way.first?.do === 'play' ? 'trace.d_tick_sound' : 'trace.d_tick')}</p>}
      {list.length < all.length && <button type="button" className="tr-all" onClick={() => setOpen(true)}>{t('trace.d_all', { n: all.length })}</button>}
    </section>
  )
}

/** The places the command went through, there and back, and how long each one took by itself. */
function Places({ ask, w }: { ask: Ask; w: Words }) {
  const { t } = w, l = blocks(ask), over = ask.door?.ms ?? ask.music?.ms ?? ask.lost?.ms ?? 0, most = [...l].sort((a, b) => b.ms - a.ms)[0]
  const road = l.filter(b => b.at !== 'store' && b.at !== 'out'), deep = l.filter(b => b.at === 'store' || b.at === 'out')
  const box = (b: Block) => (
    <div key={b.at} className="tr-box" data-at={b.at} data-bad={b.bad || undefined}>
      <Icon name={b.bad ? 'x-circle' : FACE[b.at]} label={b.bad ? t('trace.broken_here') : undefined} />
      <b>{t(b.at === 'forms' ? 'trace.t_forms' : `trace.at_${b.at}`)}</b>
      <small>{b.at === 'me' ? t(ask.lost ? 'trace.d_none_back' : 'trace.d_back', { s: w.took(over) }) : [b.many > 0 && t('trace.d_many', { n: b.many }), b.ms < 1 ? t('trace.d_under') : w.took(b.ms)].filter(Boolean).join(', ')}</small>
      {b.names.length > 0 && <code>{b.names.join(', ')}</code>}
      {b.at !== 'me' && <span className="tr-line" aria-hidden="true"><i style={{ width: `max(3%, ${pct(b.ms, Math.max(1, over))})` }} /></span>}
    </div>
  )
  return (
    <section>
      <h3>{t('trace.d_places', { what: w.say('d', orderOf(ask.do)) })}</h3>
      <div className="tr-map">
        {road.map((b, i) => <div key={b.at} className="tr-hop">{i > 0 && <span className="tr-link" aria-hidden="true"><i /><i /></span>}{box(b)}</div>)}
        {deep.length > 0 && <div className="tr-hop"><span className="tr-link" aria-hidden="true"><i /><i /></span><div className="tr-deep">{deep.map(box)}</div></div>}
      </div>
      {most && over >= 5 && !ask.lost && l.length > 2 && <p className="tr-none">{t('trace.d_most', { place: t(most.at === 'forms' ? 'trace.t_forms' : `trace.at_${most.at}`), s: w.took(most.ms), all: w.took(over) })}</p>}
    </section>
  )
}

/** Who said what to whom, from the top down: a line for each place, an arrow for each word. */
function Talk({ ask, w }: { ask: Ask; w: Words }) {
  const { t } = w, l = talk(ask), lanes = blocks(ask).map(b => b.at), n = lanes.length, why = l.find(m => m.bad)?.why
  const line = (m: Msg) => {
    if (m.say === 'none') return t('trace.d_nobody')
    if (m.say === 'pass') return t('trace.d_pass')
    if (m.say === 'step') return w.say('d', orderOf(m.mark.do, m.mark.at)) + (m.many > 1 ? ` ${t('trace.times', { count: m.many })}` : '')
    if (m.say === 'ask') return w.say('d', orderOf(ask.do))
    if (m.say === 'back') return t((m.code ?? 200) >= 400 ? 'trace.d_fail' : m.code === 304 ? 'trace.d_same' : 'trace.d_ready')
    return (m.code ?? 200) >= 400 ? t('trace.d_home_bad', { code: m.code }) : ask.flows ? t('trace.d_flows', { s: w.took(ask.flows) }) : t(m.code === 304 ? 'trace.d_home_same' : 'trace.d_home')
  }
  return (
    <section>
      <h3>{t('trace.d_talk')}</h3>
      <div className="tr-talk" style={{ '--n': n } as CSSProperties}>
        <div className="tr-heads" aria-hidden="true">{lanes.map(at => <span key={at}><Icon name={FACE[at]} />{t(at === 'forms' ? 'trace.t_forms' : `trace.at_${at}`)}</span>)}</div>
        <div className="tr-body"><div className="tr-lanes" aria-hidden="true">{lanes.map((at, i) => <i key={at} style={{ '--i': i } as CSSProperties} />)}</div>
        <ol>{l.map((m, i) => {
          const a = lanes.indexOf(m.from), b = lanes.indexOf(m.to), lo = Math.min(a, b), hi = Math.max(a, b), why = m.bad ? reasonOf(m) : '', right = lo >= n / 2 || lo === hi && lo > 0 && lo >= n / 2 - 1
          return (
            <li key={i} className="tr-step" data-cause={m.bad || undefined} data-right={right || undefined} style={{ '--lo': lo, '--hi': hi } as CSSProperties}>
              <small className="tr-at u-num">{w.took(m.t)}</small>
              <span className="tr-say">
                <b>{m.bad && <Icon name="x-circle" label={t('trace.broken_here')} />}{line(m)}</b>
                <span className="tr-took u-num">{[why && t(`trace.w_${why}`), m.ms !== undefined && (m.ms < 1 ? t('trace.d_under') : w.took(m.ms))].filter(Boolean).join(', ')}</span>
                <span className="tr-hear">{t('trace.d_from_to', { from: t(m.from === 'forms' ? 'trace.t_forms' : `trace.at_${m.from}`), to: t(m.to === 'forms' ? 'trace.t_forms' : `trace.at_${m.to}`) })}</span>
              </span>
              <span className="tr-arrows" aria-hidden="true">{a === b ? <i className="tr-self" /> : <><i data-left={b < a || undefined} data-back={b < a || undefined} />{m.say === 'step' && <i data-left data-back />}</>}</span>
            </li>
          )
        })}</ol></div>
      </div>
      {why && <p className="tr-none">{t('trace.said')} <code>{why}</code></p>}
    </section>
  )
}
