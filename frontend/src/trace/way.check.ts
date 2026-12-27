// node src/trace/way.check.ts
import type { Mark } from './words.ts'
import { blocks, pick, talk, wayOf } from './way.ts'

let n = 0
const eq = (a: unknown, b: unknown, what: string) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) { console.error('FAIL', what, '\n got ', JSON.stringify(a), '\n want', JSON.stringify(b)); (globalThis as unknown as { process: { exit(code: number): never } }).process.exit(1) } }
const L = 'GET /api/playlists', B = 'GET /api/ebooks'

// a page: told when its frame is there (at 1000, 300 ms after the tap), its commands come after
const page: Mark[] = [
  { t: 1000, at: 'me', do: 'page', on: '/', ms: 300, kind: 'iPhone' },
  { t: 1002, at: 'door', do: L, ms: 63, code: 200 }, { t: 1004, at: 'music', do: L, ms: 61, code: 200 },
  { t: 1005, at: 'store', do: 'select playlists', on: L, ms: 1 }, { t: 1007, at: 'store', do: 'select playlist_tracks', on: L, ms: 10 }, { t: 1018, at: 'store', do: 'select playlist_tracks', on: L, ms: 12 },
  { t: 1003, at: 'door', do: 'GET /api/forms/links', ms: 2, code: 200 },
]
const w = wayOf(page), a = pick(w)!
eq([w.begun, w.shown, w.last, w.who, w.asks.map(x => x.do)], [700, 300, 365, 'iPhone', [L, 'GET /api/forms/links']], 'a tap begins when the finger does and ends with the last answer')
eq([a.do, a.t], [L, 302], 'the longest wait is opened first')
eq(talk(a).map(m => `${m.from}>${m.to} ${m.say} ${m.t}${m.many > 1 ? ` x${m.many}` : ''}`), ['me>door ask 0', 'door>music pass 2', 'music>store step 3', 'music>store step 5 x2', 'music>door back 63', 'door>me home 63'], 'there and back, repeats as one')
eq(blocks(a).map(b => [b.at, b.ms, b.many]), [['me', 0, 0], ['door', 2, 0], ['music', 38, 0], ['store', 23, 3]], 'each place has its own time only')
eq(blocks(a).reduce((s, b) => s + b.ms, 0), 63, 'the times of the places are the whole wait')
eq(blocks(w.asks[1]).map(b => [b.at, b.ms]), [['me', 0], ['door', 0], ['forms', 2]], 'forms are a place of their own')

// beside each other: covered twice counts once, and never more than the whole
const two: Mark[] = [{ t: 0, at: 'door', do: B, ms: 100, code: 200 }, { t: 0, at: 'music', do: B, ms: 100, code: 200 }, { t: 10, at: 'out', do: 'a.example', on: B, ms: 50 }, { t: 20, at: 'out', do: 'b.example', on: B, ms: 60 }]
eq(blocks(wayOf(two).asks[0]).map(b => [b.at, b.ms, b.names.length]), [['me', 0, 0], ['door', 0, 0], ['music', 30, 0], ['out', 70, 2]], 'two questions at the same time')

// what broke: the deepest place, once
const bad: Mark[] = [{ t: 0, at: 'door', do: B, ms: 2100, code: 500, bad: true }, { t: 4, at: 'music', do: B, ms: 2090, code: 500, bad: true }, { t: 9, at: 'store', do: 'connect', on: B, ms: 2000, bad: true, why: 'timeout' }, { t: 1, at: 'door', do: L, ms: 9000, code: 200 }]
const x = pick(wayOf(bad), '/api/ebooks')!
eq([x.do, talk(x).filter(m => m.bad).map(m => m.to), blocks(x).filter(b => b.bad).map(b => b.at)], [B, ['store'], ['store']], 'one place is named')
eq(pick(wayOf(bad), B)!.do, B, 'the trouble opens its own command')
eq(pick(wayOf(bad), 'play')!.do, B, 'a trouble of another name opens what broke')

// the same command twice in one tap: each keeps its own steps
const twice: Mark[] = [0, 500].flatMap(t => [{ t, at: 'door', do: B, ms: 20, code: 200 }, { t: t + 1, at: 'music', do: B, ms: 18, code: 200 }, { t: t + 2, at: 'store', do: 'select ebooks', on: B, ms: 5 }])
eq(wayOf(twice).asks.map(q => [q.t, q.music!.t, q.steps.length]), [[0, 1, 1], [500, 501, 1]], 'two of the same are not mixed')

// a song: heard after a second, then sent for five minutes; what is asked an hour later was not waited for
const S = 'GET /stream/{id}', song: Mark[] = [{ t: 0, at: 'me', do: 'play', ms: 1100 }, { t: 25, at: 'door', do: S, ms: 14, code: 206 }, { t: 26, at: 'music', do: S, ms: 294909, code: 206 }, { t: 3526279, at: 'door', do: S, ms: 3, code: 304 }]
const g = wayOf(song)
eq(pick(wayOf([...song, { t: 30, at: 'door', do: 'POST /api/lastfm/now-playing', ms: 80, code: 204 }]))!.do, S, 'a song opens its own way first')
eq([g.shown, g.asks.length, g.later.length, g.asks[0].flows, g.last], [1100, 1, 1, 294909, 1100], 'a song')
eq(talk(g.asks[0]).slice(-1)[0].t, 14, 'the answer is back when it begins to arrive')

// nobody answered, a job, a page that asked for nothing
eq(talk(wayOf([{ t: 0, at: 'me', do: 'nothing', on: B, ms: 900, bad: true }]).asks[0]).map(m => m.say), ['ask', 'none'], 'nobody answered')
eq(blocks(wayOf([{ t: 0, at: 'job', do: 'job trending', ms: 50, bad: true, why: 'x' }]).asks[0]).map(b => [b.at, b.bad]), [['job', true]], 'a job')
eq([wayOf([page[0]]).asks.length, pick(wayOf([page[0]]))], [0, undefined], 'nothing was asked for')
console.log(`trace way: ${n} checks PASS`)
