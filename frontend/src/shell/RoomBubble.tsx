import { Suspense, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { houseOf, roomFace, wornLook } from '../theme'
import { lazyPage } from '../staleChunk'
import './RoomBubble.css'

const panel = () => import('./RoomPanel')
const RoomPanel = lazyPage(panel)

/** Where it was left: a side of the window and how far down the free height, 0 to 1. null = its own place. Kept on this device. */
type Spot = { side: 'l' | 'r'; y: number } | null
const KEY = 'cozyroom-bubble', FAR = 6
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))
function kept(): Spot {
  try { const [side, y] = (localStorage.getItem(KEY) ?? '').split(' '); return (side === 'l' || side === 'r') && +y >= 0 && +y <= 1 ? { side, y: +y } : null } catch { return null }
}
/** The bubble's place, for the shell: in its own place it stands beside the mini player, which leaves it room. */
export function useSpot() {
  const [spot, set] = useState(kept)
  return [spot, (s: Spot) => { set(s); try { if (s) localStorage.setItem(KEY, `${s.side} ${s.y.toFixed(3)}`); else localStorage.removeItem(KEY) } catch { /* private mode: until the page is closed */ } }] as const
}

const watch = (fn: () => void) => { const o = new MutationObserver(fn); o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); return () => o.disconnect() }
const useLook = () => useSyncExternalStore(watch, wornLook)

/**
 * From any room to any card in two presses (FE-A37). Its face is the room of Trang chủ in the look that is worn: by itself where there is a mouse, in a round button on a phone.
 * It can be dragged out of the way; let go, it goes to the nearer side and stays there. Let go near its own place, it is back in it.
 */
export function RoomBubble({ spot, setSpot, own }: { spot: Spot; setSpot: (s: Spot) => void; own: 'l' | 'r' }) {
  const { t } = useTranslation(), look = useLook()
  const [open, setOpen] = useState(false)
  const at = useRef<HTMLButtonElement>(null), hold = useRef<{ x: number; y: number; far: boolean } | null>(null), dragged = useRef(false)
  const from = useRef<DOMRect | null>(null)
  // the large picture, for the panel and for Trang chủ: at hand before it is asked for, after all that this page needs
  useEffect(() => { const w = setTimeout(() => houseOf(look), 2500); return () => clearTimeout(w) }, [look])

  // let go: it glides from the finger to its side
  useLayoutEffect(() => {
    const b = at.current, a = from.current; from.current = null
    if (!b || !a) return
    b.style.translate = ''
    const n = b.getBoundingClientRect()
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) b.animate([{ translate: `${a.x - n.x}px ${a.y - n.y}px` }, { translate: '0 0' }], { duration: 260, easing: 'cubic-bezier(.2, .8, .2, 1)' })
  })

  const move = (e: PointerEvent) => {
    const h = hold.current; if (!h) return
    const dx = e.clientX - h.x, dy = e.clientY - h.y
    if (!h.far && Math.hypot(dx, dy) < FAR) return
    if (!h.far) { h.far = true; at.current!.dataset.held = '' }
    at.current!.style.translate = `${dx}px ${dy}px`
  }
  const drop = (e: PointerEvent) => {
    const h = hold.current, b = at.current; hold.current = null
    if (!h?.far || !b) return
    delete b.dataset.held; dragged.current = e.type === 'pointerup'
    if (e.type !== 'pointerup') { b.style.translate = ''; return }
    const r = from.current = b.getBoundingClientRect(), css = getComputedStyle(b), top = parseFloat(css.getPropertyValue('scroll-margin-top')), low = parseFloat(css.getPropertyValue('scroll-margin-bottom'))
    const side = r.x + r.width / 2 < innerWidth / 2 ? 'l' : 'r', size = b.offsetHeight, y = clamp((r.y + (r.height - size) / 2 - top) / Math.max(1, innerHeight - top - low - size), 0, 1)
    setSpot(side === own && y > .94 ? null : { side, y })
  }

  const s = spot ?? { side: own, y: 1 }
  return (
    <>
      <button
        ref={at} type="button" className="room-bubble" data-side={s.side} data-own={spot ? undefined : ''} style={{ '--y': s.y } as CSSProperties}
        aria-label={t('bubble.open')} aria-haspopup="dialog" aria-expanded={open}
        onPointerEnter={() => void panel()} onFocus={() => void panel()}
        // held at once: a quick pull is off the bubble before its first move arrives
        onPointerDown={e => { dragged.current = false; if (e.button === 0) { hold.current = { x: e.clientX, y: e.clientY, far: false }; e.currentTarget.setPointerCapture(e.pointerId) } }}
        onMouseDown={e => e.preventDefault()}   // or Chrome drags the picture of the page that lies under the bubble
        onPointerMove={move} onPointerUp={drop} onPointerCancel={drop}
        onClick={() => { if (dragged.current) dragged.current = false; else setOpen(true) }}
      >
        <img src={roomFace(look)} alt="" width={64} height={64} decoding="async" draggable={false} />
      </button>
      {open && <Suspense fallback={null}><RoomPanel anchor={at.current} look={look} onClose={() => setOpen(false)} /></Suspense>}
    </>
  )
}
