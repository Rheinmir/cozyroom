import { useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { usePlayer } from '../PlayerContext'
import { Chip, Icon, PageHeader } from '../ui'
import { FILM_MADE } from './film.gen'
import { LINKS, MODEL, PARTS, SCENES, copies, isBack, lanesOf, part, wires, type Part, type Spot } from './model'
import { layout, road } from './draw'
import { judge, type Rule, type Sheet } from './rules'
import '../trace/trace.css'
import './diagrams.css'

const SHEETS: Sheet[] = ['block', 'sequence', 'deploy', 'film']
const EN: Partial<Record<Sheet, string>> = { block: 'Block diagram', sequence: 'Sequence diagram', deploy: 'Deployment diagram' }   // the names people know them by, beside the Vietnamese ones
type Pick = { on: string | null; pick: (id: string | null) => void }
const useWords = () => { const { t, i18n } = useTranslation(); return { d: (k: string, o: Record<string, unknown> = {}) => t(`dia.${k}`, o), has: (k: string) => i18n.exists(`dia.${k}`), en: i18n.language === 'en' } }

/** /system/diagrams: four pictures of the house, what makes each one right, and what ties them together. All of them come from model.ts. */
export default function DiagramsPage() {
  const { d, has, en } = useWords(), [on, pick] = useState<string | null>(null), rules = judge(MODEL, has)
  const jump = (s: Sheet) => document.getElementById(`dg-${s}`)?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  const body = { block: <Blocks on={on} pick={pick} />, sequence: <Sequence on={on} pick={pick} />, deploy: <Machines on={on} pick={pick} />, film: <Film /> }
  return (
    <div className="dg tr">
      <PageHeader title={d('title')} sub={d('lead')} />
      <nav className="dg-nav" aria-label={d('title')}>
        {SHEETS.map(s => <button key={s} type="button" onClick={() => jump(s)}><b>{d(s)}</b><small>{d(`${s}_q`)}</small></button>)}
      </nav>
      {SHEETS.map(s => (
        <section key={s} id={`dg-${s}`} aria-labelledby={`dg-h-${s}`} className="dg-sheet">
          <h2 id={`dg-h-${s}`}>{d(s)}{!en && EN[s] && <small lang="en">{EN[s]}</small>}</h2>
          <div className="dg-body">
            <div className="dg-pic">{body[s]}</div>
            <div className="dg-rules">
              <Rules title={d('criteria')} list={rules.filter(r => r.sheet === s && !r.from)} />
              {rules.some(r => r.sheet === s && r.from) && <Rules title={d('from_block')} list={rules.filter(r => r.sheet === s && r.from)} />}
            </div>
          </div>
        </section>
      ))}
    </div>
  )
}

function Rules({ title, list }: { title: string; list: Rule[] }) {
  const { d } = useWords()
  return (
    <div>
      <h3>{title}</h3>
      <ul>{list.map(r => <li key={r.id} data-bad={r.bad.length > 0 || undefined}><Icon name={r.bad.length ? 'x-circle' : 'check'} label={d(r.bad.length ? 'broken' : 'kept')} /><span>{d(`r_${r.sheet}_${r.id}`)}</span></li>)}</ul>
    </div>
  )
}

// ── the block diagram ──
function Blocks({ on, pick }: Pick) {
  const { d } = useWords(), at = useRef<HTMLDivElement>(null), [wide, setWide] = useState(0), id = useId()
  useLayoutEffect(() => { const el = at.current!, see = () => setWide(el.clientWidth); see(); const o = new ResizeObserver(see); o.observe(el); return () => o.disconnect() }, [])
  const l = layout(Math.max(300, wide)), p = on ? part(on) : null
  return (
    <>
      <div className="dg-map" ref={at} data-words={l.words || undefined} style={{ height: l.h }}>
        {wide > 0 && <>
          <svg width={l.w} height={l.h} aria-hidden="true">
            <defs>{['', '-on'].map(k => <marker key={k} id={id + k} className={`dg-tip${k}`} viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto"><path d="M1 1 9 5 1 9" /></marker>)}</defs>
            {[...l.lines].sort((x, y) => Number(on === x.a || on === x.b) - Number(on === y.a || on === y.b)).map(x => {
              const lit = !!on && (x.a === on || x.b === on)
              return <path key={x.a + x.b} d={road(x.pts)} data-on={lit || undefined} data-off={!!on && !lit || undefined} markerEnd={`url(#${id}${lit ? '-on' : ''})`} />
            })}
          </svg>
          {l.words && l.lines.map(x => <span key={x.a + x.b} className="dg-word" aria-hidden="true" data-on={!!on && (x.a === on || x.b === on) || undefined} style={{ left: x.mid[0], top: x.mid[1] }}>{d(`l_${x.a}_${x.b}`)}</span>)}
          {PARTS.map(q => (
            <button key={q.id} type="button" className="dg-box" style={l.box(q)} aria-pressed={q.id === on} onClick={() => pick(q.id === on ? null : q.id)}>
              <Icon name={q.icon} /><b>{d(`p_${q.id}`)}</b>
            </button>
          ))}
        </>}
      </div>
      <div className="dg-about" aria-live="polite">{p ? <About p={p} /> : <p>{d('press')}</p>}</div>
    </>
  )
}

/** One block: what it does, whom it talks to, where it runs, which sequences it is in. */
function About({ p }: { p: Part }) {
  const { d } = useWords(), name = (id: string) => d(`p_${id}`), n = copies(p), scenes = SCENES.filter(s => s.steps.flat().includes(p.id))
  return (
    <>
      <h3>{name(p.id)}</h3>
      <p>{d(`d_${p.id}`)}</p>
      <dl>
        <div><dt>{d('talks')}</dt><dd><ul>{LINKS.filter(l => l.includes(p.id)).map(([a, b]) => <li key={a + b}>{d('carries', { from: name(a), to: name(b), what: d(`l_${a}_${b}`) })}</li>)}</ul></dd></div>
        <div><dt>{d('runs_at')}</dt><dd>{d(`at_${p.home}`)}{n > 0 && `, ${d('copies', { count: n })}`}</dd></div>
        <div><dt>{d('seen_in')}</dt><dd>{scenes.length ? scenes.map(s => d(`sc_${s.id}`)).join(', ') : d('no_scene')}</dd></div>
      </dl>
    </>
  )
}

// ── the sequence diagram ──
function Sequence({ on }: Pick) {
  const { d } = useWords(), [id, setId] = useState(SCENES[0].id), s = SCENES.find(x => x.id === id)!, lanes = lanesOf(s), n = lanes.length
  return (
    <>
      <div className="dg-pick" role="group" aria-label={d('sequence')}>{SCENES.map(x => <Chip key={x.id} pressed={x.id === id} onClick={() => setId(x.id)}>{d(`sc_${x.id}`)}</Chip>)}</div>
      <div className="tr-talk" style={{ '--n': n } as CSSProperties}>
        <div className="tr-heads" aria-hidden="true">{lanes.map(p => <span key={p.id} data-on={p.id === on || undefined}><Icon name={p.icon} />{d(`q_${p.id}`)}</span>)}</div>
        <div className="tr-body"><div className="tr-lanes" aria-hidden="true">{lanes.map((p, i) => <i key={p.id} data-on={p.id === on || undefined} style={{ '--i': i } as CSSProperties} />)}</div>
        <ol>{s.steps.map(([x, y], i) => {
          const a = lanes.findIndex(p => p.id === x), b = lanes.findIndex(p => p.id === y), lo = Math.min(a, b), hi = Math.max(a, b), back = isBack(LINKS, x, y)
          return (
            <li key={i} className="tr-step" data-right={lo >= n / 2 || undefined} style={{ '--lo': lo, '--hi': hi } as CSSProperties}>
              <small className="tr-at u-num">{i + 1}</small>
              <span className="tr-say"><b>{d(`s_${s.id}_${i + 1}`)}</b><span className="tr-hear">{d('carries', { from: d(`p_${x}`), to: d(`p_${y}`), what: back ? d('answer') : '' })}</span></span>
              <span className="tr-arrows" aria-hidden="true"><i data-left={b < a || undefined} data-back={back || undefined} /></span>
            </li>
          )
        })}</ol></div>
      </div>
    </>
  )
}

// ── the deployment diagram ──
function Machines({ on, pick }: Pick) {
  const { d } = useWords(), w = wires()
  const box = (at: Spot) => (
    <div className="dg-machine" data-at={at}>
      <h3>{d(`at_${at}`)}<small>{d(`at_${at}_line`)}</small></h3>
      <div className="dg-parts">{PARTS.filter(p => p.home === at).map(p => (
        <button key={p.id} type="button" aria-pressed={p.id === on} onClick={() => pick(p.id === on ? null : p.id)}><Icon name={p.icon} /><b>{d(`p_${p.id}`)}</b>{copies(p) > 0 && <small className="u-num">{d('copies', { count: copies(p) })}</small>}</button>
      ))}</div>
    </div>
  )
  const wire = (at: string, ...keys: string[]) => (
    <ul className="dg-wire" data-at={at}>{keys.flatMap(k => w.get(k) ?? []).map(([a, b]) => {
      const lit = on === a || on === b, left = at !== 'net' && ['main', 'side'].includes(part(a).home) && part(b).home === 'you'
      return <li key={a + b} data-on={lit || undefined} data-left={left || undefined}><i aria-hidden="true" /><span><span className="tr-hear">{d('carries', { from: d(`p_${a}`), to: d(`p_${b}`), what: '' })}</span>{d(`l_${a}_${b}`)}</span></li>
    })}</ul>
  )
  const free = PARTS.filter(p => p.also).map(p => d(`p_${p.id}`))
  return (
    <>
      <div className="dg-house">
        {box('you')}{wire('you', 'main-you')}{box('main')}{wire('side', 'main-side')}{box('side')}{wire('net', 'main-net', 'net-side')}{box('net')}
      </div>
      <p className="tr-none">{d('moves', { names: free.join(', ') })}</p>
    </>
  )
}

// ── the film ──
function Film() {
  const { d } = useWords(), { i18n } = useTranslation(), { isPlaying, toggle } = usePlayer()
  return (
    <video className="dg-film" controls playsInline preload="none" poster="/diagrams/film.webp" width={1920} height={1080} aria-label={d('film')} onPlay={() => { if (isPlaying) toggle() }}>
        <source src={`/diagrams/film.mp4?v=${FILM_MADE.print}`} type="video/mp4" />
        <track kind="subtitles" srcLang={i18n.language === 'en' ? 'en' : 'vi'} src={`/diagrams/film.${i18n.language === 'en' ? 'en' : 'vi'}.vtt?v=${FILM_MADE.print}`} label={d('film_text')} default />
        {d('film_none')}
      </video>
  )
}
