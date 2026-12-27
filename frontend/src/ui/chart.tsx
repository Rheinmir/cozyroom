import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react'
import './chart.css'

// Chart kit for the A1 skin (recharts pages: Thống kê nghe, Xu hướng, Thống kê AI). Colours are the
// validated --viz-* tokens in chart.css; recharts takes them as CSS var() strings.

/** Categorical slots in their fixed order (never cycled by rank). */
export const VIZ = Array.from({ length: 8 }, (_, i) => `var(--viz-${i + 1})`)
/** Slot for the i-th entity; past 8 the series must be folded into "Khác" by the caller. */
export const vizAt = (i: number) => VIZ[i % VIZ.length]
/** Ordinal ramp (impact tiers): o1 = most important. */
export const VIZ_ORD = ['var(--viz-o1)', 'var(--viz-o2)', 'var(--viz-o3)', 'var(--viz-o4)']

/** Stable slot for a name (languages, models): the same name keeps the same colour on every chart. */
export function vizFor(name: string) {
  let h = 0
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0
  return VIZ[h % VIZ.length]
}

/** Axis ticks: secondary ink (≥ 6:1 on the card), 12 px minimum. */
export const TICK = { fill: 'var(--c-ink-2)', fontSize: 12 }
/** Shared axis look: recessive line, no tick marks. */
export const AXIS = { tick: TICK, stroke: 'var(--viz-axis)', tickLine: false } as const
/** Horizontal hairlines only. */
export const GRID = { stroke: 'var(--viz-grid)', vertical: false } as const
/** For horizontal bar charts: vertical hairlines only. */
export const GRID_V = { stroke: 'var(--viz-grid)', horizontal: false } as const

const TIP_BOX: CSSProperties = {
  background: 'var(--c-surface-1)', border: '1px solid var(--c-line-2)', borderRadius: 10,
  color: 'var(--c-ink)', fontSize: 13, boxShadow: 'var(--sh-2)', padding: '8px 12px',
}
/** Tooltip props: opaque card, values in ink (never in the series colour). */
export const TIP = {
  contentStyle: TIP_BOX,
  itemStyle: { color: 'var(--c-ink)', padding: 0 },
  labelStyle: { color: 'var(--c-ink-2)', fontWeight: 600, marginBottom: 2 },
  cursor: { fill: 'var(--viz-cursor)' },
} as const
/** Tooltip props for line charts (cursor is a vertical rule). */
export const TIP_LINE = { ...TIP, cursor: { stroke: 'var(--viz-axis)', strokeWidth: 1 } } as const

/**
 * True once `ref` comes within ~one screen of the viewport (then stays true). Charts below the fold
 * mount only then: opening a dashboard of 9 charts no longer renders all of them in one long task
 * (FE-P02), and per-item requests (sparklines) go out only for what is about to be seen.
 */
export function useNear<T extends Element>(ref: RefObject<T>, enabled = true, margin = '400px 0px') {
  const [near, setNear] = useState(!enabled)
  useEffect(() => {
    if (near) return
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') { setNear(true); return }
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { setNear(true); io.disconnect() } }, { rootMargin: margin })
    io.observe(el)
    return () => io.disconnect()
  }, [near, ref])
  return near
}

export function ChartCard({ title, sub, span, actions, children, className, id, lazy }: {
  title: ReactNode
  sub?: ReactNode
  /** Desktop columns out of 12 (4, 6, 8, 12). Phone is always one column. */
  span?: 4 | 6 | 8 | 12
  actions?: ReactNode
  children: ReactNode
  className?: string
  id?: string
  /** Mount the chart only when the card nears the viewport; the number is the space kept meanwhile (px). */
  lazy?: number
}) {
  const ref = useRef<HTMLElement>(null)
  // drawn when it comes into sight, not before: a chart that draws itself unseen has nothing to show
  const near = useNear(ref, !!lazy, '0px 0px -60px')
  const cls = ['viz-card', span && `viz-span-${span}`, className].filter(Boolean).join(' ')
  return (
    <section className={cls} aria-labelledby={id} ref={ref}>
      <div className="viz-card-h">
        <h2 className="viz-card-t" id={id}>{title}</h2>
        {actions}
      </div>
      {sub && <p className="viz-card-sub">{sub}</p>}
      {near ? children : <div style={{ height: lazy }} aria-hidden="true" />}
    </section>
  )
}

/** A chart draws itself once, when it is first seen, quickly; what is pointed at stays, the rest steps back (chart.css). */
export const BAR = { isAnimationActive: 'auto', animationDuration: 620, animationEasing: 'ease-out', activeBar: true } as const
export const LINE = { isAnimationActive: 'auto', animationDuration: 900, animationEasing: 'ease-out', activeDot: { r: 5, stroke: 'var(--c-surface-1)', strokeWidth: 2 } } as const
/** The ground under the only line of a chart: its own colour, fading down to nothing. Use: fill={shade(id)} next to <Shade id/>. */
export const shade = (id: string) => `url(#shade-${id})`
export const Shade = ({ id, color = 'var(--viz-1)' }: { id: string; color?: string }) => (
  <linearGradient id={`shade-${id}`} x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stopColor={color} stopOpacity={.34} /><stop offset="1" stopColor={color} stopOpacity={.02} />
  </linearGradient>
)
/** Slanting lines = not finished yet (today). */
export const Unfinished = ({ id, color = 'var(--viz-1)' }: { id: string; color?: string }) => (
  <pattern id={id} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
    <rect width="6" height="6" fill={color} opacity={.28} /><rect width="3" height="6" fill={color} />
  </pattern>
)

/** A headline number whose digits come up one after the other. Read out and copied as one number. */
export function Figure({ children }: { children: string }) {
  return (
    <span className="viz-fig" key={children}>
      <span className="u-sr">{children}</span>
      <span aria-hidden="true">{[...children].map((c, i) => <i key={i} style={{ '--i': i } as CSSProperties}>{c}</i>)}</span>
    </span>
  )
}

/** HTML legend: a dot in the series colour + its name in ink. */
export function VizLegend({ items }: { items: { name: ReactNode; color: string; key?: string }[] }) {
  return (
    <ul className="viz-legend">
      {items.map((it, i) => (
        <li key={it.key ?? i}><span className="viz-dot" style={{ background: it.color }} aria-hidden="true" /><span>{it.name}</span></li>
      ))}
    </ul>
  )
}
