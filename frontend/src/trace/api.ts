// Talks to the trace service (trace/, /api/trace). Everything but the still dot needs the owner password typed in this tab.
import { API } from '../endpoints'
import type { Heard, Whole } from './heard'
import type { Mark, Trouble } from './words'

export type Place = { at: string; now: 'ok' | 'was' | 'bad'; n: number; bad: number; last?: number }
export type Hour = { t: number; n: number; bad: number; bot: number }
export type Job = { job: string; t: number; end?: number; ok: boolean; why?: string; good: number; by?: string; late: boolean }
export type Part = { app: string; name: string; ready: boolean; since: number; restarts: number; why?: string }
export type Tap = { id: string; t: number; do: string; on?: string; ms: number; bad: boolean; kind?: string }
export type Now = {
  now: number; day: string; have: string[]; sight: 'ok' | 'starting' | 'lost'; since: number; full: boolean
  places: Place[]; hours: Hour[]; issues: Trouble[]; shut: Trouble[]; jobs: Job[] | null; parts: Part[]
  wait: number; songs: number; key: string; newest: Tap[]
}

export class TraceError extends Error {
  status: number
  constructor(status: number) { super(String(status)); this.status = status }
}

async function ask(path: string, headers: Record<string, string>, init: RequestInit = {}) {
  let r: Response
  try { r = await fetch(`${API}/trace${path}`, { ...init, headers }) } catch { throw new TraceError(0) }
  // a page instead of an answer: the service is not there and something else spoke up
  if (!r.ok || r.status !== 204 && !r.headers.get('content-type')?.includes('json')) throw new TraceError(r.status === 200 ? 0 : r.status)
  return r
}

const KEY = 'cozyroom_trace_key'   // opens one number and nothing else, so it may stay here (the password may not)

export async function loadNow(pw: string, day: string): Promise<Now> {
  const v = await ask(`/now${day && `?day=${day}`}`, { 'X-Owner-Password': pw }).then(r => r.json()) as Now
  try { localStorage.setItem(KEY, v.key) } catch { /* private mode */ }
  return v
}
export const loadRun = (pw: string, id: string, day: string) => ask(`/run/${id}${day && `?day=${day}`}`, { 'X-Owner-Password': pw }).then(r => r.json()) as Promise<Mark[]>
/** One block of the diagrams, looked at now. `why` is one word: down, few, late, failed, unread; `what` the part or job it is about. */
export type Health = { ok: boolean; why?: string; what?: string; now: number; want?: number; ready: number; since?: number; restarts: number; mem?: number; bad: number; lines: { t?: number; text: string }[] }
export const examine = (pw: string, block: string) => ask(`/health/${block}`, { 'X-Owner-Password': pw }).then(r => r.json()) as Promise<Health>
export const settle = (pw: string, id: string, state: 'fixed' | 'skip' | 'open') => ask(`/issues/${id}`, { 'X-Owner-Password': pw }, { method: 'POST', body: JSON.stringify({ state }) }).then(() => {})

/** How many troubles came since the owner last looked. 0 on a device that never opened the tab, and when nobody answers: the room never waits for this. */
export async function newTroubles(): Promise<number> {
  let key: string | null = null
  try { key = localStorage.getItem(KEY) } catch { /* private mode */ }
  if (!key) return 0
  return ask('/dot', { 'X-Trace-Key': key }).then(r => r.json()).then((x: { new?: number }) => x.new ?? 0, () => 0)
}
export const dotQuery = { queryKey: ['trace', 'dot'], queryFn: newTroubles, staleTime: 60_000, refetchInterval: 5 * 60_000 }

export const loadHeard = (pw: string) => ask('/listen', { 'X-Owner-Password': pw }).then(r => r.json()) as Promise<Heard[]>
export const loadHeardOne = (pw: string, id: string) => ask(`/listen/${id}`, { 'X-Owner-Password': pw }).then(r => r.json()) as Promise<Whole>
