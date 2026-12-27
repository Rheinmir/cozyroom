import { FILM_MADE } from './film.gen.ts'
import { linesOf, WORKS } from './works.ts'
import { isBack, lanesOf, onLine, printOf, wires, type Model } from './model.ts'

/* What makes each picture right, and what ties it to the others. The page has them in the tab Luật, as a text; diagrams.check.ts stops a release when one breaks. */
export type Sheet = 'block' | 'sequence' | 'deploy' | 'film'
export type Rule = { sheet: Sheet; id: string; /** the rule is about another picture: this one may only use what that one has */ from?: Sheet; n: number; bad: string[] }
export const STEPS_MAX = 12, FILM_MAX = 120
const SECRET = /\b\d{1,3}(\.\d{1,3}){3}\b|https?:|\.(io|com|net|vn)\b|password|token/i

export function judge(m: Model, has: (key: string) => boolean): Rule[] {
  const ids = new Set(m.parts.map(p => p.id)), out: Rule[] = []
  const rule = (sheet: Sheet, id: string, n: number, bad: string[], from?: Sheet) => { out.push({ sheet, id, n, bad, from }) }
  const steps = m.scenes.flatMap(s => s.steps.map(([a, b], i) => ({ s: s.id, a, b, i })))

  rule('block', 'named', m.parts.length, [...m.parts.filter(p => !['p', 'q', 'd'].every(k => has(`${k}_${p.id}`))).map(p => p.id), ...m.parts.filter((p, i) => m.parts.findIndex(q => q.id === p.id) !== i).map(p => `${p.id} twice`)])
  rule('block', 'lines', m.links.length, m.links.filter(([a, b]) => a === b || !ids.has(a) || !ids.has(b) || !has(`l_${a}_${b}`)).map(l => l.join('-')))
  rule('block', 'alone', m.parts.length, m.parts.filter(p => !m.links.some(l => l.includes(p.id))).map(p => p.id))
  rule('block', 'real', m.parts.reduce((n, p) => n + Object.keys(p.runs ?? {}).length, 0), [])   // held against k8s/*.yaml by diagrams.check.ts

  rule('block', 'works', WORKS.length, WORKS.filter(w => !has(`w_${w.id}`) || !has(`v_${w.id}`) || linesOf(w).some(([a, b]) => !m.links.some(l => l[0] === a && l[1] === b))).map(w => w.id))   // and none is left out: diagrams.check.ts

  rule('block', 'flow', 0, [])   // what moves on the page is held by FE-A53

  rule('sequence', 'cast', new Set(steps.flatMap(x => [x.a, x.b])).size, steps.flatMap(x => [x.a, x.b]).filter(p => !ids.has(p)), 'block')
  rule('sequence', 'roads', steps.length, steps.filter(x => !onLine(m.links, x.a, x.b)).map(x => `${x.s}: ${x.a}-${x.b}`), 'block')
  rule('sequence', 'ends', m.scenes.length, m.scenes.filter(s => { const f = m.parts.find(p => p.id === s.steps[0][0]); return !(f?.id === 'user' || f?.auto) || s.steps[s.steps.length - 1][1] !== 'user' }).map(s => s.id))
  rule('sequence', 'short', Math.max(...m.scenes.map(s => s.steps.length)), m.scenes.filter(s => s.steps.length > STEPS_MAX || s.steps.some((_, i) => !has(`s_${s.id}_${i + 1}`))).map(s => s.id))
  // an answer needs a question before it
  rule('sequence', 'asked', steps.filter(x => isBack(m.links, x.a, x.b)).length, steps.filter(x => isBack(m.links, x.a, x.b) && !steps.some(y => y.s === x.s && y.i < x.i && y.a === x.b && y.b === x.a)).map(x => `${x.s}: ${x.a}-${x.b}`))

  rule('deploy', 'placed', m.parts.length, m.parts.filter(p => !p.home || p.also === p.home).map(p => p.id), 'block')
  rule('deploy', 'derived', [...wires(m.parts, m.links).values()].flat().length, [], 'block')
  rule('deploy', 'counted', m.parts.reduce((n, p) => n + Object.values(p.runs ?? {}).reduce((a, b) => a + b, 0), 0), [])   // held against k8s/*.yaml too
  rule('deploy', 'private', m.parts.length, SECRET.test(JSON.stringify(m)) ? ['an address or a secret'] : [])

  const order = m.film.map(c => c.shows).join()
  rule('film', 'order', m.film.length, order === 'block,sequence,deploy' ? [] : [order])
  rule('film', 'tells', 0, [])   // the words of the film are read by diagrams.check.ts
  rule('film', 'leg', 0, [])   // the words again: diagrams.check.ts
  rule('film', 'points', new Set(m.film.flatMap(c => c.parts)).size, m.film.flatMap(c => c.shows === 'sequence' ? c.parts.filter(p => !lanesOf(m.scenes[0], m.parts).some(q => q.id === p)) : c.parts.filter(p => !ids.has(p))), 'block')
  rule('film', 'same', 1, FILM_MADE.print === printOf(m) ? [] : [`made from ${FILM_MADE.print}, the pictures are ${printOf(m)} now`], 'block')
  rule('film', 'brief', FILM_MADE.seconds, FILM_MADE.seconds > 0 && FILM_MADE.seconds <= FILM_MAX && FILM_MADE.lines > 0 ? [] : [`${FILM_MADE.seconds} s, ${FILM_MADE.lines} lines of text`])
  return out
}
