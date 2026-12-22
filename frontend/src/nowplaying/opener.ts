// Who opened Now Playing, and where its cover was on screen at that moment.
// Recorded on every click (capture phase, before React runs the handler that opens the sheet), because the
// mini player unmounts in the same commit that mounts Now Playing — its cover has to be measured first.
// Used for the FLIP (small cover → big cover and back) and to give focus back on close (FE-S03).

export type Opener = { el: HTMLElement; selector: string; rect: DOMRect | null; at: number }

let last: Opener | null = null

/** A selector that finds the "same" control again after a re-mount (the mini player is re-created on close). */
const selectorOf = (el: HTMLElement) => {
  const cls = [...el.classList].find(c => !c.startsWith('ui-'))
  return cls ? `.${CSS.escape(cls)}` : ''
}

function remember(target: EventTarget | null) {
  const el = (target as Element | null)?.closest?.('button, a, [role="button"]') as HTMLElement | null
  if (!el || el.closest('.npo')) return
  const cover = el.querySelector<HTMLElement>('.ui-cover')
  last = { el, selector: selectorOf(el), rect: cover ? cover.getBoundingClientRect() : null, at: performance.now() }
}

if (typeof document !== 'undefined') {
  document.addEventListener('click', e => remember(e.target), true)
  // keyboard activation (Enter/Space) also fires click; this covers focus without a click
  document.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') remember(document.activeElement) }, true)
}

/** The control that opened Now Playing within the last second, if any (deep links and Back have none). */
export function takeOpener(): Opener | null {
  const o = last
  last = null
  return o && performance.now() - o.at < 1000 ? o : null
}

/** The opener itself if still in the page, else its re-mounted twin (same class), else null. */
export function findOpener(o: Opener | null): HTMLElement | null {
  if (!o) return null
  if (o.el.isConnected) return o.el
  return o.selector ? document.querySelector<HTMLElement>(o.selector) : null
}
