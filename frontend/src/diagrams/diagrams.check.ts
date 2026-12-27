// The four pictures of the house say the same thing, and what they say is what runs.   node src/diagrams/diagrams.check.ts
// @ts-nocheck: reads files with node, whose types the app does not carry
import fs from 'node:fs'
import path from 'node:path'
import { MODEL, type Model } from './model.ts'
import { judge } from './rules.ts'
import { compare, open } from '../../scripts/diagrams-drift.mjs'

const here = import.meta.dirname, faults: string[] = [], texts = ['vi', 'en'].map(l => [l, JSON.parse(fs.readFileSync(path.join(here, `../i18n/${l}.json`), 'utf8')).dia as Record<string, string>] as const)
for (const [l, words] of texts) for (const r of judge(MODEL, k => !!words?.[k])) {
  if (r.bad.length) faults.push(`${l} ${r.sheet}/${r.id}: ${r.bad.join(', ')}`)
  if (!words?.[`r_${r.sheet}_${r.id}`]) faults.push(`${l}: the rule ${r.sheet}/${r.id} has no words`)
}
// what is private is asked of the words as well
for (const [l, words] of texts) for (const [k, v] of Object.entries(words)) if (/\b\d{1,3}(\.\d{1,3}){3}\b|https?:/.test(v)) faults.push(`${l} ${k}: an address on a public page`)

// 27/12/2026: "video mục tiêu là giải thích, bạn đem cả luật vào đọc làm gì thế": the film explains, the rules stand in their own tab
const RULEY = { vi: /\bluật\b|tiêu chí|phải có mặt|chỉ được dùng/i, en: /\brules?\b|criteri|makes it right/i }
for (const l of ['vi', 'en'] as const) for (const s of fs.readFileSync(path.join(here, `../../public/diagrams/film.${l}.vtt`), 'utf8').split(/\n+/)) if (RULEY[l].test(s)) faults.push(`the film reads a rule out: ${s}`)
for (const [l, s] of [['vi', 'Luật quan trọng nhất: chỉ dùng ô đã có'], ['en', 'What makes it right: everything is there']] as const) if (!RULEY[l].test(s)) faults.push(`a rule read out in ${l} is not noticed`)

// what runs: every app of k8s/*.yaml stands in the block diagram with its number of copies, and nothing stands there that does not exist
const K8S = path.join(here, '../../../k8s'), OFF = { 'postgres-monitor': 'its work is done by postgres-failover', headlamp: 'a tool for whoever repairs the machine', 'postgres-migrate': 'ran once' } as Record<string, string>
const NOT_WRITTEN = ['postgres-failover']   // runs, but its file is not in k8s/ yet
if (fs.existsSync(K8S)) {
  const real = new Map<string, number>()
  for (const f of fs.readdirSync(K8S).filter(f => f.endsWith('.yaml'))) for (const doc of fs.readFileSync(path.join(K8S, f), 'utf8').replace(/\r/g, '').split(/^---$/m)) {
    const kind = doc.match(/^kind: (\w+)/m)?.[1], name = doc.match(/^metadata:\n(?:  .*\n)*?  name: ([\w-]+)/m)?.[1]
    if (name && ['Deployment', 'StatefulSet', 'CronJob'].includes(kind!)) real.set(name, +(doc.match(/^  replicas: (\d+)/m)?.[1] ?? 1))
  }
  const drawn = new Map(MODEL.parts.flatMap(p => Object.entries(p.runs ?? {})))
  if (real.size < 8) faults.push(`only ${real.size} apps found in k8s/, this check must be mended`)
  for (const [name, n] of real) if (!(name in OFF)) { if (!drawn.has(name)) faults.push(`${name} runs, but is in no picture`); else if (drawn.get(name) !== n) faults.push(`${name}: ${n} copies run, the picture says ${drawn.get(name)}`) }
  for (const name of drawn.keys()) if (!real.has(name) && !NOT_WRITTEN.includes(name)) faults.push(`${name} is in the picture, but not in k8s/`)
} else console.log('note: k8s/ not found, what runs is not held against the pictures here')

// each rule is seen to bite
const broken = (change: (m: Model) => void) => { const m = structuredClone(MODEL); change(m); return judge(m, () => true).filter(r => r.bad.length).map(r => `${r.sheet}/${r.id}`) }
const bites: [string, (m: Model) => void][] = [
  ['block/lines', m => m.links.push(['web', 'attic'])],
  ['block/alone', m => m.parts.push({ ...m.parts[0], id: 'attic' })],
  ['sequence/cast', m => m.scenes[0].steps.splice(1, 0, ['tunnel', 'attic'])],
  ['sequence/roads', m => m.scenes[0].steps.splice(3, 1, ['music', 'store'])],
  ['sequence/ends', m => m.scenes[1].steps.pop()],
  ['sequence/short', m => m.scenes[1].steps.push(...m.scenes[1].steps, ...m.scenes[1].steps)],
  ['sequence/asked', m => m.scenes[2].steps.shift()],
  ['deploy/private', m => { m.parts[0].runs = { 'host 10.0.0.1': 1 } }],
  ['film/order', m => m.film.reverse()],
  ['film/points', m => m.film[1].parts.push('forms')],
  ['film/same', m => m.links.pop()],
]
for (const [want, change] of bites) if (!broken(change).includes(want)) faults.push(`the rule ${want} does not notice a fault`)

// the comparison with the house: the same house gives nothing, each kind of change gives its one line, what was left out stays away until it changes
const house = () => ({ apps: new Map(MODEL.parts.flatMap(p => Object.entries(p.runs ?? {}).map(([k, n]) => [k, { n, at: [p.home] }]))), lines: [] as [string, string][] }), said = (change: (h: ReturnType<typeof house>) => void) => { const h = house(); change(h); return compare(h).map((x: { sign: string; what: string }) => `${x.sign} ${x.what}`).join() }
const seen: [string, (h: ReturnType<typeof house>) => void][] = [['', () => {}], ['+ embed', h => h.apps.set('embed', { n: 1, at: ['main'] })], ['- forms', h => h.apps.delete('forms')], ['~ frontend copies', h => { h.apps.get('frontend')!.n = 2 }], ['~ trace machine', h => { h.apps.get('trace')!.at = ['side'] }], ['', h => { h.apps.get('cloudflared')!.at = ['side'] }], ['+ line forms > tunnel', h => h.lines.push(['forms', 'cloudflared'])], ['~ line web-forms direction', h => h.lines.push(['forms', 'frontend'])]]
for (const [want, change] of seen) if (said(change) !== want) faults.push(`the comparison says "${said(change)}", expected "${want}"`)
const off = [{ sign: '+', what: 'embed', now: 'switched off' }], left = [{ line: '+ embed (switched off)' }]; if (open(off, left).length || !open([{ ...off[0], now: '1 running' }], left).length) faults.push('what was left out is asked again, or never comes back')

if (faults.length) { console.error('diagrams.check: FAIL\n  ' + faults.join('\n  ')); process.exit(1) }
console.log(`diagrams.check: PASS (${MODEL.parts.length} parts, ${MODEL.links.length} lines, ${MODEL.scenes.length} scenes, ${bites.length} faults planted and found)`)
