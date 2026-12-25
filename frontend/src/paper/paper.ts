// Cozyroom Nhật Báo: one file per issue in public/bao (scripts/bao-issue.py writes them), so an old issue stays
// readable for good and the paper opens even when the backend is down. Agents read the same issue at /bao.md.
export type Photo = { src: string; w: number; h: number; alt: string; live?: LiveOp[] }
/** One movement in a photo, in pixels of the original picture (alive.ts explains the numbers). */
export type LiveOp = [kind: string, ...rest: (number | string)[]]
export type NewsItem = { id: string; topic: string; title: string; sum: string; src: string; url: string; photo?: Photo }
export type Evidence = { kind: 'number' | 'quote' | 'news'; text: string; value?: string; quote?: string; handle?: string; src: string; url: string; date: string; ok?: boolean }
export type Visual =
  | { type: 'image'; cap: string; src: string; photo: Photo }
  | { type: 'bars'; cap: string; src: string; unit: string; max: number; pre?: number; points: [string, number][] }
  | { type: 'line'; cap: string; src: string; points: [string, number][] }
export type Report = { id: string; topic: string; text: string; todo: string; visual?: Visual; ev: Evidence[] }
export type Job = { id: string; ref: string; title: string; short: string; sheet: string }
/** What the day is about, and the look and background sound the paper chose for it (scripts/day-look.py). */
export type DayLook = { key: string; why: string; topic?: string; sound?: string }
export type Issue = { date: string; news: NewsItem[]; reports: Report[]; jobs: Job[]; look?: DayLook }
/** reports, jobs: how many the issue has. The issues of the morning have news only. */
export type IssueRef = { date: string; lead: { title: string; photo?: Photo }; reports: number; jobs: number; look?: DayLook }

const load = async <T,>(file: string): Promise<T> => {
  const r = await fetch(`/bao/${file}`)
  if (!r.ok || !r.headers.get('content-type')?.includes('json')) throw new Error(`/bao/${file}: ${r.status}`)
  return r.json()
}
const STALE = 5 * 60_000
export const issuesQuery = { queryKey: ['paper'], queryFn: () => load<IssueRef[]>('index.json'), staleTime: STALE }
export const issueQuery = (date?: string) => ({ queryKey: ['paper', date], queryFn: () => load<Issue>(`${date}.json`), enabled: !!date, staleTime: STALE })
export const photoUrl = (p: Photo) => `/bao/img/${p.src}`

/** "2026-12-23" as a local day, not midnight UTC. */
export const dayOf = (iso: string) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d) }
