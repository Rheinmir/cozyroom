declare const process: { exit(code: number): void }
import { already, bitsOf, stepLine, waiting } from './talk.ts'
let bad = 0
const is = (what: string, a: unknown, b: unknown) => { if (JSON.stringify(a) !== JSON.stringify(b)) { bad++; console.error('FAIL', what, JSON.stringify(a), 'should be', JSON.stringify(b)) } }
const tool = (id: string, o = {}) => ({ id, t: 'tool', name: 'Bash', ...o })
is('steps fold into one line', bitsOf([{ id: '1', t: 'user', text: 'làm đi' }, { id: '2', t: 'thinking', text: 'hm' }, tool('3'), { t: 'result', text: 'x' }, tool('4'), { id: '5', t: 'assistant', text: 'xong' }, tool('6')]).map(b => b.as === 'work' ? b.steps.length : b.as), ['me', 2, 'agent', 1])
is('notes nobody typed', bitsOf([{ id: '1', t: 'user', text: '⟦nhớ⟧kín ⟦x⟧⟦/nhớ⟧ chào' }, { id: '2', t: 'user', text: '⟦nhớ⟧chỉ có lời dặn⟦/nhớ⟧' }, { id: '3', t: 'user', text: '<system-reminder>a</system-reminder>' }]).map(b => 'text' in b && b.text), ['chào'])
is('a step says itself', [stepLine(tool('1', { brief: 'Đọc tệp' })), stepLine(tool('1', { input: '{"command":"ls -la\\nrm"}' })), stepLine(tool('1', { input: 'x' }))], ['Đọc tệp', 'ls -la', 'Bash'])
const now = Date.parse('2026-12-27T12:00:00Z')
is('sent words wait', waiting([{ text: 'a  b', at: now }, { text: 'c', at: now }], [{ t: 'user', text: 'a b', ts: '2026-12-27T12:00:01Z' }, { t: 'user', text: 'c', ts: '2026-12-27T11:00:00Z' }]).map(x => x.text), ['c'])
is('not twice', [already('Đã nghe', [{ t: 'user', text: 'x' }, { t: 'assistant', text: 'Đã  nghe' }]), already('Đã nghe', [{ t: 'assistant', text: 'Đã nghe' }, { t: 'user', text: 'x' }]), already('', [{ t: 'assistant', text: '' }])], [true, false, false])
if (bad) process.exit(1)
console.log('talk.check PASS')
