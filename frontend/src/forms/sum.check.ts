// node src/forms/sum.check.ts
import { cell } from './sum.ts'
import { answered, bars, cells, numbers, words } from './sum.ts'
import type { Answer, Item } from './model.ts'

let n = 0
const eq = (a: unknown, b: unknown, what: string) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) { console.error('FAIL', what, '\n got ', JSON.stringify(a), '\n want', JSON.stringify(b)); (globalThis as unknown as { process: { exit(code: number): never } }).process.exit(1) } }
const t = (k: string, o?: Record<string, unknown>) => k.replace('forms.', '') + (o ? ` ${Object.values(o).join('/')}` : '')
const q = (type: Item['type'], more: Partial<Item> = {}): Item => ({ id: 'a', type, title: '', ...more })
const all = (...v: Record<string, unknown>[]): Answer[] => v.map((vals, i) => ({ id: String(i), at: '', vals }))

eq(bars(q('many', { opts: ['A', 'B', 'C'] }), all({ a: ['A'] }, { a: ['A', 'B'] }, {})), [{ key: 'A', n: 2 }, { key: 'B', n: 1 }, { key: 'C', n: 0 }], 'a choice nobody took is shown too')
eq(bars(q('one', { opts: ['A'], other: true }), all({ 'a.other': 'x' }, { a: ['Cũ'] })), [{ key: 'A', n: 0 }, { key: 'Cũ', n: 1 }, { key: '', n: 1 }], 'other, and a choice removed later')
eq(bars(q('drop', { opts: ['A', 'B'] }), all({ a: 'B' })).map(b => b.n), [0, 1], 'drop')
eq(bars(q('yesno'), all({ a: 'no' }, { a: 'no' })).map(b => b.n), [0, 2], 'yesno')
eq(bars(q('scale', { max: 3 }), all({ a: 3 }, { a: 1 })).map(b => b.n), [1, 0, 1], 'scale')
eq(numbers(q('number'), all({ a: 2 }, { a: 4 }, {})), { n: 2, sum: 6, mean: 3, min: 2, max: 4 }, 'numbers')
eq(numbers(q('number'), all({})), null, 'no number at all')
eq(cells(q('gridn', { rows: ['r', 's'], cols: ['1', '2'] }), all({ a: [['1', '2'], []] }, { a: [['1']] })), [[2, 1], [0, 0]], 'gridn')
eq(cells(q('grid1', { rows: ['r'], cols: ['1', '2'] }), all({ a: ['2'] })), [[0, 1]], 'grid1')
eq(answered(q('many'), all({ a: [] }, { a: ['A'] }, { 'a.other': 'x' }, {})).length, 2, 'answered')
eq(words(q('grid1', { rows: ['Lẩu', 'Chấm'] }), { a: ['Cay', ''] }, t, 'vi'), ['Lẩu: Cay'], 'words of a grid')
eq(words(q('one'), { a: ['A'], 'a.other': 'B' }, t, 'vi'), ['A', 'other: B'], 'words with other')
eq(words(q('datetime'), { a: '2026-12-24T08:30' }, t, 'vi'), ['08:30, Thứ Năm, 24/12/2026'], 'words of a day')
console.log(`forms/sum.check.ts: ${n} PASS`)
