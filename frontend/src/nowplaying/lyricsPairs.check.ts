// Run: node --experimental-strip-types lyricsPairs.check.ts
import { buildPairs, activeIndex, isBilingual } from './lyricsPairs.ts'

const eq = (a: unknown, b: unknown) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(JSON.stringify(a) + ' != ' + JSON.stringify(b)) }
const L = (texts: string[]) => texts.map((text, i) => ({ time: 10 + i * 20, text }))

// FE-D06 (the WATCH ME bug): the translation belongs to OTHER lyrics that share only one line.
// By index, line 0 and 1 would get "DỊCH NHẦM"; by text only the shared line is translated.
const song = L(['Every night I walk alone', 'Under silver city lights', 'Tell me where the river goes'])
const other = { orig: ['A line of another song', 'One more foreign line', 'Tell me where the river goes'], lines: ['DỊCH NHẦM 1', 'DỊCH NHẦM 2', 'DỊCH ĐÚNG'] }
eq(buildPairs(song, other).map(p => p.tr), [null, null, 'DỊCH ĐÚNG'])
// whitespace around a line does not break the match
eq(buildPairs(L([' Tell me where the river goes ']), other).map(p => p.tr), ['DỊCH ĐÚNG'])
// no translation yet
eq(buildPairs(song, null).map(p => p.tr), [null, null, null])

// bilingual files: (orig, tr) share a timestamp, the fetched translation is ignored
const bi = [{ time: 1, text: 'a' }, { time: 1, text: 'A-tr' }, { time: 5, text: 'b' }, { time: 9, text: 'c' }, { time: 9, text: 'C-tr' }]
eq(isBilingual(bi), true)
eq(isBilingual(song), false)
eq(buildPairs(bi, other).map(p => [p.orig.text, p.tr]), [['a', 'A-tr'], ['b', null], ['c', 'C-tr']])

// active line
const pairs = buildPairs(song, null)
eq(activeIndex(pairs, 0), -1)
eq(activeIndex(pairs, 10), 0)
eq(activeIndex(pairs, 29.9), 0)
eq(activeIndex(pairs, 999), 2)
console.log('ok')
