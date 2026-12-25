import { PLACES, roomFor, type Door } from './rooms'

// The doors opened last, newest first: Trang chủ offers them below the picture, so a favourite stays one tap away.
// Kept on this device only.
const KEY = 'cozyroom-recent', SHOWN = 3
const DOORS = PLACES.flatMap(p => p.doors)
const under = (path: string, base: string) => path === base || path.startsWith(base + '/')

/** The door a URL lies behind: the longest address that fits, or the door of its room. */
export function doorFor(pathname: string): Door | undefined {
  const own = DOORS.filter(d => under(pathname, d.to)).sort((a, b) => b.to.length - a.to.length)[0]
  const room = own ? undefined : roomFor(pathname)?.key
  return own ?? DOORS.find(d => d.key === (room === 'paper' ? 'news' : room))
}
const read = (): string[] => { try { const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(v) ? v.map(String) : [] } catch { return [] } }
export function noteVisit(pathname: string) {
  const d = doorFor(pathname)
  if (d) try { localStorage.setItem(KEY, JSON.stringify([d.key, ...read().filter(k => k !== d.key)].slice(0, SHOWN))) } catch { /* private mode: the row keeps its first choice */ }
}
/** Always three: what is missing is filled with the first door of the first corners. */
export const recentDoors = (): Door[] => [...new Set([...read(), ...PLACES.map(p => p.doors[0].key)])].flatMap(k => DOORS.find(d => d.key === k) ?? []).slice(0, SHOWN)
