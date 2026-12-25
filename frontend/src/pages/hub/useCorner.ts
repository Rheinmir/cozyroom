import { useCallback, useEffect, useRef, useState, type PointerEvent as Moved } from 'react'
import type { Place } from '../../shell/rooms'
import { thingAt } from './Bloom'
import { SPOTS } from './room'

type Key = Place['key']
/** Room enough beside the picture, and a mouse that can rest on it: a finger presses the corner and gets the sheet. */
const roomy = () => matchMedia('(min-width: 900px) and (min-height: 620px)').matches

/** Which corner the mouse rests on and which of its things it points at.
 *  The way from a thing to its card leads over the floor, over other corners and is taken slowly: the cards stay as long as the mouse is
 *  anywhere between the corner and them, and another corner takes over only when the mouse stops there. */
export function useCorner(shut: boolean) {
  const [on, setOn] = useState<Key | null>(null), [closing, setClosing] = useState(false), [lit, setLit] = useState<string | null>(null)
  const timer = useRef(0), waiting = useRef<Key | 'none' | null>(null), now = useRef<Key | null>(null), last = useRef<PointerEvent | null>(null)
  const calm = useCallback(() => { clearTimeout(timer.current); waiting.current = null }, [])
  const wait = useCallback((what: Key | 'none', ms: number, fn: () => void) => { clearTimeout(timer.current); waiting.current = what; timer.current = window.setTimeout(() => { waiting.current = null; fn() }, ms) }, [])
  const show = useCallback((k: Key | null) => { now.current = k; setClosing(false); setOn(k) }, [])
  const leave = useCallback(() => { if (now.current && waiting.current !== 'none') wait('none', 260, () => { setLit(null); setClosing(true); wait('none', 170, () => show(null)) }) }, [show, wait])
  const stay = useCallback(() => { calm(); setClosing(false) }, [calm])
  useEffect(() => calm, [calm])
  useEffect(() => { if (shut) { calm(); setLit(null); show(null) } }, [shut, calm, show])
  const hit = useCallback((e: { clientX: number; clientY: number }) => {
    const r = document.querySelector('.room-pic')?.getBoundingClientRect()
    if (!r) return null
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height, t = thingAt(x * 1000, y * 1000)
    const place = t?.place ?? (Object.keys(SPOTS) as Key[]).find(k => { const [l, u, w, h] = SPOTS[k].box; return x > l && x < l + w && y > u && y < u + h })
    return place ? { place, thing: t?.thing ?? null } : null
  }, [])
  // the cards are open: the whole page is watched, not only the picture
  useEffect(() => {
    if (!on || shut) return
    const between = (e: PointerEvent) => {
      const all = [...document.querySelectorAll(`.petal, [data-place="${on}"]`)].map(x => x.getBoundingClientRect())
      return e.clientX > Math.min(...all.map(r => r.left)) - 16 && e.clientX < Math.max(...all.map(r => r.right)) + 16 && e.clientY > Math.min(...all.map(r => r.top)) - 16 && e.clientY < Math.max(...all.map(r => r.bottom)) + 16
    }
    const move = (e: PointerEvent) => {
      last.current = e
      if (e.pointerType === 'touch' || (e.target as Element).closest?.('.petal')) return
      const h = (e.target as Element).closest?.('.room-pic') ? hit(e) : null
      setLit(h?.place === on ? h.thing : null)
      if (h && h.place !== on) wait(h.place, 160, () => { setLit(h.thing); show(h.place) })
      else if (h || between(e)) stay()
      else leave()
    }
    if (last.current) move(last.current)   // the mouse may have gone on to another corner while these cards were being put up
    document.addEventListener('pointermove', move); document.documentElement.addEventListener('pointerleave', leave)
    return () => { document.removeEventListener('pointermove', move); document.documentElement.removeEventListener('pointerleave', leave) }
  }, [on, shut, hit, show, stay, leave, wait])
  const pic = {
    onPointerMove: (e: Moved) => {
      last.current = e.nativeEvent
      if (now.current || e.pointerType === 'touch' || shut || !roomy()) return
      const h = hit(e)
      if (!h) calm()
      else if (h.place !== waiting.current) wait(h.place, 90, () => { setLit(h.thing); show(h.place) })
    },
    onPointerLeave: () => { if (!now.current) calm() },
  }
  return { on, closing, lit, setLit, stay, pic, hit }
}
