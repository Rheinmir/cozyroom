// node src/trace/words.check.ts
import en from '../i18n/en.json' with { type: 'json' }
import vi from '../i18n/vi.json' with { type: 'json' }
import { PLACE_KEYS, THINGS, WHYS, orderOf, reasonOf, thingOf, titleOf } from './words.ts'

let n = 0
const stop = () => (globalThis as unknown as { process: { exit(code: number): never } }).process.exit(1)
const eq = (a: unknown, b: unknown, what: string) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) { console.error('FAIL', what, '\n got ', JSON.stringify(a), '\n want', JSON.stringify(b)); stop() } }

for (const [road, want] of [['/api/ebooks', 'books'], ['/api/ebooks/{id}/file', 'books'], ['/stream/{id}', 'song'], ['/stream-video/{id}', 'films'], ['/hls/{id}', 'films'], ['/api/stats/plays', 'stats'],
  ['/api/lyrics/{id}/detect-language', 'lyrics'], ['/api/trending/history', 'github'], ['/feeds/arxiv', 'paper'], ['/api/forms/f/{id}', 'forms'], ['/api/notes', 'notes'], ['/ai', 'ai'], ['/api/albums', 'library'], ['/music', 'library'],
  ['/', 'home'], ['/system/trace', 'system'], ['/looks', 'pictures'], ['/whatever', '']]) eq(thingOf(road), want, road)

const named = (at: string, d: string, why = '', code = 0) => titleOf({ at, do: d, why, code }).key
eq([named('store', 'GET /api/ebooks'), named('music', 'POST /api/playlists'), named('job', 'job paper', 'late'), named('job', 'job paper', 'exit 1'), named('music', 'part backend', 'restarted by itself OOMKilled'), named('store', 'part postgres', 'not ready')],
  ['shut', 'unsaved', 'late', 'job', 'restarted', 'down'], 'titles')
eq([named('me', 'crash /music'), named('me', 'image /looks'), named('me', 'nothing GET /api/ebooks'), named('me', 'play', 'silent'), named('door', 'GET /stream/{id}', 'slow'), named('door', 'GET /api/lastfm/now', 'not signed in', 401), named('door', 'GET /api/albums/{id}', 'asked over and over', 404), named('out', 'page AGs'), named('door', 'the front door'), named('door', 'GET /api/search', 'slow')],
  ['crash', 'image', 'nothing', 'song', 'song_slow', 'lastfm', 'missing', 'shut', 'front', 'slow'], 'more titles')
eq([reasonOf({ why: 'dial tcp …: i/o timeout' }), reasonOf({ why: 'open …: no such file or directory' }), reasonOf({ why: 'dial tcp: lookup postgres: no such host' }), reasonOf({ code: 502 }), reasonOf({ why: 'something odd', code: 500 })], ['timeout', 'file', 'name', 'nobody', ''], 'reasons')
eq([named('music', 'panic', 'nil map'), named('store', 'database'), titleOf({ at: 'music', do: 'forms' }).thing], ['panic', 'base', 'forms'], 'titles without a road')

eq([orderOf('GET /api/ebooks').key, orderOf('POST /api/lastfm/now').key, orderOf('select tracks', 'store').name, orderOf('insert track_plays', 'store').key, orderOf('connect', 'store').key, orderOf('database', 'store').key, orderOf('translate.googleapis.com', 'out').name],
  ['get', 'send', 'tracks', 'write', 'connect', 'store', 'translate.googleapis.com'], 'commands')

// every key that can come out of here has its words, in both languages
for (const [lang, all] of Object.entries({ vi, en })) {
  const d = all.trace as Record<string, string>
  const need = (k: string) => { n++; if (typeof d[k] !== 'string') { console.error('FAIL', lang, 'has no words for', `trace.${k}`); stop() } }
  for (const k of PLACE_KEYS) need(`at_${k}`)
  for (const k of THINGS) need(`t_${k}`)
  for (const k of WHYS) need(`w_${k}`)
  for (const k of ['job', 'late', 'restarted', 'down', 'shut', 'front', 'crash', 'image', 'nothing', 'lastfm', 'missing', 'song', 'song_slow', 'slow', 'unsaved', 'panic', 'base']) need(`x_${k}`)
  for (const k of ['page', 'play', 'crash', 'image', 'nothing', 'store', 'out', 'job', 'inside', 'door', 'music', 'front']) need(`s_${k}`)
  for (const k of ['net', 'busy', 'song', 'other', 'start', 'silent']) need(`l_${k}`)
  for (const k of ['get', 'send', 'read', 'write', 'connect', 'begin', 'end', 'store', 'out', 'inside', 'job']) need(`d_${k}`)
}
console.log(`trace words: ${n} checks PASS`)
