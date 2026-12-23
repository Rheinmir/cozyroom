// node src/paper/feeds.check.ts: the parts of feeds.ts that need no browser. The sample has the shape of the real
// files (checked against all 50 weeks of 2026 on 2026-12-23), the words are made up.
import { codeIn, isTech, papersOf, plain, topicOf, weeksOf } from './feeds.ts'

const eq = (a: unknown, b: unknown) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(JSON.stringify(a) + ' != ' + JSON.stringify(b)) }

const md = `# AI Papers of the Week — 2026

## Top AI Papers of the Week (January 5 - January 11) - 2026
| **Paper**  | **Links** |
| ------------- | ------------- |
| 1) **Older One** - A short note without points.  | [Paper](https://www.example.org/x) |

## Top AI Papers of the Week (December 29 - January 4) - 2026
| **Paper**  | **Links** |
| ------------- | ------------- |
| 2) **Second | Half** - Uses a | in the text. <br>● No head here  <br>● Results: 40% better: twice.  | [Paper](https://arxiv.org/abs/2601.00002), [Tweet](https://x.com/a/status/1)  |
| 1) **First** - It is *fast*. <br>● Why it matters: cheaper.  | [Paper](https://academy.dair.ai/papers/first-2601.00001), [Tweet](https://x.com/a/status/2)  |
| 3) **Bad link** - Text. | [Paper](javascript:alert(1)) |
`
const weeks = weeksOf(md)
eq(weeks.map(w => [w.from, w.id]), [['2026-01-05', '2026-01-11'], ['2025-12-29', '2026-01-04']])
const top = papersOf(weeks[1])
eq(top.map(p => [p.rank, p.name]), [[1, 'First'], [2, 'Second | Half'], [3, 'Bad link']])
eq(top[0].points, [{ head: 'Why it matters', text: 'cheaper.' }])
eq(top[1].points, [{ text: 'No head here' }, { head: 'Results', text: '40% better: twice.' }])
eq(top[1].sum, 'Uses a | in the text.')
eq(top[0].arxiv, 'https://arxiv.org/abs/2601.00001')
eq(top[2].url, undefined)
eq(papersOf(weeks[0])[0].points, [])
eq(weeksOf('<!doctype html><title>x</title>'), [])

eq(plain('$2\\times$ faster,\n \\textbf{SWE-Bench} at 95\\% for \\$5 or \\$6'), '2× faster, SWE-Bench at 95% for $5 or $6')
eq(plain('A $\\rightarrow$ B, $\\alpha$-search'), 'A → B, alpha-search')
eq(plain('costs $5 today'), 'costs $5 today')
eq(codeIn('Code: https://github.com/a-b/c.d. More'), 'https://github.com/a-b/c.d')
eq(codeIn('see github.com/a/b, thanks'), 'https://github.com/a/b')
eq(codeIn('no code'), undefined)
eq(['cs.SE', 'cs.AR', 'eess.SY'].map(isTech), [true, true, true])
eq(['math.OC', 'quant-ph', 'cs.LO', 'stat.ML'].map(isTech), [false, false, false, false])
eq(topicOf('cs.RO'), 'robots')
eq(topicOf('eess.SP'), undefined)
console.log('feeds.check: ok')
