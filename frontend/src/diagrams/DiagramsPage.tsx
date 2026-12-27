import { useId, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router-dom'
import { usePlayer } from '../PlayerContext'
import { Button, Chip, Icon, PageHeader, Segmented } from '../ui'
import { FILM_MADE } from './film.gen'
import { LINKS, PARTS, SCENES, copies, isBack, lanesOf, part, wires, type Part, type Spot } from './model'
import { layout, road } from './draw'
import { Health, canExamine } from './Health'
import { Rules } from './Rules'
import { CORNERS, linesOf, partsOf, WORKS, type Work } from './works'
import type { Sheet } from './rules'
import '../trace/trace.css'
import './diagrams.css'

const SHEETS: Sheet[] = ['block', 'sequence', 'deploy', 'film'], TABS = [...SHEETS, 'rules'] as const
type Tab = (typeof TABS)[number]
const DRAWN = ['block', 'sequence', 'deploy'] as const
/** Lines that light up in the block diagram: the step of the sequence that is pointed at beside it, or the way of one function. */
type Line = [from: string, to: string]
const EN: Partial<Record<Tab, string>> = { block: 'Block diagram', sequence: 'Sequence diagram', deploy: 'Deployment diagram' }   // the names people know them by, beside the Vietnamese ones
type Pick = { on: string | null; pick: (id: string | null) => void }
const useWords = () => { const { t, i18n } = useTranslation(); return { d: (k: string, o: Record<string, unknown> = {}) => t(`dia.${k}`, o), has: (k: string) => i18n.exists(`dia.${k}`), en: i18n.language === 'en' } }

/** /system/diagrams: pictures of the house, one over the whole screen or two side by side, never three: which machine a block stands on is written on the blocks themselves instead.
 *  Beside or under them the block that was pressed; then a film that explains them, and the rules they keep. All of it comes from model.ts. The address keeps what is open: xem, canh (the one beside), may (machines). */
export default function DiagramsPage() {
  const { d, en } = useWords(), [on, setOn] = useState<string | null>(null), [work, setWork] = useState<Work | null>(null), see = useRef<HTMLDivElement>(null), [step, setStep] = useState<Line | null>(null), [params, setParams] = useSearchParams()
  const s: Tab = TABS.find(x => x === params.get('xem')) ?? 'block', drawn = s !== 'film' && s !== 'rules', mate = drawn ? DRAWN.find(x => x === params.get('canh') && x !== s) : undefined, home = params.get('may') === '1'
  const beside = useRef<HTMLElement>(null), left = useRef(0), keep = () => { if (!on && !work) left.current = beside.current?.scrollTop ?? 0 }   // the list is found again where it was left
  useLayoutEffect(() => { beside.current?.scrollTo(0, on || work ? 0 : left.current) }, [on, work])
  useLayoutEffect(() => {   // what stands beside the picture is as tall as the room left on the screen: it scrolls by itself, the picture stays
    const el = beside.current, page = el?.closest('.app-main'); if (!el || !page) return
    const fit = () => el.style.setProperty('--room', `${Math.max(240, page.getBoundingClientRect().bottom - el.getBoundingClientRect().top - 56)}px`), o = new ResizeObserver(fit)
    o.observe(page); page.addEventListener('scroll', fit, { passive: true }); page.addEventListener('animationend', fit)
    return () => { o.disconnect(); page.removeEventListener('scroll', fit); page.removeEventListener('animationend', fit) }
  }, [drawn, mate])
  const pick = (id: string | null) => { keep(); setOn(id); setWork(null) }, walk = (w: Work | null) => { keep(); setOn(null); setWork(w); if (w) see.current?.scrollIntoView({ block: 'nearest' }) }, lit = mate && step ? [step] : work ? linesOf(work) : null
  const go = (next: { xem?: Tab; canh?: string; may?: boolean }) => {
    const xem = next.xem ?? s, canh = next.canh ?? (mate === xem ? s : params.get('canh') ?? ''), may = next.may ?? home   // the tab of the picture beside: the two change places
    setStep(null); setParams({ ...(xem !== 'block' ? { xem } : {}), ...(canh && canh !== xem ? { canh } : {}), ...(may ? { may: '1' } : {}) }, { replace: true })
  }
  const sheet = (x: Tab) => (
    <section key={x} aria-labelledby={`dg-h-${x}`} className="dg-sheet" data-is={x}>
      <h2 id={`dg-h-${x}`}>{d(x)}{!en && EN[x] && <small lang="en">{EN[x]}</small>}</h2>
      <p className="dg-q">{d(`${x}_q`)}</p>
      <div className="dg-pic" ref={x === 'block' ? see : undefined}>{x === 'block' ? <Blocks on={on} pick={pick} home={home} lit={lit} /> : x === 'sequence' ? <Sequence on={on} pick={pick} home={home} point={setStep} /> : x === 'deploy' ? <Machines on={on} pick={pick} /> : x === 'film' ? <Film /> : <Rules sheets={SHEETS} />}</div>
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
        {drawn && <aside ref={beside} className="dg-about" aria-live="polite">{on ? <About p={part(on)} pick={pick} walk={walk} /> : work ? <Way w={work} pick={pick} walk={walk} /> : <><p>{d(mate ? 'press_two' : 'press')}</p>{(s === 'block' || mate === 'block') && <ul className="dg-key"><li data-way><i aria-hidden="true" />{d('way')}</li><li><i aria-hidden="true" />{d('aside')}</li></ul>}<Works walk={walk} /></>}</aside>}
      </div>
    </div>
  )
}

// ── the block diagram: the way in is drawn strong, the rest is thin and says its words for the block that is asked ──
function Blocks({ on, pick, home, lit }: Pick & { home: boolean; lit: Line[] | null }) {
  const { d } = useWords(), at = useRef<HTMLDivElement>(null), [[wide, high], setSize] = useState([0, 0]), [near, setNear] = useState<string | null>(null), id = useId(), ask = lit ? null : on ?? near, asked = !!ask || !!lit
  useLayoutEffect(() => {
    const el = at.current!, see = () => setSize([el.clientWidth, innerHeight - (innerWidth >= 1500 ? 340 : 440)])
    see(); const o = new ResizeObserver(see); o.observe(el); addEventListener('resize', see); return () => { o.disconnect(); removeEventListener('resize', see) }
  }, [])
  const l = layout(Math.max(300, wide), Math.min(620, high)), mine = (x: { a: string; b: string }) => lit ? lit.some(l => l.includes(x.a) && l.includes(x.b)) : x.a === ask || x.b === ask, kin = new Set(l.lines.filter(mine).flatMap(x => [x.a, x.b]))
  // what was pressed is told leg by leg: a light goes along the line, the block it reaches wakes up, then the next leg. A block that is only pointed at shows its lines at once.
  const told: Line[] = lit ?? (on ? l.lines.filter(mine).map(x => [x.a, x.b]) : []), run = told.length ? (lit ? '' : on) + told.join() : '', leg = (x: { a: string; b: string }) => lit ? told.findIndex(q => q.includes(x.a) && q.includes(x.b)) : 0
  const reached = (id: string) => { const i = told.findIndex(q => q.includes(id)); return i < 0 ? undefined : (lit ? i : 0) + (told[i][1] === id ? 1 : 0) }
  const hop = (x: { a: string; b: string; pts: [number, number][] }) => run ? { 'data-hop': '', style: { '--i': leg(x), '--len': `${x.pts.reduce((n, p, i) => i ? n + Math.abs(p[0] - x.pts[i - 1][0]) + Math.abs(p[1] - x.pts[i - 1][1]) : 0, 0)}px` } as CSSProperties } : {}
  return (
    <div className="dg-map" ref={at} data-asked={asked || undefined} style={{ height: l.h, '--gap': `${l.gap}px` } as CSSProperties} onPointerLeave={() => setNear(null)}>
      {wide > 0 && <>
        <svg width={l.w} height={l.h} aria-hidden="true">
          <defs>{['', '-way', '-on'].map(k => <marker key={k} id={id + k} className={`dg-tip${k}`} viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth={k ? 10 : 8} markerHeight={k ? 10 : 8} markerUnits="userSpaceOnUse" orient="auto"><path d="M1 1 9 5 1 9" /></marker>)}</defs>
          {l.lines.map(x => <path key={x.a + x.b} d={road(x.pts)} data-way={x.way || undefined} markerEnd={`url(#${id}${x.way ? '-way' : ''})`} />)}
          {l.lines.filter(mine).map(x => <path key={run + x.a + x.b} d={road(x.pts)} data-on="" markerEnd={`url(#${id}-on)`} {...hop(x)} />)}
          {run && l.lines.filter(mine).flatMap(x => { const back = lit && told[leg(x)][0] === x.b; return ['tail', 'head'].map(k => <path key={run + k + x.a + x.b} className="dg-run" data-is={k} d={road(back ? [...x.pts].reverse() : x.pts)} {...hop(x)} />) })}
        </svg>
        {l.words && l.lines.filter(x => asked ? mine(x) : x.way).map(x => <span key={(asked ? run : '') + x.a + x.b} className="dg-word" aria-hidden="true" data-side={x.side} data-hop={asked && run ? '' : undefined} style={{ left: x.mid[0], top: x.mid[1], '--i': leg(x) } as CSSProperties}>{d(`l_${x.a}_${x.b}`)}</span>)}
        {PARTS.map(q => (
          <button key={q.id} type="button" className="dg-box" data-hop={reached(q.id) || undefined} style={{ ...l.box(q), '--i': reached(q.id) } as CSSProperties} aria-pressed={q.id === on} data-far={asked && q.id !== ask && !kin.has(q.id) || undefined} onPointerEnter={e => { if (e.pointerType === 'mouse') setNear(q.id) }} onClick={() => pick(q.id === on ? null : q.id)}>
            {!home && <Icon name={q.icon} />}<b>{d(`p_${q.id}`)}</b>{home && <small>{d(`m_${q.home}`)}</small>}
          </button>
        ))}
      </>}
    </div>
  )
}

/** One block: what it does, whom it calls and who calls it (each can be pressed in its turn), where it runs, which sequences it is in. */
function About({ p, pick, walk }: { p: Part; pick: Pick['pick']; walk: Walk }) {
  const { d } = useWords(), n = copies(p), works = WORKS.filter(w => partsOf(w).includes(p.id)), scenes = SCENES.filter(s => s.steps.flat().includes(p.id))
  const list = (title: string, links: [string, string][], other: 0 | 1) => links.length > 0 && (
    <div><h4>{title}</h4><ul>{links.map(l => <li key={l[other]}><button type="button" onClick={() => pick(l[other])}><Icon name={part(l[other]).icon} /><b>{d(`p_${l[other]}`)}</b><small>{d(`l_${l[0]}_${l[1]}`)}</small></button></li>)}</ul></div>
  )
  return (
    <>
      <h3><Icon name={p.icon} />{d(`p_${p.id}`)}</h3>
      <p>{d(`d_${p.id}`)}</p>
      {canExamine(p.id) && <Health key={p.id} id={p.id} name={d(`p_${p.id}`)} />}
      <div className="dg-calls">{list(d('calls'), LINKS.filter(l => l[0] === p.id), 1)}{list(d('called'), LINKS.filter(l => l[1] === p.id), 0)}</div>
      {works.length < WORKS.length - 3 && works.length > 0 && <div className="dg-works"><h4>{d('used_by', { count: works.length })}</h4><div>{works.map(w => <WorkName key={w.id} w={w} walk={walk} />)}</div></div>}
      <dl>
        <div><dt>{d('runs_at')}</dt><dd>{d(`at_${p.home}`)}{n > 0 && `, ${d('copies', { count: n })}`}</dd></div>
        <div><dt>{d('seen_in')}</dt><dd>{scenes.length ? scenes.map(s => d(`sc_${s.id}`)).join(', ') : d('no_scene')}</dd></div>
      </dl>
    </>
  )
}

type Walk = (w: Work | null) => void
function WorkName({ w, walk }: { w: Work; walk: Walk }) { const { d } = useWords(); return <button type="button" onClick={() => walk(w)}><Icon name={w.icon} />{d(`w_${w.id}`)}</button> }
/** What the house can do, by the corner it is found in. One press shows through which blocks it goes. */
function Works({ walk }: { walk: Walk }) {
  const { d } = useWords(), { t } = useTranslation()
  return (
    <div className="dg-works" data-all>
      <h3>{d('works', { count: WORKS.length })}</h3>
      {CORNERS.map(c => <section key={c}><h4>{c === 'quiet' ? d('quiet') : t(`places.${c}`)}</h4><div>{WORKS.filter(w => w.place === c).map(w => <WorkName key={w.id} w={w} walk={walk} />)}</div></section>)}
    </div>
  )
}
/** One function: what happens, the blocks it goes through in that order, and the door to it. */
function Way({ w, pick, walk }: { w: Work; pick: Pick['pick']; walk: Walk }) {
  const { d } = useWords()
  return (
    <>
      <h3><Icon name={w.icon} />{d(`w_${w.id}`)}</h3>
      <p>{d(`v_${w.id}`)}</p>
      <div className="dg-calls"><div><h4>{d('through')}</h4><ul className="dg-told" key={w.id}>{partsOf(w).map((id, i) => <li key={id} style={{ '--i': i } as CSSProperties}><button type="button" onClick={() => pick(id)}><Icon name={part(id).icon} /><b>{d(`p_${id}`)}</b></button></li>)}</ul></div></div>
      <div className="dg-do">{w.to && <Link className="ui-btn ui-btn--soft" to={w.to}>{d('open')}</Link>}<Button variant="ghost" onClick={() => walk(null)}>{d('all_works')}</Button></div>
    </>
  )
}

// ── the sequence diagram ──
function Sequence({ on, pick, home, point }: Pick & { home: boolean; point: (l: Line | null) => void }) {
  const { d } = useWords(), [id, setId] = useState(SCENES[0].id), s = SCENES.find(x => x.id === id)!, lanes = lanesOf(s), n = lanes.length
  return (
    <>
      <div className="dg-pick" role="group" aria-label={d('sequence')}>{SCENES.map(x => <Chip key={x.id} pressed={x.id === id} onClick={() => setId(x.id)}>{d(`sc_${x.id}`)}</Chip>)}</div>
      <div className="tr-talk" style={{ '--n': n } as CSSProperties}>
        <div className="tr-heads">{lanes.map(p => <button key={p.id} type="button" aria-label={d(`p_${p.id}`)} aria-pressed={p.id === on} data-on={p.id === on || undefined} onClick={() => pick(p.id === on ? null : p.id)}>{!home && <Icon name={p.icon} />}{d(`q_${p.id}`)}{home && <small>{d(`m_${p.home}`)}</small>}</button>)}</div>
        <div className="tr-body"><div className="tr-lanes" aria-hidden="true">{lanes.map((p, i) => <i key={p.id} data-on={p.id === on || undefined} style={{ '--i': i } as CSSProperties} />)}</div>
        <ol key={s.id} className="dg-steps" onPointerLeave={() => point(null)}>{s.steps.map(([x, y], i) => {
          const a = lanes.findIndex(p => p.id === x), b = lanes.findIndex(p => p.id === y), lo = Math.min(a, b), hi = Math.max(a, b), back = isBack(LINKS, x, y)
          return (
            <li key={i} className="tr-step" onPointerEnter={e => { if (e.pointerType === 'mouse') point([x, y]) }} data-right={lo >= n / 2 || undefined} style={{ '--lo': lo, '--hi': hi, '--i': i } as CSSProperties}>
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
