import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Segmented } from '../ui'
import type { Color } from './book'
import { dyed, painted } from './cut'
import type { Part } from './photo'
import type { Piece } from './pieces'

const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
/** A garment as it is, in another colour, or as flat blocks: only the part of the photo where it lies. */
export function Cutout({ p, want, blocks, className }: { p: Piece; want?: Color; blocks?: boolean; className?: string }) {
  const at = useRef<HTMLCanvasElement>(null), [x0, y0, x1, y1] = p.box
  useEffect(() => {
    if (!p.cut || !at.current) return
    const px = blocks ? painted(p.cut, p.who, p.blocks.map((b, i) => !i && want ? want.rgb : rgb(b.hex))) : want ? dyed(p.cut, p.own, p.blocks, 0, want.lab, p.w, p.h) : p.cut
    at.current.getContext('2d')!.putImageData(new ImageData(px as Uint8ClampedArray<ArrayBuffer>, p.w, p.h), -x0, -y0)
  }, [p.cut, p.who, p.blocks, want, blocks])   // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={at} className={className} width={x1 - x0} height={y1 - y0} aria-hidden="true" />
}

const TALL = 1.25, LAYER: Part[] = ['legs', 'top', 'other']   // the lower piece under the upper one, the rest in front
/** Where a piece belongs when nobody has moved it: middle and width, as shares of the stage. */
function home(p: Piece, all: Piece[]): [number, number, number] {
  const shape = (p.box[3] - p.box[1]) / (p.box[2] - p.box[0]), fit = (w: number, h: number) => Math.min(w, h * TALL / shape), alone = all.length < 2
  if (alone) return [.5, .5, fit(.82, .86)]
  const twins = all.filter(q => q.part === p.part), k = twins.indexOf(p), step = p.part === 'other' ? 0 : k * .05
  if (p.part === 'top') { const s = fit(.78, .5); return [.5 + step, .04 + s * shape / TALL / 2 + step, s] }
  if (p.part === 'legs') { const s = fit(.62, .56); return [.5 + step, .97 - s * shape / TALL / 2, s] }
  const s = fit(.3, .22); return [k % 2 ? .17 : .83, .86 - Math.floor(k / 2) * .24, s]
}

/** The pieces on one figure: dragged where they belong, made larger or smaller, dyed in a colour of the combination. */
export function Stage({ all, on, pick: choose, colors, blocks, change }: { all: Piece[]; on: number; pick: (id: number) => void; colors: Color[]; blocks: boolean; change: (id: number, p: Partial<Piece>) => void }) {
  const { t } = useTranslation(), at = useRef<HTMLDivElement>(null), pieces = useMemo(() => all.filter(p => p.cut), [all]), mine = pieces.find(p => p.id === on) ?? pieces[0], held = useRef<{ id: number; from: [number, number, number]; points: Map<number, [number, number]>; start: Map<number, [number, number]>; size: boolean } | null>(null)
  const spot = useMemo(() => new Map(pieces.map(p => [p.id, p.place ?? home(p, pieces)])), [pieces]), order = [...pieces].sort((a, b) => LAYER.indexOf(a.part) - LAYER.indexOf(b.part)), name = (p: Piece) => t('mau.piece', { n: all.indexOf(p) + 1 })
  // another piece has another photo and other colours above: the stage stays where the finger is
  const was = useRef<number | null>(null), pick = (id: number) => { if (id !== on) was.current = at.current!.getBoundingClientRect().top; choose(id) }
  useLayoutEffect(() => { if (was.current === null) return; const by = at.current!.getBoundingClientRect().top - was.current; was.current = null; let e: HTMLElement | null = at.current; while (e && !(e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY))) e = e.parentElement; (e ?? document.scrollingElement)?.scrollBy({ top: by, behavior: 'instant' }) }, [on])
  const put = (id: number, [x, y, s]: [number, number, number]) => change(id, { place: [Math.max(.02, Math.min(.98, x)), Math.max(.02, Math.min(.98, y)), Math.max(.08, Math.min(1.6, s))] })
  const where = (e: React.PointerEvent): [number, number] => { const r = at.current!.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height] }
  /** The topmost piece that has cloth under the finger: the clear corners of one do not hide another. */
  const under = ([x, y]: [number, number]) => [...order].reverse().find(p => { const [cx, cy, s] = spot.get(p.id)!, bw = p.box[2] - p.box[0], bh = p.box[3] - p.box[1], u = ((x - cx) / s + .5) * bw, v = ((y - cy) * TALL / s) * bw + bh / 2; return u >= 0 && v >= 0 && u < bw && v < bh && p.cut![((Math.floor(v) + p.box[1]) * p.w + Math.floor(u) + p.box[0]) * 4 + 3] > 40 })
  const down = (e: React.PointerEvent, size?: Piece) => {
    const q = where(e), g = held.current; if (g && g.points.size === 1 && !g.size) { g.points.set(e.pointerId, q); g.start = new Map(g.points); g.from = spot.get(g.id)!; at.current!.setPointerCapture(e.pointerId); return }   // a second finger: size
    const p = size ?? under(q); if (!p) return
    e.preventDefault(); e.stopPropagation(); pick(p.id); at.current!.setPointerCapture(e.pointerId); held.current = { id: p.id, from: spot.get(p.id)!, points: new Map([[e.pointerId, q]]), start: new Map([[e.pointerId, q]]), size: !!size }
  }
  const move = (e: React.PointerEvent) => {
    const g = held.current; if (!g?.points.has(e.pointerId)) return
    g.points.set(e.pointerId, where(e)); const now = [...g.points.values()], was = [...g.start.values()], [x, y, s] = g.from, far = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * TALL)
    if (g.size) put(g.id, [x, y, s * far(now[0], [x, y]) / Math.max(.02, far(was[0], [x, y]))])
    else if (now.length > 1) put(g.id, [x + (now[0][0] + now[1][0] - was[0][0] - was[1][0]) / 2, y + (now[0][1] + now[1][1] - was[0][1] - was[1][1]) / 2, s * far(now[0], now[1]) / Math.max(.02, far(was[0], was[1]))])
    else put(g.id, [x + now[0][0] - was[0][0], y + now[0][1] - was[0][1], s])
  }
  const up = (e: React.PointerEvent) => { const g = held.current; if (!g?.points.delete(e.pointerId)) return; if (!g.points.size) held.current = null; else { g.start = new Map(g.points); g.from = spot.get(g.id)! } }
  const key = (e: React.KeyboardEvent, p: Piece) => { const [x, y, s] = spot.get(p.id)!, d = { ArrowLeft: [-.02, 0, 1], ArrowRight: [.02, 0, 1], ArrowUp: [0, -.02, 1], ArrowDown: [0, .02, 1], '+': [0, 0, 1.06], '=': [0, 0, 1.06], '-': [0, 0, .94] }[e.key]; if (!d) return; e.preventDefault(); put(p.id, [x + d[0], y + d[1], s * d[2]]) }
  return (
    <section className="cl-fit">
      <h2>{t('mau.fit')}</h2>
      <div ref={at} className="cl-stage" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        {order.map(p => { const [x, y, s] = spot.get(p.id)!, me = p === mine; return (
          <div key={p.id} role="button" tabIndex={0} className="cl-worn" aria-pressed={me} aria-label={`${name(p)}, ${t(`mau.${p.part}`)}. ${t('mau.fit_hint')}`} onKeyDown={e => key(e, p)} onFocus={() => pick(p.id)} style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${s * 100}%` }}>
            <Cutout p={p} want={p.dye === null ? undefined : colors[p.dye]} blocks={blocks} />
            {me && <span className="cl-size" aria-hidden="true" onPointerDown={e => down(e, p)} />}
          </div>) })}
      </div>
      <div className="cl-fit-side">
        <p>{t('mau.fit_hint')}</p>
        {pieces.length > 1 && <Segmented label={t('mau.part')} value={mine.part} onChange={part => change(mine.id, { part, place: null })} options={(['top', 'legs', 'other'] as const).map(value => ({ value, label: t(`mau.${value}`) }))} />}
        {colors.length > 0 && <div className="cl-dyes" role="group" aria-label={t('mau.dye', { n: all.indexOf(mine) + 1 })}>
          <h3>{pieces.length > 1 ? t('mau.dye', { n: all.indexOf(mine) + 1 }) : t('mau.dye_one')}</h3>
          <button type="button" aria-pressed={mine.dye === null} onClick={() => change(mine.id, { dye: null })}><i style={{ background: mine.blocks[0]?.hex }} /><b>{t('mau.real')}</b></button>
          {colors.map((c, i) => <button key={c.n} type="button" aria-pressed={mine.dye === i} onClick={() => change(mine.id, { dye: i })}><i style={{ background: c.hex }} /><b>{c.name}</b></button>)}
        </div>}
        {mine.place && <Button variant="ghost" icon="refresh" onClick={() => change(mine.id, { place: null })}>{t('mau.back')}</Button>}
      </div>
    </section>
  )
}
