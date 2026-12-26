// node src/trace/send.check.ts
import { ONE_TAP, MOST, asked, letter, listen, songAsked, songFailed, songSounds, tapped, tell, traceId, waiting, worth } from './send.ts'

let n = 0
const ok = (a: unknown, what: string) => { n++; if (!a) { console.error('FAIL', what); (globalThis as unknown as { process: { exit(code: number): never } }).process.exit(1) } }

ok(/^[0-9a-f]{32}$/.test(traceId()), 'an id is 32 signs')
tapped(1000)
const one = traceId(1000)
ok(traceId(1000 + ONE_TAP - 1) === one, 'what one tap sets off has one id')
ok(traceId(1000 + ONE_TAP) !== one, 'later is something else')
ok(traceId(1000 + ONE_TAP) !== traceId(1000 + ONE_TAP), 'without a tap every question is its own')

ok(worth(new TypeError('x is undefined')), 'an error of the app is told')
ok(!worth({ name: 'AbortError', message: 'dropped' }) && !worth({ name: 'NotAllowedError', message: 'no sound yet' }), 'dropped requests and forbidden sound are not')
ok(!worth({ message: 'ResizeObserver loop completed with undelivered notifications.' }) && !worth({ message: 'boom' }, 'chrome-extension://abc/a.js') && !worth(null), 'nor what is not ours')

const here = 'https://room.example/music/search?q=private'
ok(asked('/api/v1/search?q=private words', 'get', here) === 'GET /api/v1/search', 'what someone looked for stays here')
ok(asked('https://room.example/media/audio/abc?client_id=1', 'GET', here) === 'GET /media/audio/abc', 'a whole address too')
ok(asked('https://elsewhere.example/api/x', 'GET', here) === '' && asked('/api/trace', 'POST', here) === '' && asked('/assets/a.js', 'GET', here) === '', 'other places and the trace itself are left alone')

listen()
for (let i = 0; i < MOST + 7; i++) tell({ do: 'page', on: `/p${i}` })
ok(waiting().length === MOST && waiting()[0].on === '/p7', 'the box keeps the newest')
listen()
for (let i = 0; i < 9; i++) tell({ do: 'image', on: '/looks/x.webp', bad: true })
ok(waiting().length === 1, 'the same trouble is told once')
listen()
songAsked('aa', one); songSounds(); songSounds()
songAsked('bb', one); songFailed('code 4')
songAsked('cc', one); songAsked('dd', one)
ok(waiting().map(m => m.on + (m.bad ? '!' : '')).join() === 'aa,bb!', 'a song sounds once, fails once, and leaving at once is no failure')
const l = JSON.parse(letter([{ t: 1000, id: one, do: 'crash', on: '/', bad: true, why: 'x'.repeat(999) }], 'abcd1234', 1700))
ok(l.dev === 'abcd1234' && l.marks[0].ago === 700 && l.marks[0].why.length === 300 && !('t' in l.marks[0]), 'the letter says how long ago, and keeps short')
console.log(`trace send: ${n} checks PASS`)
