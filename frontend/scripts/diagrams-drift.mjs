// Do the diagrams of /system/diagrams still say what runs? Reads only, changes nothing.   node scripts/diagrams-drift.mjs [--json]
// One line per difference, each with a sign and a name that stay the same from run to run:
//   (what the owner said to leave out stands in src/diagrams/left-out.json, by its whole line: it comes back only when it changes)
//   +  runs, but is in no picture        -  is in a picture, but does not run        ~  is in both, one fact differs (picture > house)
// The last line is a print of the differences: the same print as last time means nothing new to decide. What passes by itself (a copy that is restarting) is not a difference.
// Machines are told apart by what stands on them (the store, its spare), so no name of a machine is written here or in the answer. Exit: 0 the same, 1 differs, 2 could not see.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { MODEL } from '../src/diagrams/model.ts'

const NOT_DRAWN = { headlamp: 'a tool for whoever repairs the machine', 'postgres-monitor': 'its work is done by postgres-failover', 'postgres-migrate': 'ran once' }   // as in diagrams.check.ts
/** What the house says, and what the picture says, in one shape: only facts that a picture shows. */
export function compare(house, model = MODEL) {
  const out = [], drawn = new Map(model.parts.flatMap(p => Object.entries(p.runs ?? {}).map(([name, n]) => [name, { n, p }]))), of = name => drawn.get(name)?.p.id
  for (const [name, h] of house.apps) {
    const d = drawn.get(name)
    if (!d) { if (!(name in NOT_DRAWN)) out.push({ sign: '+', what: name, now: h.n ? `${h.n} running` : 'switched off' }); continue }
    if (h.n !== d.n) out.push({ sign: '~', what: `${name} copies`, was: d.n, now: h.n })
    const at = h.at.filter(a => a !== d.p.home && a !== d.p.also); if (at.length) out.push({ sign: '~', what: `${name} machine`, was: d.p.home, now: [...new Set(h.at)].sort().join('+') })
  }
  for (const [name, d] of drawn) if (!house.apps.has(name)) out.push({ sign: '-', what: name, was: d.n })
  for (const [a, b] of house.lines) { const x = of(a), y = of(b); if (x && y && x !== y && !model.links.some(l => l[0] === x && l[1] === y)) out.push(model.links.some(l => l[0] === y && l[1] === x) ? { sign: '~', what: `line ${y}-${x} direction`, was: 'one way', now: 'both ways' } : { sign: '+', what: `line ${x} > ${y}` }) }
  return out.sort((a, b) => (a.sign + a.what).localeCompare(b.sign + b.what))
}
const say = x => `${x.sign} ${x.what}${x.was !== undefined && x.now !== undefined ? ` ${x.was} > ${x.now}` : x.now ? ` (${x.now})` : ''}`
/** Without what was decided before. */
export const open = (list, left) => list.filter(x => !left.some(l => l.line === say(x)))
export const text = (list, seen) => [list.length ? `diagrams: ${list.length} differ, ${seen} seen` : `diagrams: the same, ${seen} seen`, ...list.map(say), `print ${print(list)}`].join('\n')
const print = list => { let h = 5381; for (const c of JSON.stringify(list)) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return h.toString(36) }

function look() {
  const get = what => JSON.parse(execFileSync('kubectl', ['-n', 'cozyroom-k8s', '--request-timeout=20s', 'get', what, '-o', 'json'], { encoding: 'utf8', maxBuffer: 64e6 })).items
  const apps = new Map(), lines = [], sets = get('deploy,sts,cronjob'), pods = get('pods'), names = new Set(sets.map(s => s.metadata.name)), on = new Map()
  for (const p of pods) { const name = p.metadata.labels?.app ?? p.metadata.labels?.['app.kubernetes.io/name']; if (p.spec.nodeName && p.status.phase === 'Running') on.set(name, [...on.get(name) ?? [], p.spec.nodeName]) }
  const main = on.get('postgres')?.[0], side = on.get('postgres-standby')?.[0]; if (!main || !side) throw new Error('the store or its spare does not run: the machines cannot be told apart')
  for (const s of sets) {
    const name = s.metadata.name, spec = (s.spec.template ?? s.spec.jobTemplate.spec.template).spec
    apps.set(name, { n: s.kind === 'CronJob' ? s.spec.suspend ? 0 : 1 : s.spec.replicas ?? 1, at: (on.get(name) ?? []).map(n => n === main ? 'main' : n === side ? 'side' : 'another') })
    for (const c of spec.containers) for (const e of c.env ?? []) { const host = e.value?.match(/^\w+:\/\/(?:[^@/]*@)?([\w-]+)/)?.[1]; if (host && host !== name && names.has(host)) lines.push([name, host]) }   // the name of the host only, never the value
  }
  return { apps, lines }
}
if (process.argv[1] === import.meta.filename) try {
  const left = JSON.parse(fs.readFileSync(new URL('../src/diagrams/left-out.json', import.meta.url), 'utf8')), house = look(), list = open(compare(house), left); console.log(process.argv.includes('--json') ? JSON.stringify({ print: print(list), list }) : text(list, `${house.apps.size} services`)); process.exitCode = list.length ? 1 : 0
} catch (e) { console.log(`diagrams: could not see (${String(e.message).split('\n')[0].slice(0, 120)})`); process.exitCode = 2 }
