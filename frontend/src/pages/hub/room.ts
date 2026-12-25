import { useSyncExternalStore } from 'react'
import type { Place } from '../../shell/rooms'
import day from './room-day.webp'
import night from './room-night.webp'
import dune from './room-dune.webp'
import gouache from './room-gouache.webp'

/** Where a corner stands in the picture and where its sign hangs, as shares of the (square) picture. A phone shows .08 to .92 of its width: a box stays inside that. The pictures share one layout. */
export const SPOTS: Record<Place['key'], { box: [x: number, y: number, w: number, h: number]; sign: [x: number, y: number] }> = {
  nook:    { box: [.165, .13, .37, .41], sign: [.325, .305] },
  window:  { box: [.54, .11, .33, .42], sign: [.70, .185] },
  desk:    { box: [.085, .47, .35, .29],  sign: [.275, .70] },
  cabinet: { box: [.69, .35, .225, .34],  sign: [.80, .655] },
}

const OWN: Record<string, string> = { dune, gouache }
// a look says itself whether it is dark (color-scheme); the css of a gallery look is there before data-theme changes (theme.ts)
const read = () => OWN[document.documentElement.dataset.theme ?? ''] ?? (getComputedStyle(document.documentElement).colorScheme.includes('dark') ? night : day)
const watch = (fn: () => void) => { const o = new MutationObserver(fn); o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); return () => o.disconnect() }
/** The room by day, at night with its lamps on, or in the colours of the look itself. */
export const useRoomPicture = () => useSyncExternalStore(watch, read)
