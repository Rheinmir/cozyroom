// The way of one tap, worked out from its marks: which commands it set off, who called whom, what each waited for, and where it ended.
// Pure: TapWay.tsx draws it. `node src/trace/way.check.ts`.
import type { Mark } from './words'

export type Lane = 'me' | 'door' | 'music' | 'forms' | 'job' | 'store' | 'out'
export const LANES: Lane[] = ['me', 'door', 'music', 'forms', 'job', 'store', 'out']
/** One command that left the device (or one job), and all it waited for on its way. Times in ms; `t` counts from the tap. */
export type Ask = { key: string; do: string; t: number; ms: number; code?: number; bad: boolean; door?: Mark; music?: Mark; steps: Mark[]; lost?: Mark; flows?: number }
export type Way = { begun: number; who?: string; first?: Mark; shown?: number; asks: Ask[]; later: Ask[]; last: number }
export type Msg = { from: Lane; to: Lane; say: 'ask' | 'pass' | 'step' | 'back' | 'home' | 'none'; t: number; ms?: number; many: number; code?: number; bad?: boolean; why?: string; mark: Mark }
export type Block = { at: Lane; names: string[]; ms: number; many: number; bad: boolean }

const end = (m: Mark) => m.t + (m.ms ?? 0)
const step = (m: Mark) => m.at === 'store' || m.at === 'out' || m.at === 'music' && !!m.on
// a page and a crash are told when they are there; all other marks say when they began
const begun = (m: Mark) => m.at === 'me' && m.do === 'page' ? m.t - (m.ms ?? 0) : m.t

export function wayOf(marks: Mark[]): Way {
  const all = [...marks].sort((a, b) => a.t - b.t), first = all.find(m => m.at === 'me' && (m.do === 'page' || m.do === 'play')) ?? all.find(m => m.at === 'me')
  const from = Math.min(...all.map(begun)), music = all.filter(m => m.at === 'music' && !m.on), steps = all.filter(step), took = new Set<Mark>()
  const asks: Ask[] = []
  const add = (a: Omit<Ask, 'key' | 't' | 'ms' | 'steps' | 'bad'>, m: Mark) => asks.push({ ...a, key: `${asks.length} ${a.do}`, t: m.t - from, ms: m.ms ?? 0, bad: !!m.bad || !!a.music?.bad, steps: [] })
  for (const d of all.filter(m => m.at === 'door')) {
    // the same command twice in one tap: the one that came in nearest to it
    const m = music.filter(x => !took.has(x) && x.do === d.do && x.t - d.t > -200 && x.t <= end(d) + 200).sort((a, b) => Math.abs(a.t - d.t) - Math.abs(b.t - d.t))[0]
    if (m) took.add(m)
    // an answer that begins at once and goes on for minutes is a song or a film being sent
    const flows = m && (m.ms ?? 0) > (d.ms ?? 0) + 1000 ? m.ms : undefined
    add({ do: d.do, code: d.code, door: d, music: m, flows }, d)
  }
  for (const m of music) if (!took.has(m)) add({ do: m.do, code: m.code, music: m }, m)
  for (const m of all) if (m.at === 'job') add({ do: m.do, music: m }, m); else if (m.at === 'me' && m.do === 'nothing') add({ do: m.on ?? '', lost: m }, m)
  for (const s of steps) {
    const mine = asks.filter(a => a.do === s.on), own = mine.filter(a => a.music && a.music.t <= s.t + 5).sort((a, b) => b.music!.t - a.music!.t)[0] ?? mine[0]
    if (own) { own.steps.push(s); own.bad ||= !!s.bad } else add({ do: s.on || s.do, music: s }, s)
  }
  asks.sort((a, b) => a.t - b.t)
  const shown = first && (first.do === 'page' || first.do === 'play') && !(first.bad && first.why !== 'slow') ? begun(first) - from + (first.ms ?? 0) : undefined
  // a song keeps its id while it is played: what is asked for long after it sounded was not waited for
  const edge = first?.do === 'play' ? shown ?? begun(first) - from + (first.ms ?? 0) : (shown ?? 0) + 15_000
  const near = asks.filter(a => a.t <= edge), later = asks.filter(a => a.t > edge)
  return { begun: from, who: all.find(m => m.kind)?.kind, first, shown, asks: near, later, last: Math.max(shown ?? 0, ...near.map(a => a.t + a.ms)) }
}

/** The command to open first: the one that broke in the way of the trouble `road`, else the one waited for longest. */
export function pick(w: Way, road = ''): Ask | undefined {
  const all = [...w.asks, ...w.later], long = (l: Ask[]) => [...l].sort((a, b) => b.ms - a.ms)[0]
  const mine = road ? all.filter(a => a.do === road || a.do.endsWith(` ${road}`)) : []
  const song = w.first?.do === 'play' ? w.asks.filter(a => /^GET \/(stream|hls)/.test(a.do)) : []
  return long(mine.filter(a => a.bad)) ?? mine[0] ?? long(all.filter(a => a.bad)) ?? long(song) ?? long(w.asks) ?? all[0]
}

const behind = (a: Ask): Lane | undefined => a.music ? a.music.at === 'job' ? 'job' : 'music' : /^\w+ \/api\/forms\b/.test(a.do) && a.door ? 'forms' : undefined

/** Who said what to whom, in order; the same quiet step again and again is one line. Times count from the command. */
export function talk(a: Ask): Msg[] {
  const from = a.door?.t ?? a.music?.t ?? a.lost?.t ?? 0, out: Msg[] = [], mid = behind(a), bad = [...a.steps, a.music, a.door].find(m => m?.bad)
  if (a.lost) return [{ from: 'me', to: 'door', say: 'ask', t: 0, many: 1, mark: a.lost }, { from: 'door', to: 'me', say: 'none', t: a.lost.ms ?? 0, many: 1, bad: true, why: a.lost.why, mark: a.lost }]
  if (a.door) out.push({ from: 'me', to: 'door', say: 'ask', t: 0, many: 1, mark: a.door })
  if (a.door && mid) out.push({ from: 'door', to: mid, say: 'pass', t: a.music ? Math.max(0, a.music.t - from) : 0, many: 1, mark: a.music ?? a.door })
  const lane = mid ?? 'music'
  for (const s of [...a.steps].sort((x, y) => x.t - y.t)) {
    const last = out[out.length - 1], to: Lane = s.at === 'out' ? 'out' : s.at === 'store' ? 'store' : lane
    if (last?.say === 'step' && !last.bad && !s.bad && last.mark.do === s.do && last.to === to) { last.ms = Math.max(last.t + (last.ms ?? 0), end(s) - from) - last.t; last.many++ }
    else out.push({ from: lane, to, say: 'step', t: Math.max(0, s.t - from), ms: s.ms ?? 0, many: 1, bad: s === bad, why: s.why, mark: s })
  }
  const over = a.door ? a.door.ms ?? 0 : a.music?.ms ?? 0
  if (a.door && mid) out.push({ from: mid, to: 'door', say: 'back', t: a.flows || !a.music ? over : Math.min(over, end(a.music) - from), many: 1, code: a.music?.code ?? a.code, bad: !!a.music && a.music === bad, why: a.music?.why, mark: a.music ?? a.door })
  if (a.door) out.push({ from: 'door', to: 'me', say: 'home', t: over, many: 1, code: a.code, bad: a.door === bad, why: a.door.why, mark: a.door })
  else if (a.music?.bad && bad === a.music) out.push({ from: lane, to: lane, say: 'back', t: over, many: 1, code: a.code, bad: true, why: a.music.why, mark: a.music })
  return out
}

/** How long one waits when several run beside each other: time that is covered twice counts once. */
function covered(l: Mark[], from: number, to: number): number {
  let sum = 0, at = from
  for (const m of [...l].sort((a, b) => a.t - b.t)) { const b = Math.max(at, m.t), e = Math.min(to, end(m)); if (e > b) { sum += e - b; at = e } }
  return sum
}

/** The places the command went through, and how long it was in each one alone: what a place waited for the next is not its own. */
export function blocks(a: Ask): Block[] {
  const used = new Set(talk(a).flatMap(m => [m.from, m.to])), over = a.door ? a.door.ms ?? 0 : a.music?.ms ?? a.lost?.ms ?? 0
  const from = a.door?.t ?? a.music?.t ?? 0, inner = a.music ? Math.min(a.music.ms ?? 0, over) : 0, deep = (at: string) => a.steps.filter(s => s.at === at)
  const start = a.music?.t ?? from, waits = covered(a.steps.filter(s => s.at !== 'music'), start, start + inner)
  return LANES.filter(at => used.has(at)).map(at => {
    const own = deep(at), bad = at === 'me' ? false : at === 'door' ? !!a.lost || !!a.door?.bad && !a.music?.bad && !a.steps.some(s => s.bad) : at === 'store' || at === 'out' ? own.some(s => s.bad) : !!a.music?.bad && !a.steps.some(s => s.bad)
    const ms = at === 'me' ? 0 : at === 'door' ? Math.max(0, over - (a.music ? inner : used.has('forms') ? over : 0)) : at === 'store' || at === 'out' ? covered(own, start, start + inner) : at === 'forms' ? over : Math.max(0, inner - waits)
    return { at, ms, bad, many: own.length, names: [...new Set(at === 'out' ? own.map(s => s.do) : [])] }
  })
}
