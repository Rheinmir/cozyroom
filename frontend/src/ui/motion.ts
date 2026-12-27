import { useLayoutEffect, useRef, type RefObject } from 'react'

// How the app answers a hand, in one place (FE-A50, FE-A51): the dip under a finger, the mark that slides to the tab just
// chosen, the cover that flies from its card to its page and back, a panel that leaves the way it came. Everything runs once
// and ends; nothing here changes what a press does, so a browser that cannot animate loses only the movement.
const less = matchMedia('(prefers-reduced-motion: reduce)')
export const still = () => less.matches
export const GLIDE = 'cubic-bezier(.16, 1, .3, 1)'
/** Lets go like a spring: a little past the end, then rest. An older browser has no linear() and throws on it. */
const SPRING = CSS.supports('transition-timing-function', 'linear(0, 1)')
  ? 'linear(0, .42 9%, .92 20%, 1.1 29%, 1.12 35%, 1.05 47%, .99 58%, .985 66%, 1)' : 'cubic-bezier(.3, 1.5, .5, 1)'

// ── the dip ──
const PRESS = 'button, a[href], summary, [role="button"]'
const NOT = ':disabled, [aria-disabled="true"], [data-nopress], [data-nopress] *, .room-spot, .ui-scrim'

/** About the same few pixels for a small button and a wide card: a small thing dips deeper than a big one. */
export const depth = (w: number, h: number) => Math.min(.985, Math.max(.9, 1 - 8 / Math.max(w, h, 1)))

/** One listener for every button and card of the app; the looks' own :active stays as it is. */
export function feelPresses() {
  let el: HTMLElement | null = null, to = 1, since = 0, held: Animation | undefined, wait = 0
  const sink = () => { wait = 0; since = performance.now(); held = el?.animate({ scale: [1, to] }, { duration: still() ? 1 : 90, easing: 'ease-out', fill: 'forwards' }) }
  const rise = (tapped: boolean) => {
    const it = el, was = held
    el = null; held = undefined
    if (!it) return
    if (wait) { clearTimeout(wait); wait = 0; if (!tapped) return }
    // a quick tap is over before the dip is: it is shown whole, then let go
    const now = was ? getComputedStyle(it).scale : '1', from = now === 'none' ? '1' : now, short = !was || performance.now() - since < 90
    was?.cancel()
    if (it.isConnected) it.animate(short ? [{ scale: from }, { scale: to, offset: .16, easing: SPRING }, { scale: 1 }] : [{ scale: from, easing: SPRING }, { scale: 1 }], { duration: still() ? 1 : 460 })
  }
  addEventListener('pointerdown', e => {
    const t = (e.target as Element | null)?.closest?.<HTMLElement>(PRESS)
    if (e.button || !e.isPrimary || !(t instanceof HTMLElement) || t.matches(NOT) || getComputedStyle(t).display === 'inline') return
    el = t; to = depth(t.offsetWidth, t.offsetHeight); held = undefined
    if (e.pointerType === 'touch') wait = window.setTimeout(sink, 60)   // a finger that starts to scroll must not make the list blink
    else sink()
  }, true)
  addEventListener('pointerup', () => rise(true), true)
  addEventListener('pointercancel', () => rise(false), true)
  addEventListener('dragstart', () => rise(false), true)
}

/** A sign that has just changed (play to pause, a heart that fills) grows into its place. */
export function pop(el: Element | null | undefined) {
  if (el && !still()) el.animate([{ scale: .55, opacity: .2 }, { scale: 1, opacity: 1 }], { duration: 420, easing: SPRING })
}

/** Liked: a ring and seven drops leave the heart once. */
export function burst(el: Element | null) {
  if (!el || still()) return
  const r = el.getBoundingClientRect(), ink = getComputedStyle(el).color, box = document.createElement('div')
  box.className = 'fx-burst'
  box.setAttribute('aria-hidden', 'true')
  Object.assign(box.style, { left: `${r.left + r.width / 2}px`, top: `${r.top + r.height / 2}px`, color: ink })
  box.append(...Array.from({ length: 8 }, () => document.createElement('i')))
  document.body.append(box)
  const [ring, ...drops] = [...box.children], R = Math.max(r.width, 20)
  ring.animate([{ transform: 'scale(.3)', opacity: .7 }, { transform: `scale(${R / 14})`, opacity: 0 }], { duration: 420, easing: 'ease-out', fill: 'both' })
  drops.forEach((d, i) => {
    const a = (i / drops.length) * 2 * Math.PI - Math.PI / 2, far = R * (i % 2 ? 1.05 : 1.35), at = (k: number, s: number) => `translate(${Math.cos(a) * far * k}px, ${Math.sin(a) * far * k}px) scale(${s})`
    d.animate([{ transform: at(.25, .4), opacity: 1 }, { transform: at(.8, 1), opacity: 1, offset: .5 }, { transform: at(1, 0), opacity: 1 }], { duration: 620, easing: 'cubic-bezier(.1, .7, .3, 1)', fill: 'both' })
  })
  setTimeout(() => box.remove(), 700)
}

// ── the mark of the chosen one ──
const CHOSEN = '[aria-pressed="true"], [aria-current="page"], [aria-selected="true"]'
const SKIN = ['backgroundColor', 'backgroundImage', 'backgroundSize', 'backgroundPosition', 'backgroundRepeat', 'backgroundOrigin', 'borderRadius', 'boxShadow', 'clipPath'] as const

/** One-of-N rows: what marks the chosen one slides there from the one before, in whatever the look paints it with. `mark`: the painted part inside the button. */
export function useGlide(row: RefObject<HTMLElement>, chosen: string, mark?: string) {
  const was = useRef<{ el: HTMLElement; x: number; y: number; w: number; h: number } | null>(null)
  useLayoutEffect(() => {
    const box = row.current, on = box?.querySelector<HTMLElement>(CHOSEN), el = mark ? on?.querySelector<HTMLElement>(mark) : on
    if (!box || !el) { was.current = null; return }
    const b = box.getBoundingClientRect(), r = el.getBoundingClientRect()
    const now = { el, x: r.left - b.left - box.clientLeft + box.scrollLeft, y: r.top - b.top - box.clientTop, w: r.width, h: r.height }, old = was.current
    was.current = now
    if (!old || old.el === el || !old.el.isConnected || still()) return
    // a look may fade its colours: what is wanted here is the end of that, at once, before and after the slide
    const plain = (then: () => void) => { for (const e of [old.el, el]) e.style.transition = 'none'; then(); el.getBoundingClientRect(); for (const e of [old.el, el]) e.style.transition = '' }
    let css!: CSSStyleDeclaration, skin!: Record<(typeof SKIN)[number], string>
    plain(() => { css = getComputedStyle(el); skin = Object.fromEntries(SKIN.map(k => [k, css[k]])) as typeof skin })
    if (/^rgba\(.*, 0\)$/.test(skin.backgroundColor) && skin.backgroundImage === 'none' && skin.boxShadow === 'none') return   // this look marks it with the letters only
    const ghost = document.createElement('span')
    ghost.className = 'fx-mark'
    ghost.setAttribute('aria-hidden', 'true')
    Object.assign(ghost.style, skin)
    box.append(ghost)
    plain(() => el.setAttribute('data-gliding', ''))
    const at = (p: typeof now) => ({ left: `${p.x}px`, top: `${p.y}px`, width: `${p.w}px`, height: `${p.h}px` })
    const run = ghost.animate([at(old), at(now)], { duration: 300, easing: GLIDE, fill: 'both' })
    const end = () => { ghost.remove(); plain(() => el.removeAttribute('data-gliding')) }
    run.finished.then(end, () => { })
    return () => { run.cancel(); end() }
  }, [chosen]) // eslint-disable-line react-hooks/exhaustive-deps
}

// ── the cover between a card and its page ──
type Seen = { path: string; cover: HTMLElement; box: DOMRect; src: string; at: number }
let went: Seen | null = null, came: Seen | null = null
const fresh = (s: Seen | null, path: string) => (s && s.path === path && performance.now() - s.at < 2000 ? s : null)
/** One address, whatever else it carries (?np = Now Playing over it): an album has a path, a playlist a ?id. */
export const placeOf = (pathname: string, search = '') => {
  const q = new URLSearchParams(search)
  q.delete('np')
  return decodeURI(pathname) + (q.size ? `?${q}` : '')
}
const look = (path: string, cover: HTMLElement): Seen => ({ path, cover: cover.cloneNode(true) as HTMLElement, box: cover.getBoundingClientRect(), src: cover.querySelector('img')?.src ?? '', at: performance.now() })

document.addEventListener('click', e => {
  const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href]'), cover = a?.querySelector<HTMLElement>('.ui-cover, .mu-mosaic')
  went = a && cover ? look(placeOf(a.pathname, a.search), cover) : null
}, true)

/** The card this page was opened from, if it was one: its picture stands in until the page has its own. */
export const openedFrom = (place: string) => fresh(went, place)
export const leaving = (place: string, cover: HTMLElement | null | undefined) => { if (cover?.isConnected) came = look(place, cover) }

/** `s.cover` flies from where it was seen to where `to` stands; `to` waits unseen underneath. */
export function fly(s: Seen, to: HTMLElement) {
  const r = to.getBoundingClientRect(), f = s.box
  if (still() || !f.width || !r.width || f.bottom < 0 || f.top > innerHeight || r.bottom < 0 || r.top > innerHeight) return
  const g = s.cover, end = getComputedStyle(to).borderRadius
  g.classList.add('fx-fly')
  g.setAttribute('aria-hidden', 'true')
  g.style.cssText += `;left:${r.left}px;top:${r.top}px;width:${r.width}px !important;height:${r.height}px !important`
  document.body.append(g)
  to.style.visibility = 'hidden'
  const run = g.animate([
    { transform: `translate(${f.left - r.left}px, ${f.top - r.top}px) scale(${f.width / r.width}, ${f.height / r.height})`, borderRadius: end },
    { transform: 'none', borderRadius: end },
  ], { duration: 460, easing: GLIDE, fill: 'both' })
  run.finished.catch(() => { }).finally(() => { to.style.visibility = ''; g.remove() })
}

/** Back in the list: the cover of the page just left returns to its card, if that card is on the screen. */
export function flyHome(from: string) {
  const s = fresh(came, from)
  came = null
  if (!s || still()) return () => { }
  let left = 14, raf = 0
  const seek = () => {
    const card = [...document.querySelectorAll<HTMLAnchorElement>('.app-main a[href]')].find(a => placeOf(a.pathname, a.search) === s.path)?.querySelector<HTMLElement>('.ui-cover, .mu-mosaic')
    if (card) fly(s, card)
    else if (left--) raf = requestAnimationFrame(seek)
  }
  raf = requestAnimationFrame(() => { raf = requestAnimationFrame(seek) })   // the list is scrolled back to its place first
  return () => cancelAnimationFrame(raf)
}

// ── a panel that goes ──
/** Call while it is still in the page: a picture of it, that nothing can touch, leaves and is gone. The panel itself is closed at once. */
export function depart(...els: (HTMLElement | null | undefined)[]) {
  if (still()) return
  for (const el of els) {
    if (!el?.isConnected) continue
    const g = el.cloneNode(true) as HTMLElement
    for (const n of [g, ...g.querySelectorAll('*')]) for (const a of ['id', 'data-sheet', 'data-dialog', 'role', 'aria-modal', 'autofocus']) n.removeAttribute(a)
    g.setAttribute('aria-hidden', 'true')
    g.setAttribute('inert', '')
    g.classList.add('fx-gone')
    document.body.append(g)
    g.scrollTop = el.scrollTop
    const gone = () => g.remove()
    setTimeout(gone, 260)
  }
}
