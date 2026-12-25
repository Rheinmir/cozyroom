import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { PLACES, type Place } from '../../shell/rooms'
import { THINGS } from './things.gen'

/** The things of a corner: one for each of its own functions, then the ones left over, for the cards its owner adds. */
export const thingsOf = (p: Place) => [...p.doors.map(d => d.key as string), ...[1, 2, 3].map(n => p.key + n).filter(k => k in THINGS)]
const OWNER = new Map(PLACES.flatMap(p => thingsOf(p).map(k => [k, p.key] as const)))

let pen: CanvasRenderingContext2D | null = null
const shapes = new Map<string, Path2D>()
/** The thing at a point of the picture (thousandths), the smaller one where two lie over each other, and the corner it belongs to. */
export function thingAt(x: number, y: number): { thing: string; place: Place['key'] } | null {
  pen ??= document.createElement('canvas').getContext('2d')
  let best: string | null = null, size = Infinity
  for (const [k, { box: [l, t, r, b], d }] of Object.entries(THINGS)) {
    if (x < l || x > r || y < t || y > b || (r - l) * (b - t) >= size || !OWNER.has(k)) continue
    if (!shapes.has(k)) shapes.set(k, new Path2D(d))
    if (pen?.isPointInPath(shapes.get(k)!, x, y)) { best = k; size = (r - l) * (b - t) }
  }
  return best ? { thing: best, place: OWNER.get(best)! } : null
}

/** The light around the things of a corner: a thin line around each, a strong one around the thing whose card is pointed at (FE-A33). */
export function Outlines({ place, lit }: { place?: Place; lit: string | null }) {
  return (
    <svg className="things" viewBox="0 0 1000 1000" aria-hidden="true">
      {place && thingsOf(place).filter(k => k === lit || place.doors.some(d => d.key === k)).map(k => (
        <g key={k} data-thing={k} className={k === lit ? 'is-lit' : undefined}><path d={THINGS[k].d} /><path d={THINGS[k].d} pathLength={1} /></g>
      ))}
    </svg>
  )
}

// Where each petal stands, in cards from the middle of the flower. More than five: around the middle one, ring after ring.
const FEW = [[], [[0, 0]], [[-.56, 0], [.56, 0]], [[0, -.62], [.57, .5], [-.57, .5]], [[0, -1.05], [.6, 0], [0, 1.05], [-.6, 0]], [[0, -1.18], [1.02, -.36], [.62, .8], [-.62, .8], [-1.02, -.36]]]
function petals(n: number): number[][] {
  if (n < FEW.length) return FEW[n]
  const all: number[][] = []
  for (let r = -3; r <= 3; r++) for (let q = -3; q <= 3; q++) all.push([(q + (r % 2 ? .5 : 0)) * 1.06, r * 1.07])
  return all.sort((a, b) => Math.hypot(...a) - Math.hypot(...b) || Math.atan2(a[1], a[0]) - Math.atan2(b[1], b[0])).slice(0, n)
}
type Box = [l: number, t: number, r: number, b: number]
const over = (a: Box, b: Box) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]))

/** The cards of the corner the mouse rests on: they come out of its sign on a spiral, one after the other, and stand like petals beside the things they belong to. */
export function Bloom({ place, cards, closing, lit, onPoint, onEnter }: { place: Place; cards: ReactNode[]; closing: boolean; lit: number; onPoint: (i: number | null) => void; onEnter: () => void }) {
  const at = useRef<HTMLDivElement>(null), n = cards.length
  useLayoutEffect(() => {
    const el = at.current
    if (!el) return
    const lay = () => {
      const home = el.offsetParent!.getBoundingClientRect(), pic = document.querySelector('.room-pic')!.getBoundingClientRect(), k = pic.width / 1000
      const sign = document.querySelector(`.room-spot[data-place="${place.key}"] .room-sign`)!.getBoundingClientRect()
      const own = new Set(place.doors.map(d => d.key as string)), thing = (key: string): Box => { const [l, t, r, b] = THINGS[key].box; return [pic.left + l * k, pic.top + t * k, pic.left + r * k, pic.top + b * k] }
      const mine = [...own].filter(x => x in THINGS).map(thing), rest = [...OWNER.keys()].filter(x => !own.has(x)).map(thing)
      const [sx, sy] = [sign.left + sign.width / 2, sign.top + sign.height / 2], spots = petals(n)
      const frame: Box = [home.left + 12, home.top + 12, home.right - 12, home.bottom - 12]
      const kept = [...document.querySelectorAll('.home-top > *, .recent > *')].map((e): Box => { const r = document.createRange(); r.selectNodeContents(e); const q = e.matches('h1') ? r.getBoundingClientRect() : e.getBoundingClientRect(); return [q.left - 6, q.top - 6, q.right + 6, q.bottom + 6] })
      let best = { cost: Infinity, x: sx, y: sy, w: 150 }
      for (const w of [Math.min(196, Math.max(150, pic.width * .17)), 144]) {
        const h = w * .9
        for (let X = 0; X <= 44; X++) for (let Y = 0; Y <= 30; Y++) {
          const x = frame[0] + (frame[2] - frame[0]) * X / 44, y = frame[1] + (frame[3] - frame[1]) * Y / 30
          // first of all nothing off the screen and nothing over the things of this corner; then off the buttons of the page, near the sign, and off the other things
          let cost = Math.hypot(x - sx, y - sy) * 34 + (w === 144 ? 5000 : 0)
          for (const [px, py] of spots) {
            const b: Box = [x + px * w - w / 2, y + py * h - h / 2, x + px * w + w / 2, y + py * h + h / 2]
            cost += (w * h - over(b, frame)) * 40 + over(b, [sign.left, sign.top, sign.right, sign.bottom]) * 4
            for (const m of mine) { const o = over(b, m); if (o) cost += o * 9 + o / ((m[2] - m[0]) * (m[3] - m[1])) * 60000 }   // a small thing is gone sooner than a big one
            for (const m of kept) cost += over(b, m) * 7
            for (const m of rest) cost += over(b, m) * .25
            if (cost > best.cost) break
          }
          if (cost < best.cost) best = { cost, x, y, w }
        }
      }
      const { x, y, w } = best, h = w * .9
      el.style.cssText = `left:${x - home.left}px;top:${y - home.top}px;--w:${w}px;--h:${h}px`
      ;[...el.querySelectorAll<HTMLElement>('.petal')].forEach((p, i) => {
        const [px, py] = spots[i], dx = px * w, dy = py * h
        p.style.setProperty('--t', `${Math.atan2(dy, dx)}rad`); p.style.setProperty('--r', `${Math.hypot(dx, dy)}px`)
        // all of them start at the sign
        p.style.setProperty('--x', `${sx - x}px`); p.style.setProperty('--y', `${sy - y}px`); p.style.setProperty('--i', `${i}`)
      })
    }
    lay()
    addEventListener('resize', lay)
    return () => removeEventListener('resize', lay)
  }, [place, n])
  return (
    <div className="bloom" ref={at} data-closing={closing || undefined}>
      <div className="hub"><section className={`place place-${place.key}`}>
        {cards.map((c, i) => <div key={i} className="petal" data-lit={i === lit || undefined} onPointerEnter={() => { onEnter(); onPoint(i) }} onPointerLeave={() => onPoint(null)}>{c}</div>)}
      </section></div>
    </div>
  )
}
