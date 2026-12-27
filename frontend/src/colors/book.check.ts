// The dictionary is whole and nothing in it was made up.   node src/colors/book.check.ts
// @ts-nocheck: run by node, whose types the app does not carry
import { COLORS, FAMILIES, SETS, code, colorsFor, hexIn, nearest, setsFor } from './book.ts'
import used from '../../scripts/gallery/wada.json' with { type: 'json' }

const bad: string[] = [], no = (ok: unknown, what: string) => { if (!ok) bad.push(what) }
no(COLORS.length === 159 && SETS.length === 348, `${COLORS.length} colours, ${SETS.length} combinations, 159 and 348 expected`)
for (const c of COLORS) { no(/^#[0-9a-f]{6}$/.test(c.hex) && c.cmyk.length === 4 && c.cmyk.every(v => v >= 0 && v <= 100), `${c.name}: ${c.hex} ${c.cmyk}`); no(c.sets.length, `${c.name} is in no combination`) }
no([2, 3, 4].map(n => SETS.filter(s => s.colors.length === n).length).join() === '120,120,108', 'the book has 120 of two, 120 of three, 108 of four')
for (const s of SETS) no(s.colors.every(Boolean) && new Set(s.colors).size === s.colors.length, `${s.n} names a colour twice or one that is not there`)
for (const f of FAMILIES) no(COLORS.some(c => c.family === f), `no colour is ${f}`)
// the look Sanzo Wada was made from the same book
for (const [n, list] of Object.entries(used)) if (/^\d+$/.test(n)) no((list as string[][]).map(([, h]) => h).sort().join() === SETS[+n - 1].colors.map(c => c.hex).sort().join() , `${n} is another combination in the look g-wada`)
no(hexIn('#fff') === '#ffffff' && hexIn('E31F26') === '#e31f26' && !hexIn('264') && !hexIn('red'), 'a colour code is not told from a number or a word')
no(nearest('#e31f26')[0].name === 'Spectrum Red', 'the nearest colour is not the nearest')
const ask = { q: '', size: 0, families: [] }
no(setsFor({ ...ask, q: '264' }).map(s => s.n).join() === '264' && setsFor({ ...ask, families: ['blue', 'brown'], size: 2 }).every(s => s.colors.length === 2 && ['blue', 'brown'].every(f => s.colors.some(c => c.family === f))), 'the combinations found are not those asked for')
no(colorsFor({ ...ask, q: 'olive' }).length > 5 && code(COLORS[0], 'cmyk') === 'C0 M30 Y6 K0', 'a colour is not found by its name, or its code is wrong')
if (bad.length) { console.error('book.check: FAIL\n  ' + bad.join('\n  ')); process.exit(1) }
console.log('book.check: PASS', FAMILIES.map(f => `${f} ${COLORS.filter(c => c.family === f).length}`).join(', '))
