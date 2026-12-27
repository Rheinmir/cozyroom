// node src/trace/listen.check.ts
import { CUT_MS, fresh, holes, reserve, step, type Look } from './listen.ts'

let n = 0
const ok = (a: unknown, what: string) => { n++; if (!a) { console.error('FAIL', what); (globalThis as unknown as { process: { exit(code: number): never } }).process.exit(1) } }

/** A song seen every quarter of a second: `went` = how far it came each time, in ms. */
function hear(went: number[], more: Partial<Look> = {}, dt = 250) {
  const h = fresh(), out: { from: number; ms: number; cause: string }[] = []; let now = 1000, pos = 0
  for (const w of [0, dt, ...went, dt]) { now += w < 0 ? 250 : dt; pos += w / 1000; const c = step(h, { now, pos, rate: 1, on: true, ready: 4, ahead: 20, lag: 0, ...more }); if (c) out.push(c) }
  return out
}
ok(!hear([250, 250, 240, 262, 251]).length, 'a song that runs has no holes')
ok(!hear([0, 0, 0, 0]).length === false && hear([0, 0, 0])[0].ms === 750, 'three looks without a step forward are 750 ms of nothing')
ok(hear([100, 250])[0].ms === 150 && !hear([250 - CUT_MS + 5]).length, 'a short hole is told, one within the error of the clock is not')
ok(hear([0, 0], { ready: 2 })[0].cause === 'net' && hear([0, 0], { ahead: 0 })[0].cause === 'net', 'nothing lay ready: the line')
ok(hear([0, 0], { lag: 400 })[0].cause === 'busy' && hear([0, 0])[0].cause === 'other', 'all lay ready: the computer, or something else')
ok(!hear([0, 0, 0], { on: false }).length, 'a paused song has none')
ok(!hear([-5000, 250]).length && !hear([90_000, 250]).length, 'nor one somebody moved')
ok(!hear([0, 0], {}, 9000).length, 'nor a computer that slept')
{ const h = fresh(); let c = null; for (let i = 1; i < 30; i++) c ||= step(h, { now: i * 250, pos: 0, rate: 1, on: true, ready: 1, ahead: 0, lag: 0 }); ok(!c, 'the wait before a song sounds is no hole in it') }

const RATE = 48_000, wave = (parts: [number, number][]) => Float32Array.from(parts.flatMap(([ms, v]) => Array.from({ length: ms * RATE / 1000 }, (_, i) => v * Math.sin(i * .3 + 1) )))
const run = () => ({ quiet: 0, loud: false })
ok(holes(wave([[100, .5], [80, 0], [100, .5]]), RATE, run()).ms.join() === '80', 'a hole in a loud passage')
ok(!holes(wave([[100, .5], [10, 0], [100, .5]]), RATE, run()).ms.length, 'a breath is none')
ok(!holes(wave([[100, .001], [80, 0], [100, .5]]), RATE, run()).ms.length, 'nor the silence a quiet passage ends in')
{ const r = run(), a = holes(wave([[100, .5], [40, 0]]), RATE, r), b = holes(wave([[40, 0], [100, .5]]), RATE, r); ok(!a.ms.length && b.ms.join() === '80', 'a hole across two pieces is one hole') }
ok(Math.abs(holes(wave([[50, .5]]), RATE, run()).peak - .5) < .01, 'how loud it is')

const el = (t: number, d: number, ...b: [number, number][]) => ({ currentTime: t, duration: d, buffered: { length: b.length, start: (i: number) => b[i][0], end: (i: number) => b[i][1] } })
ok(reserve(el(10, 200, [0, 40])) === 30 && reserve(el(50, 200, [0, 40])) === 0 && reserve(el(50, 200, [0, 20], [45, 60])) === 10, 'what lies ready after this place')
ok(reserve(el(190, 200, [100, 200])) === Infinity, 'the whole rest is enough')
console.log(`trace listen: ${n} checks PASS`)
