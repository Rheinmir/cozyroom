// The four pictures of the house say the same thing, and what they say is what runs.   node src/diagrams/diagrams.check.ts
// @ts-nocheck: reads files with node, whose types the app does not carry
import fs from 'node:fs'
import path from 'node:path'
import { MODEL, type Model } from './model.ts'
import { judge } from './rules.ts'
import { WORKS } from './works.ts'
import { WORDS as FILM_WORDS } from '../../scripts/diagrams-film/words.mjs'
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

// 27/12/2026: "motion của nối 2 điểm hoặc nhiều điểm, thông tin truyền đạt đi từ từ": one sentence follows at most two lines, all of them real, and then opens the card of a block the light has reached
const legged = (words: { part: string; go?: string[]; card?: string }[], m: Model) => words.flatMap((w, i) => {
  if (!w.go) return w.card ? [`sentence ${i + 1} opens a card before the light has gone anywhere`] : []
  const ends = w.go.flatMap(g => g.split('-'))
  return [...w.go.filter(g => !m.links.some(l => l.join('-') === g)).map(g => `sentence ${i + 1} follows ${g}, a line that is not there`), ...(w.go.length > 2 ? [`sentence ${i + 1} follows ${w.go.length} lines at once`] : []), ...(!w.card || !ends.includes(w.card) ? [`sentence ${i + 1} tells of ${w.card}, the light was at ${ends.join(', ')}`] : [])]
})
faults.push(...legged(FILM_WORDS, MODEL).map(x => `the film: ${x}`))
{ const said = new Set(FILM_WORDS.filter(w => w.part === 'block').flatMap(w => (w.go ?? []).flatMap((g: string) => g.split('-')))), cast = MODEL.film[0].parts; for (const p of cast) if (!said.has(p)) faults.push(`the film never shows ${p}`) }
for (const [bad, w] of [['a line that is not there', { go: ['user-store'], card: 'store' }], ['three at once', { go: ['user-tunnel', 'tunnel-web', 'web-music'], card: 'web' }], ['no card', { go: ['user-tunnel'] }], ['a card too early', { card: 'web' }]] as const) if (!legged([{ part: 'block', ...w } as never], MODEL).length) faults.push(`the film: ${bad} is not noticed`)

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

// what the house can do: every page and card of the room, and every address the servers answer, belongs to a function on the list
const SRC = (f: string) => fs.readFileSync(path.join(here, f), 'utf8'), routes = new Map([...SRC('../routes.ts').matchAll(/^  (\w+): +'([^']+)'/gm)].map(m => [m[1], m[2]]))
const asked = new Set(WORKS.flatMap(w => w.api?.split(' ') ?? [])), doors = new Set([...SRC('../shell/rooms.ts').matchAll(/\bto: ROUTES\.(\w+)/g)].map(m => m[1])), INSIDE: Record<string, string> = { tracks: 'listen', albums: 'listen', artists: 'listen' }
if (doors.size < 20) faults.push(`only ${doors.size} pages found in rooms.ts, this check must be mended`)
const lost = (works: typeof WORKS) => [...doors].filter(k => !(k in INSIDE) && !works.some(w => w.to === routes.get(k)))
for (const k of lost(WORKS)) faults.push(`the page "${k}" of rooms.ts is no function of works.ts`)
if (!lost(WORKS.filter(w => w.id !== 'books')).length) faults.push('a function that is left out is not noticed')
const NONE: Record<string, string> = { health: 'for the machine', metrics: 'for the machine', owner: 'the password of the owner', lastfm: 'not set up' }, ROUTER = path.join(here, '../../../backend/internal/api/routes.go')
if (fs.existsSync(ROUTER)) {
  const words = new Set([...fs.readFileSync(ROUTER, 'utf8').matchAll(/"(?:GET |POST |PUT |DELETE |PATCH )?\/(?:api\/)?([\w-]+)/g)].map(m => m[1]))
  if (words.size < 25) faults.push(`only ${words.size} addresses found in routes.go, this check must be mended`)
  for (const w of words) if (!asked.has(w) && !(w in NONE)) faults.push(`the server answers /${w}, and no function of works.ts asks for it`)
  for (const w of asked) if (!words.has(w) && !['forms', 'trace', 'agents'].includes(w)) faults.push(`works.ts asks for /${w}, which the server does not answer`)
}

// FE-A49: a block that is drawn and that trace/ or agents/ does not know cannot be examined or entered; one they know by another shape is examined wrong
const goTable = (f: string) => { const g = path.join(here, '../../..', f); return fs.existsSync(g) ? fs.readFileSync(g, 'utf8').replace(/\r/g, '').match(/var blocks = map[^\n]*\{\n([\s\S]*?)\n\}/)?.[1] ?? '' : null }
const look = goTable('trace/health.go'), into = goTable('agents/block.go')
if (look === null || into === null) console.log('note: trace/ or agents/ not found, FE-A49 is not held against them here')
else {
  const L = new Map([...look.matchAll(/^\s*"(\w+)":\s*(nil|\{[^}]*\})/gm)].map(m => [m[1], Object.fromEntries([...m[2].matchAll(/"([\w-]+)": (\d+)/g)].map(x => [x[1], +x[2]]))])), I = new Map([...into.matchAll(/^\s*"(\w+)":\s*"([^"]*)"/gm)].map(m => [m[1], m[2]]))
  const line = (x: object) => JSON.stringify(Object.entries(x).sort()), apart = (parts: Model['parts']) => {
    const o: string[] = [], ours = parts.filter(p => !['user', 'out', 'ags'].includes(p.id))
    for (const p of ours) {
      if (!L.has(p.id)) o.push(`trace/health.go does not know the block "${p.id}"`); else if (line(L.get(p.id)!) !== line(p.runs ?? {})) o.push(`trace/health.go "${p.id}" looks at ${line(L.get(p.id)!)}, the diagrams say ${line(p.runs ?? {})}`)
      const app = I.get(p.id)?.match(/\/([\w-]+)/)?.[1]; if (!I.has(p.id)) o.push(`agents/block.go does not know the block "${p.id}"`); else if (app ? !(app in (p.runs ?? {})) : !!p.runs) o.push(`agents/block.go "${p.id}" enters ${app ?? 'the machine'}, the diagrams say ${line(p.runs ?? {})}`)
    }
    for (const [n, m] of [['trace/health.go', L], ['agents/block.go', I]] as const) for (const k of m.keys()) if (!ours.some(p => p.id === k)) o.push(`${n} knows "${k}", which is no block`)
    return o
  }
  faults.push(...apart(MODEL.parts))
  if (apart(MODEL.parts.slice(0, -1)).length !== 2 || apart(MODEL.parts.map(p => p.id === 'web' ? { ...p, runs: { frontend: 2 } } : p)).length !== 1) faults.push('a block that differs in trace/ or agents/ is not noticed')
}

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
