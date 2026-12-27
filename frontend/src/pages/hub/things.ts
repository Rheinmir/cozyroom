import type { Theme } from '../../theme'
import { SHAPES, SHAPE_OF, THINGS } from './things.gen'

type Things = typeof THINGS
const made = new Map<string, Things>()
/** The things as they stand in the room of this look (FE-A33): leaves grow by chance, so a plant has another outline in another room. */
export function thingsIn(look: Theme): Things {
  const of = SHAPE_OF[look] ?? ''
  if (!made.has(of)) made.set(of, { ...THINGS, ...Object.fromEntries(Object.keys(SHAPES).flatMap((k, i) => { const n = parseInt(of[i] ?? '0', 36); return n ? [[k, SHAPES[k][n - 1]]] : [] })) })
  return made.get(of)!
}
/** Which things there are is the same everywhere. */
export const isThing = (key: string) => key in THINGS
