import { useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import ReactMarkdown from 'react-markdown'
import { useSearchParams } from 'react-router-dom'
import { usePlayer } from '../PlayerContext'
import { Chip, Icon, PageHeader, Segmented } from '../ui'
import { FILM_MADE } from './film.gen'
import { LINKS, MODEL, PARTS, SCENES, copies, isBack, lanesOf, part, wires, type Part, type Spot } from './model'
import { layout, road } from './draw'
import { judge, type Sheet } from './rules'
import '../trace/trace.css'
import './diagrams.css'

const SHEETS: Sheet[] = ['block', 'sequence', 'deploy', 'film'], TABS = [...SHEETS, 'rules'] as const
type Tab = (typeof TABS)[number]
const DRAWN = ['block', 'sequence', 'deploy'] as const
/** A step of the sequence that is pointed at: its line lights up in the block diagram beside it. */
type Line = [from: string, to: string] | null
const EN: Partial<Record<Tab, string>> = { block: 'Block diagram', sequence: 'Sequence diagram', deploy: 'Deployment diagram' }   // the names people know them by, beside the Vietnamese ones
type Pick = { on: string | null; pick: (id: string | null) => void }
const useWords = () => { const { t, i18n } = useTranslation(); return { d: (k: string, o: Record<string, unknown> = {}) => t(`dia.${k}`, o), has: (k: string) => i18n.exists(`dia.${k}`), en: i18n.language === 'en' } }

/** /system/diagrams: pictures of the house, one over the whole screen or two side by side, never three: which machine a block stands on is written on the blocks themselves instead.
 *  Beside or under them the block that was pressed; then a film that explains them, and the rules they keep. All of it comes from model.ts. The address keeps what is open: xem, canh (the one beside), may (machines). */
export default function DiagramsPage() {
  const { d, en } = useWords(), [on, pick] = useState<string | null>(null), [step, setStep] = useState<Line>(null), [params, setParams] = useSearchParams()
  const s: Tab = TABS.find(x => x === params.get('xem')) ?? 'block', drawn = s !== 'film' && s !== 'rules', mate = drawn ? DRAWN.find(x => x === params.get('canh') && x !== s) : undefined, home = params.get('may') === '1'
  const go = (next: { xem?: Tab; canh?: string; may?: boolean }) => {
    const xem = next.xem ?? s, canh = next.canh ?? (mate === xem ? s : params.get('canh') ?? ''), may = next.may ?? home   // the tab of the picture beside: the two change places
    setStep(null); setParams({ ...(xem !== 'block' ? { xem } : {}), ...(canh && canh !== xem ? { canh } : {}), ...(may ? { may: '1' } : {}) }, { replace: true })
  }
  const sheet = (x: Tab) => (
    <section key={x} aria-labelledby={`dg-h-${x}`} className="dg-sheet" data-is={x}>
      <h2 id={`dg-h-${x}`}>{d(x)}{!en && EN[x] && <small lang="en">{EN[x]}</small>}</h2>
      <p className="dg-q">{d(`${x}_q`)}</p>
      <div className="dg-pic">{x === 'block' ? <Blocks on={on} pick={pick} home={home} step={mate ? step : null} /> : x === 'sequence' ? <Sequence on={on} pick={pick} home={home} point={setStep} /> : x === 'deploy' ? <Machines on={on} pick={pick} /> : x === 'film' ? <Film /> : <Rules />}</div>
    </section>
  )
  return (
    <div className="dg tr">
      <PageHeader title={d('title')} sub={d('lead')} />
      <div className="dg-bar">
        <Segmented className="dg-tabs" label={d('title')} value={s} onChange={xem => go({ xem })} options={TABS.map(value => ({ value, label: d(`t_${value}`) }))} />
        {drawn && <div className="dg-with" role="group" aria-label={d('beside')}><span aria-hidden="true">{d('beside')}</span>{DRAWN.filter(x => x !== s).map(x => <Chip key={x} pressed={x === mate} onClick={() => go({ canh: x === mate ? '' : x })}>{d(`t_${x}`)}</Chip>)}</div>}
        {(s === 'block' || s === 'sequence' || mate) && <Chip pressed={home} onClick={() => go({ may: !home })}>{d('machines')}</Chip>}
      </div>
      <div className="dg-body" data-drawn={drawn || undefined} data-two={!!mate || undefined}>
        {sheet(s)}{mate && sheet(mate)}
        {drawn && <aside className="dg-about" aria-live="polite">{on ? <About p={part(on)} pick={pick} /> : <><p>{d(mate ? 'press_two' : 'press')}</p>{(s === 'block' || mate === 'block') && <ul className="dg-key"><li data-way><i aria-hidden="true" />{d('way')}</li><li><i aria-hidden="true" />{d('aside')}</li></ul>}</>}</aside>}
      </div>
    </div>
  )
}

/** What each picture must keep, as one text. A rule that is broken stops the release (diagrams.check.ts), so what stands here is so. */
function Rules() {
  const { d, has } = useWords(), rules = judge(MODEL, has), list = (s: Sheet, from: boolean) => rules.filter(r => r.sheet === s && !!r.from === from).map(r => `- ${d(`r_${s}_${r.id}`)}`)
  const text = SHEETS.map(s => { const own = list(s, false), tied = list(s, true); return [`## ${d(s)}`, own.join('\n'), ...(tied.length ? [`### ${d('from_block')}`, tied.join('\n')] : [])].join('\n\n') }).join('\n\n')
  return <div className="dg-rules"><ReactMarkdown components={{ h2: 'h3', h3: 'h4' }}>{text}</ReactMarkdown></div>
}

// ── the block diagram: the way in is drawn strong, the rest is thin and says its words for the block that is asked ──
function Blocks({ on, pick, home, step }: Pick & { home: boolean; step: Line }) {
  const { d } = useWords(), at = useRef<HTMLDivElement>(null), [[wide, high], setSize] = useState([0, 0]), [near, setNear] = useState<string | null>(null), id = useId(), ask = step ? null : on ?? near, asked = !!ask || !!step
  useLayoutEffect(() => {
    const el = at.current!, see = () => setSize([el.clientWidth, innerHeight - (innerWidth >= 1500 ? 340 : 440)])
    see(); const o = new ResizeObserver(see); o.observe(el); addEventListener('resize', see); return () => { o.disconnect(); removeEventListener('resize', see) }
  }, [])
  const l = layout(Math.max(300, wide), Math.min(620, high)), mine = (x: { a: string; b: string }) => step ? step.includes(x.a) && step.includes(x.b) : x.a === ask || x.b === ask, kin = new Set(l.lines.filter(mine).flatMap(x => [x.a, x.b]))
  return (
    <div className="dg-map" ref={at} data-asked={asked || undefined} style={{ height: l.h, '--gap': `${l.gap}px` } as CSSProperties} onPointerLeave={() => setNear(null)}>
      {wide > 0 && <>
        <svg width={l.w} height={l.h} aria-hidden="true">
          <defs>{['', '-way', '-on'].map(k => <marker key={k} id={id + k} className={`dg-tip${k}`} viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth={k ? 10 : 8} markerHeight={k ? 10 : 8} markerUnits="userSpaceOnUse" orient="auto"><path d="M1 1 9 5 1 9" /></marker>)}</defs>
          {[...l.lines].sort((x, y) => Number(mine(x)) - Number(mine(y))).map(x => <path key={x.a + x.b} d={road(x.pts)} data-way={x.way || undefined} data-on={mine(x) || undefined} markerEnd={`url(#${id}${mine(x) ? '-on' : x.way ? '-way' : ''})`} />)}
        </svg>
        {l.words && l.lines.filter(x => asked ? mine(x) : x.way).map(x => <span key={x.a + x.b} className="dg-word" aria-hidden="true" data-side={x.side} style={{ left: x.mid[0], top: x.mid[1] }}>{d(`l_${x.a}_${x.b}`)}</span>)}
        {PARTS.map(q => (
          <button key={q.id} type="button" className="dg-box" style={l.box(q)} aria-pressed={q.id === on} data-far={asked && q.id !== ask && !kin.has(q.id) || undefined} onPointerEnter={e => { if (e.pointerType === 'mouse') setNear(q.id) }} onClick={() => pick(q.id === on ? null : q.id)}>
            {!home && <Icon name={q.icon} />}<b>{d(`p_${q.id}`)}</b>{home && <small>{d(`m_${q.home}`)}</small>}
          </button>
        ))}
      </>}
    </div>
  )
}

/** One block: what it does, whom it calls and who calls it (each can be pressed in its turn), where it runs, which sequences it is in. */
function About({ p, pick }: { p: Part; pick: Pick['pick'] }) {
  const { d } = useWords(), n = copies(p), scenes = SCENES.filter(s => s.steps.flat().includes(p.id))
  const list = (title: string, links: [string, string][], other: 0 | 1) => links.length > 0 && (
    <div><h4>{title}</h4><ul>{links.map(l => <li key={l[other]}><button type="button" onClick={() => pick(l[other])}><Icon name={part(l[other]).icon} /><b>{d(`p_${l[other]}`)}</b><small>{d(`l_${l[0]}_${l[1]}`)}</small></button></li>)}</ul></div>
  )
  return (
    <>
      <h3><Icon name={p.icon} />{d(`p_${p.id}`)}</h3>
      <p>{d(`d_${p.id}`)}</p>
      <div className="dg-calls">{list(d('calls'), LINKS.filter(l => l[0] === p.id), 1)}{list(d('called'), LINKS.filter(l => l[1] === p.id), 0)}</div>
      <dl>
        <div><dt>{d('runs_at')}</dt><dd>{d(`at_${p.home}`)}{n > 0 && `, ${d('copies', { count: n })}`}</dd></div>
        <div><dt>{d('seen_in')}</dt><dd>{scenes.length ? scenes.map(s => d(`sc_${s.id}`)).join(', ') : d('no_scene')}</dd></div>
      </dl>
    </>
  )
}

// ── the sequence diagram ──
function Sequence({ on, pick, home, point }: Pick & { home: boolean; point: (l: Line) => void }) {
  const { d } = useWords(), [id, setId] = useState(SCENES[0].id), s = SCENES.find(x => x.id === id)!, lanes = lanesOf(s), n = lanes.length
  return (
    <>
      <div className="dg-pick" role="group" aria-label={d('sequence')}>{SCENES.map(x => <Chip key={x.id} pressed={x.id === id} onClick={() => setId(x.id)}>{d(`sc_${x.id}`)}</Chip>)}</div>
      <div className="tr-talk" style={{ '--n': n } as CSSProperties}>
        <div className="tr-heads">{lanes.map(p => <button key={p.id} type="button" aria-label={d(`p_${p.id}`)} aria-pressed={p.id === on} data-on={p.id === on || undefined} onClick={() => pick(p.id === on ? null : p.id)}>{!home && <Icon name={p.icon} />}{d(`q_${p.id}`)}{home && <small>{d(`m_${p.home}`)}</small>}</button>)}</div>
        <div className="tr-body"><div className="tr-lanes" aria-hidden="true">{lanes.map((p, i) => <i key={p.id} data-on={p.id === on || undefined} style={{ '--i': i } as CSSProperties} />)}</div>
        <ol onPointerLeave={() => point(null)}>{s.steps.map(([x, y], i) => {
          const a = lanes.findIndex(p => p.id === x), b = lanes.findIndex(p => p.id === y), lo = Math.min(a, b), hi = Math.max(a, b), back = isBack(LINKS, x, y)
          return (
            <li key={i} className="tr-step" onPointerEnter={e => { if (e.pointerType === 'mouse') point([x, y]) }} data-right={lo >= n / 2 || undefined} style={{ '--lo': lo, '--hi': hi } as CSSProperties}>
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
