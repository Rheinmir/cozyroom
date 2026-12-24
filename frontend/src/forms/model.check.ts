// node src/forms/model.check.ts: the same questions and the same words as TestEveryKindIsCheckedAgain in forms/forms_test.go
import { check, make, move, parts, pieces, retype, type Item, type Kind } from './model.ts'

let n = 0
const eq = (a: unknown, b: unknown, what = '') => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) { console.error('FAIL', what, '\n got ', JSON.stringify(a), '\n want', JSON.stringify(b)); (globalThis as unknown as { process: { exit(code: number): never } }).process.exit(1) } }
const t = (k: string, o?: Record<string, unknown>) => `${k}${o?.n ?? ''}`
const ab = ['A', 'B']
const q = (type: Kind, more: Partial<Item> = {}): Item => ({ id: 'q', type, title: '', ...more })

for (const [x, good, bad] of [
  [q('short', { need: true, min: 2, maxv: 4 }), ['Anh'], [[undefined, 'need'], ['  ', 'need'], ['A', 'low'], ['Đường', 'high']]],
  [q('email'), ['a@b.vn', ''], [['a@b', 'form'], ['An <a@b.vn>', 'form'], ['ab.vn', 'form']]],
  [q('phone'), ['0912 345 678', '+84 912-345-678'], [['09', 'form'], ['call me', 'form']]],
  [q('link'), ['https://a.vn/x'], [['javascript:alert(1)', 'form'], ['a.vn', 'form']]],
  [q('number', { min: 1, maxv: 9 }), [1, 8.5, undefined], [[0, 'low'], [10, 'high']]],
  [q('one', { opts: ab, need: true }), [['A']], [[undefined, 'need'], [[], 'need']]],
  [q('many', { opts: ab, min: 2 }), [['A', 'B'], []], [[['A'], 'few']]],
  [q('many', { opts: ab, maxv: 1 }), [['A']], [[['A', 'B'], 'many']]],
  [q('grid1', { rows: ab, cols: ['1', '2'], need: true }), [['1', '2']], [[['1', ''], 'rows'], [undefined, 'need']]],
  [q('gridn', { rows: ab, cols: ['1', '2'] }), [[['1', '2'], []]], []],
  [q('table', { cols: ['Món', 'Số'], kinds: ['text', 'number'], need: true }), [[['Cơm', '2'], ['', '']]], [[[['', '']], 'need'], [[['Cơm', 'hai']], 'cell']]],
  [q('table', { cols: ['Ngày'], kinds: ['date'] }), [[['2028-02-29']]], [[[['2027-02-29']], 'cell']]],
  [q('file', { need: true }), [[{ id: 'k' }]], [[[], 'need']]],
  [q('sign', { need: true }), [{ lines: [[0, 0]] }], [[{ lines: [] }, 'need']]],
] as [Item, unknown[], [unknown, string][]][]) {
  for (const v of good) eq(check(x, { q: v }), null, `${x.type} ${JSON.stringify(v)}`)
  for (const [v, why] of bad) eq(check(x, { q: v }), why, `${x.type} ${JSON.stringify(v)}`)
}
eq(check(q('one', { opts: ab, other: true, need: true }), { 'q.other': 'Khác nữa' }), null, 'other')

const one = { ...make('one', t), title: 'Món', opts: ['Lẩu', 'Nướng'], need: true }
eq(retype(one, 'drop', t).opts, ['Lẩu', 'Nướng'], 'a new kind keeps the choices')
eq(retype(one, 'section', t).need, undefined, 'a heading is never required')
eq(retype(retype(q('grid1', { rows: ab, cols: ab }), 'table', t), 'grid1', t).cols, ab, 'columns stay')
const L = ['a', 'b', 'c'].map(id => ({ ...q('short'), id }))
const order = (x: Item[]) => x.map(i => i.id).join('')
eq([order(move(L, 'a', 3)), order(move(L, 'c', 0)), order(move(L, 'b', 1)), order(move(L, 'b', 2)), order(move(L, 'a', 2))], ['bca', 'cab', 'abc', 'abc', 'bac'], 'move')
eq(parts([q('short'), q('section', { title: 'Hai' }), q('break'), q('short')]).map(p => [p.title, p.items.length]), [['', 1], ['Hai', 2]], 'parts')
eq(parts([q('section', { title: 'Một' })]).length, 1, 'no empty first part')
eq(pieces('Một hai. Ba bốn.\nNăm', 9), ['Một hai.', 'Ba bốn.', 'Năm'], 'pieces')
eq(pieces('x'.repeat(25), 10).map(s => s.length), [10, 10, 5], 'one endless word')
console.log(`forms/model.check.ts: ${n} PASS`)
