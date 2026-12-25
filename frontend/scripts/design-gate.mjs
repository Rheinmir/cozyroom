// Design gate: a UI proposal may ask for approval only after different layouts were compared on the
// same data. Reason (23/12/2026): the first and only idea was sent for approval as if it were the best one.
//
//   node frontend/scripts/design-gate.mjs frontend/prototypes/<name>
//
// The folder holds one *.html per variant (index.html = the comparison page, not a variant). Each variant
// marks a claim/heading with data-claim="<id>" and every piece of content that backs it with data-ev="<id>".
// Fails when: fewer than 3 variants; two variants are the same layout in other colours; different content;
// sideways scroll; text running out of its box; text under 4.5:1 (3 themes); a phone target under 44 px; a page error.
// Writes measure.json: the numbers to choose by, tied to the exact files by hash. Exit 0 pass, 1 fail, 2 cannot run.
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

const dir = path.resolve(process.argv[2] ?? '.')
const files = fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => f.endsWith('.html') && f !== 'index.html').sort() : []
const fails = []
if (files.length < 3) {
  console.log(`FAIL  ${files.length} variant(s) in ${dir}, need at least 3 different layouts.\n      Fix: draw other STRUCTURES from the same data (not other colours), run this again, then ask for approval with the numbers.`)
  process.exit(1)
}
let chromium
for (const from of [import.meta.url, path.join(process.env.PW_DIR || '/home/olive/pw973', 'x.js')]) {
  try { ({ chromium } = createRequire(from)('playwright')); break } catch { /* next */ }
}
if (!chromium) { console.error('design-gate: playwright not found'); process.exit(2) }
const exe = '/home/olive/.local/bin/chromium'
const browser = await chromium.launch(fs.existsSync(exe) ? { executablePath: exe } : {})

const SIZES = { laptop: [1366, 768], wide: [1920, 1080], phone: [390, 844] }
const probe = phone => {
  const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && (!e.checkVisibility || e.checkVisibility()) }
  const box = e => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top + scrollY), Math.round(r.width), Math.round(r.height)] }
  const claims = [...document.querySelectorAll('[data-claim]')], evs = [...document.querySelectorAll('[data-ev]')]
  const inFirst = e => vis(e) && e.getBoundingClientRect().bottom <= innerHeight
  const head = c => c.querySelector('h1,h2,h3,h4') ?? c
  // how far the eye travels from a claim to the first thing that backs it
  const dist = claims.map(c => { const h = head(c).getBoundingClientRect(); const d = evs.filter(e => e.dataset.ev === c.dataset.claim && vis(e)).map(e => { const r = e.getBoundingClientRect(); return Math.hypot(Math.max(0, r.left - h.right, h.left - r.right), Math.max(0, r.top - h.bottom, h.top - r.bottom)) }); return d.length ? Math.min(...d) : null })
  const lum = ([r, g, b]) => { const f = v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b) }
  const rgb = s => (s.match(/[\d.]+/g) ?? []).map(Number)
  const low = []
  const walk = document.createTreeWalker(document.querySelector('main') ?? document.body, NodeFilter.SHOW_TEXT)
  while (walk.nextNode()) {
    const e = walk.currentNode.parentElement
    if (!walk.currentNode.textContent.trim() || !vis(e)) continue
    let b = e, bg = [0, 0, 0, 0]; while (b) { bg = rgb(getComputedStyle(b).backgroundColor); if (bg.length === 3 || bg[3] === 1) break; b = b.parentElement }
    const a = lum(rgb(getComputedStyle(e).color)), z = lum(bg), k = (Math.max(a, z) + .05) / (Math.min(a, z) + .05)
    if (k < 4.5) low.push(`"${walk.currentNode.textContent.trim().slice(0, 30)}" ${k.toFixed(2)}:1`)
  }
  // text wider than its own box: it runs over its neighbour ("~50%" over the next column, 23/12/2026)
  const spill = [...document.querySelectorAll('main *')].filter(e => vis(e) && !e.closest('svg') && e.textContent.trim() && getComputedStyle(e).display !== 'inline' && getComputedStyle(e).overflowX === 'visible' && e.scrollWidth > e.clientWidth + 1).map(e => `"${e.textContent.trim().slice(0, 24)}" ${e.scrollWidth}px in ${e.clientWidth}px`)
  const small = phone ? [...document.querySelectorAll('main a, main button, main summary')].filter(vis).filter(e => { const r = e.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5 }).map(e => `${e.className || e.tagName} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`) : []
  // pictures and charts (data-visual="<claim id>"): a claim needs its proof to be SEEN, not only read (23/12/2026)
  const visuals = [...document.querySelectorAll('[data-visual]')]
  const vdist = claims.map(c => { const h = head(c).getBoundingClientRect(), v = visuals.find(x => x.dataset.visual === c.dataset.claim); if (!v) return null; const r = v.getBoundingClientRect(); return Math.hypot(Math.max(0, r.left - h.right, h.left - r.right), Math.max(0, r.top - h.bottom, h.top - r.bottom)) }).filter(d => d !== null)
  const badImg = [...document.querySelectorAll('main img')].filter(i => !i.naturalWidth || !i.alt.trim() || (!/\.svg$/.test(i.getAttribute('src')) && i.getBoundingClientRect().width > i.naturalWidth * 1.35)).map(i => i.getAttribute('src'))
  return {
    visuals: visuals.length, visualsFirst: visuals.filter(inFirst).length, visualGap: vdist.length ? Math.round(vdist.reduce((a, b) => a + b, 0) / vdist.length) : null, badImg,
    claims: claims.length, evidence: evs.length, text: [...new Set(evs.map(e => e.getAttribute('href')))].sort().join(' '),
    claimsFirst: claims.filter(c => inFirst(head(c))).length, evidenceFirst: evs.filter(inFirst).length, hidden: evs.filter(e => !vis(e)).length,
    screens: +(document.documentElement.scrollHeight / innerHeight).toFixed(1),
    gap: dist.some(d => d === null) ? null : Math.round(dist.reduce((a, b) => a + b, 0) / (dist.length || 1)),
    overflow: document.documentElement.scrollWidth - innerWidth, low, small, spill, layout: [...claims, ...evs].map(box),
  }
}
const out = {}
await Promise.all(files.map(async f => {
  const row = out[f] = { sha: createHash('sha256').update(fs.readFileSync(path.join(dir, f))).digest('hex').slice(0, 16) }
  const url = pathToFileURL(path.join(dir, f)).href
  for (const [name, [width, height]] of Object.entries(SIZES)) {
    const p = await browser.newPage({ viewport: { width, height } })
    p.on('pageerror', e => fails.push(`${f}: page error ${e.message}`))
    await p.goto(url); const m = row[name] = await p.evaluate(probe, name === 'phone')
    if (m.overflow > 0) fails.push(`${f} ${name}: scrolls sideways by ${m.overflow}px`)
    if (m.spill.length) fails.push(`${f} ${name}: text runs out of its box (${m.spill[0]})`)
    if (m.badImg.length) fails.push(`${f} ${name}: picture missing, blurred or without alt text (${m.badImg[0]})`)
    if (m.small.length) fails.push(`${f}: ${m.small.length} phone targets under 44px (${m.small.slice(0, 3).join(', ')})`)
    if (!m.claims || !m.evidence) fails.push(`${f}: no data-claim / data-ev marks, nothing to compare`)
    await p.close()
  }
  for (const theme of ['dark', 'light', 'warm']) {
    const p = await browser.newPage({ viewport: { width: 1366, height: 768 } }); await p.goto(`${url}?theme=${theme}`)
    const m = await p.evaluate(probe, false); if (m.low.length) fails.push(`${f} ${theme}: ${m.low.length} texts under 4.5:1 (${m.low[0]})`); await p.close()
  }
}))
await browser.close()
for (const f of files) if (out[f].laptop.text !== out[files[0]].laptop.text) fails.push(`${f}: shows other content than ${files[0]}; compare layouts on the same data`)
for (let i = 0; i < files.length; i++) for (let j = i + 1; j < files.length; j++) {
  const a = out[files[i]].laptop.layout, b = out[files[j]].laptop.layout
  const seen = a.map((r, k) => [r, b[k]]).filter(([r, s]) => r[2] || s?.[2])   // boxes hidden in both say nothing about the layout
  const same = seen.filter(([r, s]) => s && r.every((v, n) => Math.abs(v - s[n]) <= 24)).length / Math.max(seen.length, 1)
  if (same > .7) fails.push(`${files[i]} and ${files[j]}: ${Math.round(same * 100)}% of the boxes sit in the same place. That is one layout in two paints, not two designs`)
}
const pad = (s, n) => String(s).padEnd(n)
console.log(pad('variant', 24) + ['laptop', 'wide', 'phone'].map(s => pad(`${s}: claims·evidence on screen 1`, 40)).join('') + 'pages L/P  hidden  claim→evidence px  pictures on screen 1 L/W/P  claim→picture px')
for (const f of files) { const r = out[f]; console.log(pad(f, 24) + ['laptop', 'wide', 'phone'].map(s => pad(`${r[s].claimsFirst}/${r[s].claims} · ${r[s].evidenceFirst}/${r[s].evidence}`, 40)).join('') + pad(`${r.laptop.screens}/${r.phone.screens}`, 11) + pad(r.laptop.hidden, 8) + pad(r.laptop.gap ?? 'hidden', 19) + (r.laptop.visuals ? pad(`${r.laptop.visualsFirst}/${r.wide.visualsFirst}/${r.phone.visualsFirst} of ${r.laptop.visuals}`, 28) + r.laptop.visualGap : 'none')) }
for (const r of Object.values(out)) for (const s of Object.keys(SIZES)) { delete r[s].layout; delete r[s].text; delete r[s].low; delete r[s].small; delete r[s].spill; delete r[s].badImg }
fs.writeFileSync(path.join(dir, 'measure.json'), JSON.stringify({ pass: !fails.length, variants: out }, null, 1) + '\n')
fails.forEach(f => console.log('FAIL  ' + f))
console.log(fails.length ? `design-gate: FAIL (${fails.length})` : `design-gate: PASS, ${files.length} variants compared`)
process.exit(fails.length ? 1 : 0)
