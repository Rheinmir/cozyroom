import type { IconName } from '../ui'

/* The house in one list. All four pictures of /system/diagrams, and the film, are drawn from here, so none can say something the others do not.
 * Words live in i18n under `dia`: p_<part> its name, q_<part> its short name, d_<part> what it does, l_<from>_<to> what a line carries, s_<scene>_<n> a step.
 * This file is public: no address, no host name, no password (rules.ts looks). After a change here run diagrams.check.ts and make the film again (scripts/diagrams-film). */
export type Spot = 'you' | 'main' | 'side' | 'net'
export type Part = {
  id: string; icon: IconName
  /** Its place in the block diagram: how far along the way in, and on which side of it (1 = on the way itself). */
  at: [along: number, side: 0 | 1 | 2]
  home: Spot
  /** May move there by itself when its own machine is off. */
  also?: Spot
  /** What runs for it, by the names in k8s/*.yaml, and how many of each. Nothing runs for a person, a disk or the world outside. */
  runs?: Record<string, number>
  /** Starts by itself, nobody has to press anything. */
  auto?: true
}
export const PARTS: Part[] = [
  { id: 'user',   icon: 'artist',  at: [0, 1], home: 'you' },
  { id: 'tunnel', icon: 'link',    at: [1, 1], home: 'main', also: 'side', runs: { cloudflared: 2 } },
  { id: 'web',    icon: 'home',    at: [2, 1], home: 'main', runs: { frontend: 3 } },
  { id: 'music',  icon: 'music',   at: [3, 1], home: 'main', runs: { backend: 1 } },
  { id: 'gate',   icon: 'lock',    at: [4, 1], home: 'main', also: 'side', runs: { 'db-adapter': 2 } },
  { id: 'store',  icon: 'library', at: [5, 1], home: 'main', runs: { postgres: 1 } },
  { id: 'news',   icon: 'book',    at: [2, 0], home: 'main', auto: true },
  { id: 'out',    icon: 'language', at: [3, 0], home: 'net' },
  { id: 'fetch',  icon: 'download', at: [4, 0], home: 'side', runs: { 'cloak-proxy': 1 } },
  { id: 'watch',  icon: 'eye',     at: [5, 0], home: 'main', runs: { 'postgres-failover': 1, 'stream-health-monitor': 1, 'kube-state-metrics': 1 }, auto: true },
  { id: 'agents', icon: 'send',    at: [1, 2], home: 'main', runs: { agents: 1 } },
  { id: 'ags',    icon: 'queue',   at: [0, 2], home: 'side' },   // an app of its own on the other machine, not one of ours in k8s/
  { id: 'forms',  icon: 't-one',   at: [2, 2], home: 'main', runs: { forms: 1 } },
  { id: 'trace',  icon: 'log',     at: [3, 2], home: 'main', runs: { trace: 1 } },
  { id: 'disk',   icon: 'disc',    at: [4, 2], home: 'main' },
  { id: 'spare',  icon: 'copy',    at: [6, 1], home: 'side', runs: { 'postgres-standby': 1 } },
]
/** The way a press goes, from you to the store: the middle row. Drawn strong; the rest is thin and says its words when asked. */
export const onWay = (a: string, b: string) => part(a).at[1] === 1 && part(b).at[1] === 1
/** Who starts talking to whom. The answer comes back on the same line. */
export const LINKS: [from: string, to: string][] = [
  ['user', 'tunnel'], ['tunnel', 'web'], ['web', 'music'], ['music', 'gate'], ['gate', 'store'], ['store', 'spare'],
  ['web', 'agents'], ['agents', 'ags'], ['web', 'forms'], ['web', 'trace'], ['web', 'out'], ['music', 'disk'], ['music', 'fetch'], ['music', 'out'], ['fetch', 'out'],
  ['news', 'out'], ['news', 'web'], ['trace', 'music'], ['trace', 'forms'], ['watch', 'store'], ['watch', 'spare'], ['watch', 'user'],
]
export type Scene = { id: string; steps: [from: string, to: string][] }
export const SCENES: Scene[] = [
  { id: 'play', steps: [['user', 'tunnel'], ['tunnel', 'web'], ['web', 'music'], ['music', 'gate'], ['gate', 'store'], ['store', 'gate'], ['gate', 'music'], ['music', 'disk'], ['disk', 'music'], ['music', 'web'], ['web', 'tunnel'], ['tunnel', 'user']] },
  { id: 'form', steps: [['user', 'tunnel'], ['tunnel', 'web'], ['web', 'forms'], ['forms', 'web'], ['web', 'tunnel'], ['tunnel', 'user']] },
  { id: 'paper', steps: [['news', 'out'], ['out', 'news'], ['news', 'web'], ['user', 'tunnel'], ['tunnel', 'web'], ['web', 'tunnel'], ['tunnel', 'user']] },
]
/** What the film tells, in this order: a picture, and the parts it points at. */
export const FILM: { shows: 'block' | 'sequence' | 'deploy'; parts: string[] }[] = [
  { shows: 'block', parts: ['user', 'tunnel', 'web', 'music', 'gate', 'store', 'disk', 'news', 'watch'] }, { shows: 'sequence', parts: ['user', 'tunnel', 'web', 'music', 'gate', 'store', 'disk'] }, { shows: 'deploy', parts: ['web', 'spare', 'fetch', 'tunnel', 'gate'] },
]
export const MODEL = { parts: PARTS, links: LINKS, scenes: SCENES, film: FILM }
export type Model = typeof MODEL

export const part = (id: string) => PARTS.find(p => p.id === id)!
export const onLine = (links: [string, string][], a: string, b: string) => links.some(([x, y]) => x === a && y === b || x === b && y === a)
/** An answer goes back along a line that somebody else opened. */
export const isBack = (links: [string, string][], a: string, b: string) => !links.some(([x, y]) => x === a && y === b)
/** The parts of a scene, in the order they stand on the way in. */
export const lanesOf = (s: Scene, parts = PARTS) => { const used = new Set(s.steps.flat()); return parts.filter(p => used.has(p.id)).sort((a, b) => a.at[0] - b.at[0] || b.at[1] - a.at[1]) }
/** The lines that leave a machine, by the two machines. Worked out from the block diagram, never written down a second time. */
export function wires(parts = PARTS, links = LINKS) {
  const home = new Map(parts.map(p => [p.id, p.home])), out = new Map<string, [string, string][]>()
  for (const [a, b] of links) { const x = home.get(a)!, y = home.get(b)!; if (x !== y) { const k = [x, y].sort().join('-'); out.set(k, [...out.get(k) ?? [], [a, b]]) } }
  return out
}
export const copies = (p: Part) => p.runs ? Math.max(...Object.values(p.runs)) : 0
/** A short print of what the pictures say; the film carries the one it was made from. */
export function printOf(m: Model) { let h = 5381; for (const c of JSON.stringify([m.parts.map(p => [p.id, p.at, p.home, p.runs]), m.links, m.scenes[0], m.film])) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return h.toString(36) }
