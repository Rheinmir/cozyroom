// What the machines wrote down, in the words of the house. Keys live under `trace.` in i18n/*.json.

/** One thing that happened in one place (trace/mark.go). */
export type Mark = { t: number; id?: string; at: string; do: string; on?: string; ms?: number; code?: number; bad?: boolean; why?: string; dev?: string; kind?: string; bot?: boolean }
/** One kind of failure, however often it happened (trace/keep.go, Issue). */
export type Trouble = { id: string; at: string; do: string; code?: number; why?: string; state: 'open' | 'fixed' | 'skip'; first: number; last: number; n: number; again: boolean; runs: string[]; days: Record<string, number> }
/** A sentence: its key, and the key of the thing it is about. */
export type Say = { key: string; thing?: string; name?: string }

export const PLACE_KEYS = ['me', 'door', 'music', 'store', 'out', 'job']

const ROADS: [RegExp, string][] = [
  [/^\/(api\/ebooks|api\/books|read\/books)/, 'books'],
  [/^\/(stream-video|hls|api\/videos?|api\/films|api\/video-posters|video)\b/, 'films'],
  [/^\/(stream|music\/tracks|api\/tracks|api\/playback)\b/, 'song'],
  [/^\/(api|music)\/playlists/, 'playlists'],
  [/^\/(api|music)\/(stats|plays)|^\/api\/ai\/stats/, 'stats'],
  [/lyrics|translate|detect-language/, 'lyrics'],
  [/^\/api\/lastfm/, 'lastfm'],
  [/^\/api\/ambient/, 'noise'],
  [/^\/(api|explore)\/trending/, 'github'],
  [/^\/(feeds|bao|explore)\b/, 'paper'],
  [/^\/(api\/)?ai\b|^\/api\/(chat|assistant)/, 'ai'],
  [/^\/(api|read)\/comics|^\/api\/scrap/, 'comics'],
  [/^\/(api|notes)\/forms|^\/f\//, 'forms'],
  [/^\/(api\/)?notes/, 'notes'],
  [/^\/api\/(covers|track-covers|artist-images|cover)|^\/looks/, 'pictures'],
  [/^\/(api|music)\/(search|discover|recommend|smart)/, 'search'],
  [/^\/api\/youtube/, 'youtube'],
  [/^\/(mcp|system|api\/(tools|debug|trace|owner))/, 'system'],
  [/^\/(music|api\/(artists|albums|library|scan|enrich|genres))/, 'library'],
]
export const THINGS = [...new Set(ROADS.map(r => r[1])), 'home']
/** What a road of the app is about: "/api/ebooks/{id}" → books. '' = nothing we have a name for. */
export const thingOf = (road: string) => ROADS.find(([re]) => re.test(road))?.[1] ?? (road === '/' ? 'home' : '')
const roadIn = (s: string) => /(^| )(\/\S*)/.exec(s)?.[2] ?? ''

/** What broke, as a title. */
export function titleOf(x: Pick<Trouble, 'at' | 'do' | 'why' | 'code'>): Say {
  const { do: d, why = '' } = x, rest = d.slice(d.indexOf(' ') + 1), thing = thingOf(roadIn(d))
  if (d.startsWith('job ')) return { key: why === 'late' ? 'late' : 'job', name: rest }
  if (d.startsWith('part ')) return { key: why.startsWith('restarted') ? 'restarted' : 'down', name: rest }
  if (d.startsWith('page ') && !rest.startsWith('/')) return { key: 'shut', name: rest }
  if (d === 'the front door') return { key: 'front' }
  if (d === 'panic') return { key: 'panic' }
  if (d === 'database') return { key: 'base' }
  if (d === 'forms') return { key: 'shut', thing: 'forms' }
  if (d.startsWith('crash ')) return { key: 'crash', thing }
  if (d.startsWith('image ')) return { key: 'image' }
  if (d.startsWith('nothing ')) return { key: 'nothing', thing }
  if (thing === 'lastfm') return { key: /not signed/.test(why) || x.code === 401 ? 'lastfm' : 'shut', thing }
  if (/asked over/.test(why)) return { key: 'missing', thing }
  if (d === 'play' || thing === 'song') return { key: why === 'slow' ? 'song_slow' : 'song' }
  if (why === 'slow') return { key: 'slow', thing }
  return { key: /^(POST|PUT|PATCH|DELETE) /.test(d) && !/translate|detect|search/.test(d) ? 'unsaved' : 'shut', thing }
}

const REASONS: [RegExp, string][] = [
  [/late$/, 'late'], [/did not end/, 'stuck'], [/restarted/, 'restarted'], [/not ready/, 'down'], [/^slow$/, 'slow'], [/silent/, 'silent'],
  [/too many|quota|rate limit/, 'many'], [/asked over/, 'gone'], [/not signed/, 'signin'],
  [/no such file|does not exist|not found/, 'file'], [/no such host|lookup /, 'name'], [/refused/, 'refused'],
  [/timeout|timed out|deadline/, 'timeout'], [/\beof\b|reset|broken pipe|closed/, 'cut'], [/no space|enospc/, 'disk'],
]
export const WHYS = [...REASONS.map(r => r[1]), 'nobody']
/** Why it broke. '' = the machine gave no reason we know; its own words are shown then. */
export function reasonOf(x: { why?: string; code?: number }): string {
  const w = (x.why ?? '').toLowerCase()
  const hit = REASONS.find(([re]) => re.test(w))
  if (hit) return hit[1]
  return x.code === 429 ? 'many' : x.code === 502 || x.code === 503 ? 'nobody' : x.code === 504 ? 'timeout' : ''
}

/** What a step of a tap was, as a line. */
export function stepOf(m: Mark): Say {
  const thing = thingOf(roadIn(m.do) || roadIn(m.on ?? ''))
  if (m.at === 'me') return { key: m.do, thing: thingOf(roadIn(m.on ?? '')) }
  if (m.do === 'the front door') return { key: 'front' }
  if (m.at === 'store') return { key: 'store' }
  if (m.at === 'out') return { key: 'out', name: m.do.replace(/^(GET|POST|PUT|page) /, '').replace(/^https?:\/\//, '') }
  if (m.at === 'job') return { key: 'job', name: m.do.replace(/^job /, '') }
  if (m.at === 'music' && m.on) return { key: 'inside', name: m.do }
  return { key: m.at, thing }
}

/** What is asked of whom: a command of the app, or what the music server asks of the store and of others. */
export function orderOf(d: string, at = ''): Say {
  const [verb, ...rest] = d.split(' '), name = rest.join(' ')
  if (at === 'store') {
    if (verb === 'select' && name) return { key: 'read', name }
    if (/^(insert|update|delete|create|alter|with)$/.test(verb) && name) return { key: 'write', name }
    return { key: verb === 'connect' ? 'connect' : verb === 'begin' ? 'begin' : verb === 'commit' || verb === 'rollback' ? 'end' : 'store' }
  }
  if (at === 'out') return { key: 'out', name: d.replace(/^(GET|POST|PUT|page) /, '').replace(/^https?:\/\//, '') }
  if (at === 'music') return { key: 'inside', name: d }
  if (verb === 'job') return { key: 'job', name }
  return { key: verb === 'GET' || verb === 'HEAD' ? 'get' : 'send', thing: thingOf(roadIn(d)) }
}
