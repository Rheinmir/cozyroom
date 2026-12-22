import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useVirtualizer } from '@tanstack/react-virtual'

/**
 * Windowing for the long music lists (FE-P13): only the rows on screen plus `overscan` are in the DOM.
 * The scroll container is the shell's `<main class="app-main">` (the page itself does not scroll), so the
 * list measures where it starts inside it (`scrollMargin`) and keeps that up to date when the header above
 * it changes height. Sizes are fixed per index (`size`), so positions are exact without measuring rows and
 * scroll restoration lands on the same row. Render each item at `translateY(item.start - margin)`.
 * `listRef` is a callback ref for the list box (pages may show a skeleton before the list exists).
 */
export function useWindowed({ count, size, overscan = 6, key }: {
  count: number
  size: (index: number) => number
  overscan?: number
  /** Changes when `size` changes for the same indexes (sort, columns): re-measures everything. */
  key?: string | number
}) {
  const [list, listRef] = useState<HTMLDivElement | null>(null)
  const [margin, setMargin] = useState(0)

  useLayoutEffect(() => {
    const main = mainEl()
    if (!list || !main) return
    const measure = () => setMargin(Math.round(list.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop))
    measure()
    // anything above the list changing height (a header line loading, a filter chip) moves the list
    const ro = new ResizeObserver(measure)
    if (list.parentElement) ro.observe(list.parentElement)
    ro.observe(main)
    return () => ro.disconnect()
  }, [list])

  const v = useVirtualizer({
    count,
    // found from the first layout pass (not after a re-render): the list then never writes an old
    // offset over the one the shell's scroll restoration has just put back
    getScrollElement: mainEl,
    estimateSize: size,
    overscan,
    scrollMargin: margin,
    initialOffset: () => mainEl()?.scrollTop ?? 0,
  })

  const first = useRef(true)
  useEffect(() => { if (first.current) { first.current = false; return } v.measure() }, [key, v])

  return { listRef, v, margin }
}

const mainEl = () => document.querySelector<HTMLElement>('.app-main')

/** Content-box width of an element (callback ref), kept up to date: grids pick their columns from it. */
export function useWidth<T extends HTMLElement>() {
  const [el, ref] = useState<T | null>(null)
  const [w, setW] = useState(0)
  useLayoutEffect(() => {
    if (!el) return
    const cs = getComputedStyle(el)
    setW(Math.round(el.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight)))
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [el])
  return [ref, w] as const
}

/** Where each A–Z section starts in a windowed list, and the one under the top edge (the sticky header). */
export function sectionHeads(rows: ({ sec: string } | object)[], headH: number, rowH: (i: number) => number) {
  const out: { sec: string; i: number; start: number }[] = []
  let y = 0
  rows.forEach((r, i) => { if ('sec' in r) out.push({ sec: r.sec, i, start: y }); y += 'sec' in r ? headH : rowH(i) })
  return out
}
export function stuckHead<T extends { start: number }>(heads: T[], offset: number) {
  let stuck = heads[0]
  for (const h of heads) { if (h.start <= offset + 1) stuck = h; else break }
  return stuck
}
