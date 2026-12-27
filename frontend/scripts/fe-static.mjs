// Static gate: reads the source, needs no browser and no backend (about 2 s).
// Dockerfile.frontend runs it before `vite build`, so an image that breaks a rule cannot be built.
//
//   node scripts/fe-static.mjs            check (exit 1 on a violation)
//   node scripts/fe-static.mjs --write    lower the known debt after fixing some (never raises it)
//   node scripts/fe-static.mjs --root DIR check another frontend/ directory
//
// FE-S05  every var(--x) without a fallback is defined somewhere
// FE-I02  vi.json and en.json have the same keys, and every t('key') exists
// FE-I04  text shown to the user goes through t()  (existing debt: fe-static-known.json, may only shrink)
// FE-P10  an animation that never ends moves in steps(), so it redraws a few times a second, not 60
// FE-A20  a dialog is placed by ui/Sheet.css only (the middle of the window); a page never moves its own
// FE-A16  every issue of Nhật Báo in public/bao can be opened: files there, newest first, a lead photo, links to the source
// FE-P15  songs sound straight from their <audio>: no Web Audio graph in between
// FE-S06  no coloured stripe along one edge of a row, a card or the chosen item
// FE-A24  every look of the gallery has its css, its scene and its photograph; every look stands on a shelf; the licence of the scenes is there
// FE-P12  nginx.conf compresses JS and CSS
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const arg = n => { const i = process.argv.indexOf(n); return i < 0 ? null : process.argv[i + 1] }
const ROOT = path.resolve(arg('--root') ?? path.join(HERE, '..'))
const KNOWN = path.join(HERE, 'fe-static-known.json')
const ts = createRequire(process.env.TS_DIR ? path.join(process.env.TS_DIR, 'x.js') : import.meta.url)('typescript')

const read = f => fs.readFileSync(f, 'utf8').replace(/\r/g, '')
const files = fs.readdirSync(path.join(ROOT, 'src'), { recursive: true }).map(f => 'src/' + String(f).replaceAll('\\', '/'))
const css = files.filter(f => f.endsWith('.css')), code = files.filter(f => /\.tsx?$/.test(f) && !f.endsWith('.d.ts'))
const fails = []
const lineAt = (s, i) => s.slice(0, i).split('\n').length

// ── FE-S05 ──
const texts = new Map([...css, ...code].map(f => [f, read(path.join(ROOT, f)).replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '))]))
const defined = new Set()
for (const [f, s] of texts) for (const m of s.matchAll(f.endsWith('.css') ? /(--[\w-]+)\s*:/g : /['"`](--[\w-]+)['"`]/g)) defined.add(m[1])
for (const [f, s] of texts) for (const m of s.matchAll(/var\(\s*(--[\w-]+)\s*\)/g))
  if (!defined.has(m[1])) fails.push(`FE-S05 ${f}:${lineAt(s, m.index)} ${m[0]} is not defined anywhere: the whole declaration is dropped`)

// ── FE-P10 ── (a smooth endless loop redraws 60 times a second; whoever watches through a streamed screen gets every one)
for (const f of css) {
  const s = read(path.join(ROOT, f)).replace(/\/\*[\s\S]*?\*\//g, c => c.replace(/[^\n]/g, ' '))
  for (const m of s.matchAll(/animation(?:-iteration-count)?\s*:[^;}]*\binfinite\b[^;}]*/g))
    if (!/\bsteps\(/.test(m[0])) fails.push(`FE-P10 ${f}:${lineAt(s, m.index)} endless animation without steps(): give it an end, or steps() when it shows that something is running`)
}

// ── FE-A20 ── (two pages had pinned "their" sheet to the foot of the window: a password box at the bottom of a 2498 px screen)
const PLACED = new Set(['.rd-sheet.ui-sheet:not(.rd-toc)'])   // reading settings: the text above must stay visible while it changes
const sheets = new Set(['ui-sheet', ...code.flatMap(f => [...texts.get(f).matchAll(/<Sheet\b[^>]*?className="([^"]+)"/g)].flatMap(m => m[1].split(' ')))])
for (const f of css) if (f !== 'src/ui/Sheet.css') for (const m of texts.get(f).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
  const own = m[1].split(',').map(s => s.trim()).filter(s => !PLACED.has(s) && !/--pop(?!\))/.test(s) && [...sheets].some(c => new RegExp(`\\.${c}(?![\\w-])[^\\s>+~]*$`).test(s)))
  const move = m[2].match(/(?:^|[;\s])(top|bottom|left|right|inset|transform|translate)\s*:/)
  if (own.length && move) fails.push(`FE-A20 ${f}:${lineAt(texts.get(f), m.index + m[1].length)} "${own[0]}" sets ${move[1]}: a dialog stands in the middle of the window, ui/Sheet.css decides that`)
}

// ── FE-I02 + FE-I04 ──
const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => v && typeof v === 'object' ? flat(v, p + k + '.') : [p + k])
const [vi, en] = ['vi', 'en'].map(l => new Set(flat(JSON.parse(read(path.join(ROOT, `src/i18n/${l}.json`))))))
for (const k of vi) if (!en.has(k)) fails.push(`FE-I02 "${k}" is in vi.json but not in en.json`)
for (const k of en) if (!vi.has(k)) fails.push(`FE-I02 "${k}" is in en.json but not in vi.json`)
const hasKey = k => vi.has(k) || vi.has(k + '_one') || vi.has(k + '_other')

const TEXT_ATTRS = new Set(['placeholder', 'title', 'aria-label', 'alt', 'label'])
const TEXT_CALLS = new Set(['toast', 'confirm', 'prompt', 'alert'])
const isText = s => /\p{L}{2,}/u.test(s.replace(/&\w+;/g, ''))
const hard = {}, missing = {}
for (const f of code) {
  const src = ts.createSourceFile(f, read(path.join(ROOT, f)), ts.ScriptTarget.Latest, true, f.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
  const at = n => src.getLineAndCharacterOfPosition(n.getStart()).line + 1
  const add = (to, n, s) => (to[f] ??= []).push(`${at(n)}: ${s.trim().replace(/\s+/g, ' ').slice(0, 60)}`)
  // The strings an expression can show: 'a', cond ? 'a' : 'b', x || 'a', `a ${b}`
  const shown = e => {
    if (!e) return
    if (ts.isStringLiteralLike(e)) { if (isText(e.text)) add(hard, e, e.text) }
    else if (ts.isTemplateExpression(e)) { const s = [e.head, ...e.templateSpans.map(x => x.literal)].map(x => x.text).join(' '); if (isText(s)) add(hard, e, s) }
    else if (ts.isConditionalExpression(e)) { shown(e.whenTrue); shown(e.whenFalse) }
    else if (ts.isParenthesizedExpression(e)) shown(e.expression)
    else if (ts.isBinaryExpression(e)) {
      const op = e.operatorToken.kind
      if (op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.QuestionQuestionToken || op === ts.SyntaxKind.PlusToken) { shown(e.left); shown(e.right) }
      else if (op === ts.SyntaxKind.AmpersandAmpersandToken) shown(e.right)
    }
  }
  const visit = n => {
    if (ts.isJsxText(n)) { if (isText(n.text)) add(hard, n, n.text) }
    else if (ts.isJsxAttribute(n)) {
      if (TEXT_ATTRS.has(n.name.getText()) && n.initializer) shown(ts.isJsxExpression(n.initializer) ? n.initializer.expression : n.initializer)
    } else if (ts.isJsxExpression(n) && (ts.isJsxElement(n.parent) || ts.isJsxFragment(n.parent))) shown(n.expression)
    else if (ts.isCallExpression(n)) {
      const name = ts.isPropertyAccessExpression(n.expression) ? n.expression.name.text : n.expression.getText()
      if (TEXT_CALLS.has(name)) shown(n.arguments[0])
      if (name === 't' && n.arguments[0] && ts.isStringLiteralLike(n.arguments[0]) && !hasKey(n.arguments[0].text)) add(missing, n, n.arguments[0].text)
    }
    ts.forEachChild(n, visit)
  }
  visit(src)
}

const known = fs.existsSync(KNOWN) ? JSON.parse(read(KNOWN)) : null
const now = { hardcoded: hard, missingKeys: missing }
if (process.argv.includes('--write')) {
  const out = {}
  for (const [k, by] of Object.entries(now)) {
    out[k] = {}
    for (const f of Object.keys(by).sort()) { const n = known ? Math.min(by[f].length, known[k]?.[f] ?? 0) : by[f].length; if (n) out[k][f] = n }
  }
  fs.writeFileSync(KNOWN, JSON.stringify(out, null, 2) + '\n')
  Object.assign(known ?? {}, out)
}
const limits = process.argv.includes('--write') ? JSON.parse(read(KNOWN)) : known ?? {}
let debt = 0, cap = 0
for (const [k, rule, why] of [['hardcoded', 'FE-I04', 'hard-coded text (use t())'], ['missingKeys', 'FE-I02', "t() keys missing from vi.json/en.json"]]) {
  for (const [f, list] of Object.entries(now[k])) {
    const max = limits[k]?.[f] ?? 0
    debt += list.length
    if (list.length > max) fails.push(`${rule} ${f}: ${list.length} ${why}, allowed ${max}\n${list.map(s => `         ${f}:${s}`).join('\n')}`)
  }
  cap += Object.values(limits[k] ?? {}).reduce((a, b) => a + b, 0)
}

// ── FE-P15 ── (createMediaElementSource takes the sound of the element away for good; its 10 ms of reserve crack whenever the computer is busy)
for (const f of code) { const s = texts.get(f), at = s.indexOf('createMediaElementSource('); if (at >= 0) fails.push(`FE-P15 ${f}:${lineAt(s, at)} the song is led through a Web Audio graph. Listen to a copy (captureStream, trace/listen.ts) instead`) }

// ── FE-S06 ── (a chosen item says so with its whole surface; a stripe down one side of a rounded box is the mark of a template)
{
  // the only edges of 2 px and more that may stay: spines of drawn books, a chevron, and the line under a square tab of Windows
  const KEEP = [/\.hub-shelf (i|\.hub-book)$/, /\.tr-date::after$/, /\[data-theme="microsoft"\] \.room-tab\[aria-current="page"\]$/]
  const chosen = /aria-(current|selected|pressed|checked)|\.(is-|on\b|active\b|selected\b)|:checked/, wide = v => parseFloat(v) >= 2
  const looks = fs.existsSync(path.join(ROOT, 'public/looks')) ? fs.readdirSync(path.join(ROOT, 'public/looks')).filter(f => f.endsWith('.css')).map(f => 'public/looks/' + f) : []
  const seen = (f, s, sel, body, at) => {
    const stripe = []
    for (const [d, x, y, blur = '0'] of body.matchAll(/inset\s+(-?[\d.]+)(?:px)?\s+(-?[\d.]+)(?:px)?(?:\s+(-?[\d.]+)(?:px)?)?/g)) {
      const a = Math.abs(x), b = Math.abs(y); if (parseFloat(blur) > 1) continue   // a soft inner shadow is light, not a stripe
      if (a >= 2 && !b || b >= 2 && !a && chosen.test(sel)) stripe.push(d)
    }
    for (const [d, side, v] of body.matchAll(/border-(left|right|inline-start|inline-end|top|bottom)(?:-width)?\s*:\s*([^;}]*)/g))
      if (wide(v.match(/[\d.]+(?=px)/)?.[0] ?? '0') && (!/top|bottom/.test(side) || chosen.test(sel))) stripe.push(d)
    if (/::?(before|after)\s*$/.test(sel) && /(^|[;\s])width\s*:\s*[2-6](\.\d+)?px/.test(body) && /accent/.test(body) && /top\s*:|inset\s*:|height\s*:\s*100%/.test(body)) stripe.push('a narrow bar in the accent colour')
    if (stripe.length && !sel.split(',').every(q => KEEP.some(k => k.test(q.trim())))) fails.push(`FE-S06 ${f}:${lineAt(s, at)} ${sel.trim().slice(-70)}: "${stripe[0].trim()}" is a stripe along one edge. Use the whole surface, an even ring, or an icon with a word`)
  }
  for (const f of [...css, ...looks]) { const s = texts.get(f) ?? read(path.join(ROOT, f)); for (const m of s.matchAll(/([^{};]*)\{([^{}]*)\}/g)) seen(f, s, m[1].trim(), m[2], m.index + m[0].indexOf('{')) }
  for (const f of code) { const s = texts.get(f); for (const m of s.matchAll(/border(Left|Right|InlineStart|InlineEnd)(Width)?\s*:\s*(['"`]?)([\d.]+)/g)) if (wide(m[4])) fails.push(`FE-S06 ${f}:${lineAt(s, m.index)} ${m[0]}: a stripe along one edge`) }
}

// ── FE-A24 ── (a look without its files is a card that does nothing)
{
  const at = f => path.join(ROOT, f), has = f => fs.existsSync(at(f)), bad = m => fails.push(`FE-A24 ${m}`)
  const keys = [...read(at('src/gallery.gen.ts')).matchAll(/^ {2}\['(g-\w+)'/gm)].map(m => m[1]), old = read(at('src/theme.ts')).match(/THEMES: Theme\[\] = \[([^\]]+)\]/)[1].match(/[\w-]+/g)
  for (const k of keys) if (!has(`public/looks/${k}.css`)) bad(`public/looks/${k}.css is missing: run scripts/gallery/build.mjs`)
    else for (const [, u] of read(at(`public/looks/${k}.css`)).matchAll(/url\("?(\/[^")]+)/g)) if (!has('public' + u)) bad(`${k}.css asks for ${u}, which is not in public/`)
  for (const k of [...old, ...keys]) if (!has(`public/looks/t/${k}.webp`)) bad(`no photograph of ${k}: run scripts/gallery/thumbs.mjs`)
  // 26/12/2026: Steampunk showed the photograph of Liquid Chrome
  const shot = new Map(); for (const k of [...old, ...keys]) if (has(`public/looks/t/${k}.webp`)) { const h = fs.readFileSync(path.join(ROOT, `public/looks/t/${k}.webp`), 'base64'); if (shot.has(h)) bad(`${k} shows the photograph of ${shot.get(h)}: run scripts/gallery/thumbs.mjs ${k}`); shot.set(h, k) }
  // 26/12/2026: the photograph was right on the server, and the old one was still shown for a day: a file drawn anew needs a new address
  for (const f of code) if (!/\.check\.ts$/.test(f)) for (const m of texts.get(f).matchAll(/[`'"]\/looks\/[^`'"\n]*[`'"]/g)) if (!m[0].includes('?v=')) bad(`${f}:${lineAt(texts.get(f), m.index)} ${m[0]}: an address without the print of the file, use lookShot, roomPic, roomActs or roomFace of theme.ts`)
  for (const k of [...old, ...keys]) if (!has(`public/looks/room/${k}.webp`)) fails.push(`FE-A30 ${k} has no room of its own: a line in scripts/room-art/rooms.mjs, then scripts/room-art/rooms.sh ${k}`)
  // 27/12/2026, "cái cũ đẹp bao nhiêu, tôi chỉ muốn chèn cái ảnh bìa vào tâm nhỏ đó thôi": a cover on the record was asked for, and the gramophone was drawn anew in all 145 houses
  const liked = new Map([...read(at('scripts/room-art/rooms.lock')).matchAll(/^([0-9a-f]{16}) ([\w-]+)/gm)].map(m => [m[2], m[1]]))
  for (const k of [...old, ...keys]) if (has(`public/looks/room/${k}.webp`)) { const p = crypto.createHash('sha256').update(fs.readFileSync(at(`public/looks/room/${k}.webp`))).digest('hex').slice(0, 16); if (liked.get(k) !== p) fails.push(`FE-A30 ${k}: ${liked.has(k) ? 'the picture of the room is not the one the owner liked. Asked for one thing? Then change that thing alone; the owner asked for another house? Then' : 'a new look:'} write it in scripts/room-art/rooms.lock (${p} ${k})`) }
  const frames = fs.readFileSync(path.join(ROOT, 'src/pages/hub/frames.gen.ts'), 'utf8')
  const films = [...frames.matchAll(/^ {2}(\w+): \[/gm)].map(m => m[1])
  for (const k of [...old, ...keys]) { const gone = [...films, 'tune', 'disc'].filter(n => !has(`public/looks/acts/${k}/${n}.webp`)); if (gone.length || !frames.includes(`'${k}': [`)) fails.push(`FE-A36 ${k}: no frames of ${gone.join(', ') || 'its book'}: run scripts/room-art/acts.sh ${k}`) }
  const views = [...read(at('src/pages/hub/moods.gen.ts')).matchAll(/^ {2}'([\w-]+)': \[/gm)].map(m => m[1])
  for (const k of [...old, ...keys]) { const gone = views.filter(n => !has(`public/looks/moods/${k}/${n}.webp`)); if (gone.length) fails.push(`FE-A39 ${k}: no view of ${gone.join(', ')}: run scripts/room-art/moods.sh ${k}`) }
  // 26/12/2026, "dùng asset khác lạc quẻ": the things of the room and what is seen in its window move as frames of the room itself, nothing is drawn over it by hand
  for (const [f, rule] of [['src/pages/hub/Acts.tsx', 'FE-A36'], ['src/pages/hub/Moods.tsx', 'FE-A39']]) { const t = read(at(f)).replace(/<clipPath\b[\s\S]*?<\/clipPath>/g, m => m.replace(/</g, ' ')) /* a clip only cuts a picture, it draws nothing */; for (const m of t.matchAll(/<(path|circle|rect|ellipse|line|polygon|polyline|text|use)\b/g)) fails.push(`${rule} ${f}:${lineAt(t, m.index)} <${m[1]}>: a shape drawn over the room. Draw it with the room in scripts/room-art/room.cpp, act("<name>") or mood("<sound>"), and add its frames to acts.py or moods.py`)
    for (const m of read(at(f.replace('.tsx', '.css'))).matchAll(/\b(fill|stroke|background|color)\s*:/g)) fails.push(`${rule} ${f.replace('.tsx', '.css')}: ${m[1]}: the colours of what moves come from its frames`) }
  if (!/Permission is hereby granted/.test(has('public/looks/LICENSE-fragma-ui.txt') ? read(at('public/looks/LICENSE-fragma-ui.txt')) : '')) bad('public/looks/LICENSE-fragma-ui.txt must stay beside the scenes (MIT)')
}

// ── FE-A31 ── (theme.ts fetches all of a look, then changes the screen once; a second place that puts a look on or picks a picture by look would change half of it)
for (const f of code) {
  if (/(^|\/)src\/theme\.ts$/.test(f)) continue
  const s = texts.get(f)
  for (const m of s.matchAll(/(set|remove)Attribute\(\s*['"`]data-theme|dataset\.theme\s*=(?!=)|delete [\w.]*dataset\.theme/g)) fails.push(`FE-A31 ${f}:${lineAt(s, m.index)} ${m[0]}: only src/theme.ts puts a look on, once all its pictures are there. Call setTheme(), wearLook() or takeBack()`)
  for (const m of s.matchAll(/['"`]\/looks\/(?!t\/)[^'"`]*\$\{/g)) fails.push(`FE-A31 ${f}:${lineAt(s, m.index)} ${m[0]}: a picture that changes with the look comes from a function in src/theme.ts (like houseOf) and is fetched in ready(), or it arrives after the background`)
}

// ── FE-A33 ── (a card without a thing in the room lights nothing)
{
  const doors = [...fs.readFileSync(path.join(ROOT, 'src/shell/rooms.ts'), 'utf8').matchAll(/\{ key: '(\w+)',\s+to: [^\n]*wears:/g)].map(m => m[1]), things = fs.readFileSync(path.join(ROOT, 'src/pages/hub/things.gen.ts'), 'utf8')
  if (!doors.length) fails.push('FE-A33 src/shell/rooms.ts: no doors found, this check must be mended')
  for (const f of fs.readdirSync(path.join(ROOT, 'public/looks/room')).filter(f => f.endsWith('.webp'))) if (!things.includes(`'${f.slice(0, -5)}': '`)) fails.push(`FE-A33 the look "${f.slice(0, -5)}" has no outlines of its own room. Run scripts/room-art/things.sh`)
  for (const d of doors) if (!things.includes(`\n  ${d}: {`)) fails.push(`FE-A33 src/shell/rooms.ts "${d}": no thing of the room stands for this card. Give it one in scripts/room-art/room.cpp (TAG) and things.mjs (KEYS), then run scripts/room-art/things.sh`)
}

// ── FE-A29 ── (a look that colours the drawings on the cards colours the picture of an added card too, or that card falls out of the look)
{
  const dir = path.join(ROOT, 'src'), sheets = [...fs.readdirSync(path.join(dir, 'styles')).filter(f => f.endsWith('.css')).map(f => path.join(dir, 'styles', f)), ...fs.readdirSync(path.join(ROOT, 'public/looks')).filter(f => f.endsWith('.css')).map(f => path.join(ROOT, 'public/looks', f))]
  for (const f of sheets) { const s = fs.readFileSync(f, 'utf8'); for (const m of s.matchAll(/:is\(([^)]*\.door-ai[^)]*\.door-top[^)]*)\) \.hub-art/g)) if (!m[1].includes('.link-tile')) fails.push(`FE-A29 ${path.relative(ROOT, f)}:${s.slice(0, m.index).split('\n').length} the look colours the drawings but not the added cards: put .link-tile in this list (for a look of the gallery in scripts/gallery/build.mjs)`) }
}

// ── FE-A27 ── (the morning chooser reads this list: a look that is not in it is never the look of the day)
{
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts/looks-list.mjs'), '--check'], { encoding: 'utf8' })
  if (r.status) fails.push('FE-A27 ' + (r.stdout.trim() || r.stderr.trim().slice(0, 300)))
}

// ── FE-A16 ── (an issue that is half there would show as an empty paper, or as a story without its photo)
{
  const BAO = path.join(ROOT, 'public/bao'), json = f => { try { return JSON.parse(read(path.join(BAO, f))) } catch { return null } }
  const bad = m => fails.push(`FE-A16 public/bao: ${m}`)
  const photo = (p, where) => {
    const f = path.join(BAO, 'img', p.src)
    if (!fs.existsSync(f)) bad(`${where}: photo ${p.src} is missing`)
    else if (fs.statSync(f).size > 80_000) bad(`${where}: photo ${p.src} is ${Math.round(fs.statSync(f).size / 1024)} KB, allowed 80`)
    if (!p.w || !p.h || !p.alt) bad(`${where}: photo ${p.src} has no size or no description`)
  }
  const index = json('index.json') ?? []
  if (!index.length) bad('no issue in index.json')
  index.forEach((i, n) => {
    if (n && i.date >= index[n - 1].date) bad(`${i.date} is not in order (newest first, each day once)`)
    const issue = json(`${i.date}.json`)
    if (!issue?.news?.length || issue.date !== i.date) return bad(`${i.date}.json is missing or has no news`)
    if (!fs.existsSync(path.join(BAO, `${i.date}.md`))) bad(`${i.date}.md (for agents) is missing`)
    if (n === 0 && !i.lead?.photo) bad(`${i.date}: the newest issue has no lead photo, so the paper opens without a picture`)
    if (i.lead?.photo) photo(i.lead.photo, i.date)
    for (const s of [...issue.news, ...issue.reports.flatMap(r => r.ev)]) if (!/^https:\/\//.test(s.url ?? '')) bad(`${i.date}: "${s.title ?? s.text}" has no link to its source`)
    for (const s of issue.news) { if (!s.title || !s.sum || !s.src) bad(`${i.date}: story ${s.id} is not complete`); if (s.photo) photo(s.photo, i.date) }
    for (const r of issue.reports) { if (!r.ev.length) bad(`${i.date}: report "${r.text}" has no source`); if (r.visual?.photo) photo(r.visual.photo, i.date) }
  })
}

// ── FE-D10 ── a part of the paper that no morning job renews stands still without anybody noticing (the reports did, for three days)
{
  const JOB = { news: 'news-digest.py', reports: 'reports-digest.py', trending: 'trending-day.sh', arxiv: 'papers-digest.py', top: 'papers-digest.py' }, jobs = [...read(path.join(HERE, 'papers-schedule.sh')).matchAll(/^ExecStart=.*\/([\w-]+\.(?:py|sh))/gm)].map(m => m[1])
  for (const [, part] of read(path.join(ROOT, 'src/routes.ts')).matchAll(/'\/explore\/(\w+)',/g)) if (!jobs.includes(JOB[part])) fails.push(`FE-D10 /explore/${part} is a part of the paper, but papers-schedule.sh runs nothing that renews it`)
}

// ── FE-P12 ── (nginx.conf sits next to frontend/)
const nginx = path.join(ROOT, '..', 'nginx.conf')
if (fs.existsSync(nginx)) {
  const s = read(nginx).replace(/#.*/g, ''), types = s.match(/gzip_types([^;]*);/)?.[1] ?? ''
  if (!/\bgzip\s+on\s*;/.test(s) || !/javascript/.test(types) || !/text\/css/.test(types)) fails.push('FE-P12 nginx.conf does not gzip JavaScript and CSS')
  // ── FE-A22 ── a topic the page offers and nginx does not know is a tab that can only fail
  const list = x => x.split(/[|,\s']+/).filter(Boolean).sort().join(' '), page = list(read(path.join(ROOT, 'src/paper/feeds.ts')).match(/TOPICS = \[([^\]]*)\]/)?.[1] ?? '')
  const route = list(s.match(/\?<feed_topic>([^)]*)\)/)?.[1] ?? ''), query = list([...(s.match(/map \$feed_topic[^{]*{([^}]*)}/)?.[1] ?? '').matchAll(/^\s*(\w+)\s+"/gm)].map(m => m[1]).join(' '))
  if (!page || page !== route || page !== query) fails.push(`FE-A22 the arXiv topics differ: feeds.ts [${page}], nginx.conf location [${route}], nginx.conf map [${query}]`)
} else console.log('note: nginx.conf not found, FE-P12 and FE-A22 not checked here')

// ── FE-A49 ── (a block that is drawn and that trace/ or agents/ does not know cannot be examined or entered; one they know by another shape is examined wrong)
{
  const { PARTS } = await import(new URL('../src/diagrams/model.ts', import.meta.url)), go = f => { const g = path.join(ROOT, '..', f); return fs.existsSync(g) ? read(g).match(/var blocks = map[^\n]*\{\n([\s\S]*?)\n\}/)?.[1] ?? '' : null }
  const look = go('trace/health.go'), into = go('agents/block.go'), ours = PARTS.filter(p => !['user', 'out', 'ags'].includes(p.id)), line = x => JSON.stringify(Object.entries(x).sort())
  if (look === null || into === null) console.log('note: trace/ or agents/ not found, FE-A49 not held against them here')
  else {
    const L = new Map([...look.matchAll(/^\s*"(\w+)":\s*(nil|\{[^}]*\})/gm)].map(m => [m[1], m[2] === 'nil' ? {} : Object.fromEntries([...m[2].matchAll(/"([\w-]+)": (\d+)/g)].map(x => [x[1], +x[2]]))])), I = new Map([...into.matchAll(/^\s*"(\w+)":\s*"([^"]*)"/gm)].map(m => [m[1], m[2]]))
    for (const p of ours) {
      if (!L.has(p.id)) fails.push(`FE-A49 trace/health.go does not know the block "${p.id}" of src/diagrams/model.ts`); else if (line(L.get(p.id)) !== line(p.runs ?? {})) fails.push(`FE-A49 trace/health.go "${p.id}" looks at ${line(L.get(p.id))}, the diagrams say ${line(p.runs ?? {})}`)
      if (!I.has(p.id)) fails.push(`FE-A49 agents/block.go does not know the block "${p.id}" of src/diagrams/model.ts`); else { const app = I.get(p.id).match(/\/([\w-]+)/)?.[1]; if (app ? !(app in (p.runs ?? {})) : !!p.runs) fails.push(`FE-A49 agents/block.go "${p.id}" enters ${app ?? 'the machine'}, the diagrams say ${line(p.runs ?? {})}`) }
    }
    for (const [n, m] of [['trace/health.go', L], ['agents/block.go', I]]) for (const k of m.keys()) if (!ours.some(p => p.id === k)) fails.push(`FE-A49 ${n} knows "${k}", which is no block of the diagrams`)
  }
}

if (debt < cap) console.log(`Known text debt went down (${cap} -> ${debt}). Run with --write to lock it in.`)
if (fails.length) { console.log(fails.map(f => 'FAIL ' + f).join('\n')); console.log(`\nfe-static: ${fails.length} violation(s)`); process.exit(1) }
console.log(`fe-static: PASS (${files.length} files, ${debt} known text items left)`)
