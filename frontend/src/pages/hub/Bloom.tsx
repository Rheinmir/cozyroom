import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { PLACES, type Place } from '../../shell/rooms'
import { useWeather } from './Moods'
import { wornLook } from '../../theme'
import { useThemeName } from '../../ui'
import { isThing, thingsIn } from './things'

/** The things of a corner: one for each of its own functions, then the ones left over, for the cards its owner adds. */
export const thingsOf = (p: Place) => [...p.doors.map(d => d.key as string), ...[1, 2, 3].map(n => p.key + n).filter(isThing)]
const OWNER = new Map(PLACES.flatMap(p => thingsOf(p).map(k => [k, p.key] as const)))

let pen: CanvasRenderingContext2D | null = null
const shapes = new Map<string, Path2D>()   // by the line itself: a thing may have another one in another look
/** The thing at a point of the picture (thousandths), the smaller one where two lie over each other, and the corner it belongs to. */
export function thingAt(x: number, y: number): { thing: string; place: Place['key'] } | null {
  pen ??= document.createElement('canvas').getContext('2d')
  let best: string | null = null, size = Infinity
  for (const [k, { box: [l, t, r, b], d }] of Object.entries(thingsIn(wornLook()))) {
    if (x < l || x > r || y < t || y > b || (r - l) * (b - t) >= size || !OWNER.has(k)) continue
    if (!shapes.has(d)) shapes.set(d, new Path2D(d))
    if (pen?.isPointInPath(shapes.get(d)!, x, y)) { best = k; size = (r - l) * (b - t) }
  }
  return best ? { thing: best, place: OWNER.get(best)! } : null
}

/** The light around the things of a corner: a thin line around each, a strong one around the thing whose card is pointed at (FE-A33). */
export function Outlines({ place, lit }: { place?: Place; lit: string | null }) {
  const weather = useWeather(), things = thingsIn(useThemeName())
  return (
    <svg className="things" viewBox="0 0 1000 1000" aria-hidden="true">
      {place && thingsOf(place).filter(k => k === lit || place.doors.some(d => d.key === k)).map(k => {
        const d = k === lit && !(weather && k === 'arxiv') && things[k].end || things[k].d   // pointed at, it moves (Acts), and the line goes where it goes
        return <g key={k} data-thing={k} className={k === lit ? 'is-lit' : undefined}><path d={d} /><path d={d} pathLength={1} /></g>
      })}
    </svg>
  )
}

const GAP = 14
/** The ways n cards can be laid out, in cards from the middle: one column, one row, and the blocks between. A short last row stands in the middle. */
function layouts(n: number): number[][][] {
  return Array.from({ length: n }, (_, k) => k + 1).filter(c => c === 1 || c === n || n % c === 0 || c === Math.ceil(Math.sqrt(n))).map(c => {
    const rows = Math.ceil(n / c)
    return Array.from({ length: n }, (_, i) => { const r = Math.floor(i / c), inRow = r === rows - 1 ? n - r * c : c; return [i % c - (inRow - 1) / 2, r - (rows - 1) / 2] })
  })
}
type Box = [l: number, t: number, r: number, b: number]
const over = (a: Box, b: Box) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]))

/** The cards of the corner the mouse rests on: a hand of cards, laid down beside its sign and spread out into a straight row, column or block. */
export function Bloom({ place, cards, closing, lit, onPoint, onEnter }: { place: Place; cards: ReactNode[]; closing: boolean; lit: number; onPoint: (i: number | null) => void; onEnter: () => void }) {
  const at = useRef<HTMLDivElement>(null), n = cards.length
  useLayoutEffect(() => {
    const el = at.current
    if (!el) return
    const lay = () => {
      const home = el.offsetParent!.getBoundingClientRect(), pic = document.querySelector('.room-pic')!.getBoundingClientRect(), k = pic.width / 1000
      const sign = document.querySelector(`.room-spot[data-place="${place.key}"] .room-sign`)!.getBoundingClientRect()
      const things = thingsIn(wornLook()), own = new Set(place.doors.map(d => d.key as string)), thing = (key: string): Box => { const [l, t, r, b] = things[key].box; return [pic.left + l * k, pic.top + t * k, pic.left + r * k, pic.top + b * k] }
      const mine = [...own].filter(isThing).map(thing), rest = [...OWNER.keys()].filter(x => !own.has(x)).map(thing)
      const [sx, sy] = [sign.left + sign.width / 2, sign.top + sign.height / 2], ways = layouts(n)
      const frame: Box = [home.left + 12, home.top + 12, home.right - 12, home.bottom - 12]
      const kept = [...document.querySelectorAll('.home-top > *, .recent > *')].map((e): Box => { const r = document.createRange(); r.selectNodeContents(e); const q = e.matches('h1') ? r.getBoundingClientRect() : e.getBoundingClientRect(); return [q.left - 6, q.top - 6, q.right + 6, q.bottom + 26]   /* an ornament may stand out above a card */ })
      let best = { cost: Infinity, x: sx, y: sy, w: 150, spots: ways[0] }
      for (const w of [Math.min(196, Math.max(150, pic.width * .17)), 144]) {
        const h = w * .9, W = w + GAP, H = h + GAP
        for (const spots of ways) for (let X = 0; X <= 44; X++) for (let Y = 0; Y <= 30; Y++) {
          const x = frame[0] + (frame[2] - frame[0]) * X / 44, y = frame[1] + (frame[3] - frame[1]) * Y / 30
          // first of all nothing off the screen and nothing over the things of this corner; then off the buttons of the page, near the sign, and off the other things
          let cost = Math.hypot(x - sx, y - sy) * 34 + (w === 144 ? 5000 : 0)
          for (const [px, py] of spots) {
            const b: Box = [x + px * W - w / 2, y + py * H - h / 2, x + px * W + w / 2, y + py * H + h / 2]
            cost += (w * h - over(b, frame)) * 40 + over(b, [sign.left, sign.top, sign.right, sign.bottom]) * 4
            for (const m of mine) { const o = over(b, m); if (o) cost += o * 9 + o / ((m[2] - m[0]) * (m[3] - m[1])) * 60000 }   // a small thing is gone sooner than a big one
            for (const m of kept) cost += over(b, m) * 7
            for (const m of rest) cost += over(b, m) * .25
            if (cost > best.cost) break
          }
          if (cost < best.cost) best = { cost, x, y, w, spots }
        }
      }
      const { x, y, w, spots } = best, h = w * .9, cells = spots.map(([px, py]) => [px * (w + GAP), py * (h + GAP)])
      // the hand lies on the place next to the sign; the others slide out from under it, the nearest first
      const near = cells.map(([cx, cy], i) => [Math.hypot(x + cx - sx, y + cy - sy), i]).sort((a, b) => a[0] - b[0]).map(q => q[1]), [ox, oy] = cells[near[0]]
      const far = Math.hypot(sx - x - ox, sy - y - oy) || 1, [tx, ty] = [(sx - x - ox) / far * 22, (sy - y - oy) / far * 22]
      el.style.cssText = `left:${x - home.left}px;top:${y - home.top}px;--w:${w}px;--h:${h}px`
      ;[...el.querySelectorAll<HTMLElement>('.petal')].forEach((p, i) => {
        const k = near.indexOf(i), set = (name: string, v: string | number) => p.style.setProperty(name, `${v}`)
        set('--x', `${cells[i][0]}px`); set('--y', `${cells[i][1]}px`); set('--i', k); p.style.zIndex = `${n - k}`
        set('--from-x', `${ox + tx}px`); set('--from-y', `${oy + ty}px`); set('--tilt', `${(k - (n - 1) / 2) * 4}deg`)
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
