import { useSyncExternalStore } from 'react'
import type { Place } from '../../shell/rooms'

/** Where a corner stands in the picture and where its sign hangs, as shares of the (square) picture. A phone shows .08 to .92 of its width: a box stays inside that. The pictures share one layout. */
export const SPOTS: Record<Place['key'], { box: [x: number, y: number, w: number, h: number]; sign: [x: number, y: number] }> = {
  nook:    { box: [.165, .13, .37, .41], sign: [.325, .305] },
  window:  { box: [.54, .11, .33, .42], sign: [.70, .185] },
  desk:    { box: [.085, .47, .35, .29],  sign: [.275, .70] },
  cabinet: { box: [.69, .35, .225, .34],  sign: [.80, .655] },
}

// drawn by scripts/room-art/rooms.sh; only the one that is worn is fetched
const read = () => `/looks/room/${document.documentElement.dataset.theme ?? 'tron'}.webp`
const watch = (fn: () => void) => { const o = new MutationObserver(fn); o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); return () => o.disconnect() }
/** The room in the look that is worn: its walls, floor, lamps, hour and what is outside the window (FE-A30). */
export const useRoomPicture = () => useSyncExternalStore(watch, read)
