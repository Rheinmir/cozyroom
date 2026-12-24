// Biểu mẫu from end to end: the real service (its own container, its own empty folder), the built app, a real browser.
//   node frontend/scripts/forms-e2e.mjs [--dist DIR] [--image cozyroom-forms:tag] [--shots DIR]
// Never touches production: the service answers on this machine only and its folder is thrown away.
import { execFileSync as sh } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url)), arg = (n, d) => { const i = process.argv.indexOf(n); return i < 0 ? d : process.argv[i + 1] }
const DIST = path.resolve(arg('--dist', path.join(HERE, '../../backend/dist'))), IMAGE = arg('--image', '100.88.197.64:5000/cozyroom-forms:next'), SHOTS = arg('--shots')
let chromium
for (const from of [import.meta.url, path.join(process.env.PW_DIR || '/home/olive/pw973', 'x.js')]) try { ({ chromium } = createRequire(from)('playwright')); break } catch { /* next */ }
if (!chromium || !fs.existsSync(path.join(DIST, 'index.html'))) { console.error('forms-e2e: needs playwright and a build'); process.exit(2) }

const PORT = 20000 + process.pid % 9000, SPORT = PORT + 10000, BASE = `http://127.0.0.1:${PORT}`, API = `http://127.0.0.1:${SPORT}/api/forms`, PW = 'e2e', NAME = `forms-e2e-${process.pid}`
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'forms-e2e-'))
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.html': 'text/html', '.webp': 'image/webp' }
const web = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0])
  if (/^\/api\/(v1\/)?forms(\/|$)/.test(u)) {
    const p = http.request({ host: '127.0.0.1', port: SPORT, method: q.method, path: q.url.replace('/api/v1/', '/api/'), headers: q.headers }, a => { r.writeHead(a.statusCode, a.headers); a.pipe(r) })
    p.on('error', () => { r.statusCode = 502; r.end() }); q.pipe(p); return
  }
  if (/^\/(api|media|feeds)\//.test(u)) { r.statusCode = 503; return r.end('{}') }   // everything else of the house is away: forms must not need it
  const f = path.join(DIST, u), here = u !== '/' && f.startsWith(DIST) && fs.existsSync(f) && fs.statSync(f).isFile() ? f : path.join(DIST, 'index.html')
  r.setHeader('content-type', TYPES[path.extname(here)] ?? 'application/octet-stream'); fs.createReadStream(here).pipe(r)
})
await new Promise(ok => web.listen(PORT, '127.0.0.1', ok))
sh('docker', ['run', '-d', '--name', NAME, '--network', 'host', '--read-only', '--tmpfs', '/tmp:size=256m', '--memory', '512m', '-u', String(process.getuid()), '-e', `COZYROOM_OWNER_PASSWORD=${PW}`, '-e', `FORMS_ADDR=127.0.0.1:${SPORT}`, '-e', `FORMS_APP=${BASE}`, '-v', `${DATA}:/data`, IMAGE])
const browser = await chromium.launch({ executablePath: ['/home/olive/.local/bin/chromium', '/usr/bin/chromium'].find(fs.existsSync) })
const done = async code => { await browser.close(); try { sh('docker', ['rm', '-f', NAME]) } catch { /* gone */ } web.close(); web.closeAllConnections(); fs.rmSync(DATA, { recursive: true, force: true }); process.exit(code) }
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => done(2))
for (let i = 0; i < 60; i++) { if (await fetch(API + '/health').then(r => r.ok, () => false)) break; await new Promise(r => setTimeout(r, 100)) }

const owner = async (p, method = 'GET', body) => { const r = await fetch(API + p, { method, headers: { 'X-Owner-Password': PW, 'content-type': 'application/json' }, body: body && JSON.stringify(body) }); if (!r.ok) throw Error(`${method} ${p}: ${r.status} ${await r.text()}`); return /json/.test(r.headers.get('content-type')) ? r.json() : Buffer.from(await r.arrayBuffer()) }
const KINDS = [
  { type: 'section', title: 'Về bạn' }, { type: 'short', title: 'Tên', need: true }, { type: 'email', title: 'Email' }, { type: 'phone', title: 'Điện thoại' }, { type: 'number', title: 'Mấy người', min: 0, maxv: 5 }, { type: 'link', title: 'Trang' },
  { type: 'yesno', title: 'Đã tới chưa?' }, { type: 'section', title: 'Buổi nghe' }, { type: 'one', title: 'Thể loại', opts: ['Nhạc xưa', 'Jazz'], other: true, need: true }, { type: 'many', title: 'Mang gì', opts: ['Đĩa than', 'Loa', 'Đồ ăn'], maxv: 2 },
  { type: 'drop', title: 'Mấy giờ', opts: ['18:00', '19:00'] }, { type: 'grid1', title: 'Chấm bài', rows: ['Diễm xưa', 'Take Five'], cols: ['Được', 'Hay'] }, { type: 'gridn', title: 'Rảnh hôm nào', rows: ['Sáng', 'Tối'], cols: ['Thứ 6', 'Thứ 7'] },
  { type: 'scale', title: 'Thích tới đâu', max: 10 }, { type: 'stars', title: 'Chỗ ngồi', max: 5 }, { type: 'date', title: 'Ngày sinh' }, { type: 'time', title: 'Giờ về' }, { type: 'datetime', title: 'Hẹn gọi' },
  { type: 'table', title: 'Đĩa cho mượn', cols: ['Tên', 'Năm', 'Ngày trả'], kinds: ['text', 'number', 'date'], max: 3 }, { type: 'file', title: 'Ảnh bìa' }, { type: 'long', title: 'Lời nhắn' }, { type: 'sign', title: 'Ký tên', need: true }, { type: 'text', title: 'Chỉ dùng cho buổi này.' },
].map((x, i) => ({ id: `q${i}`, ...x }))
const make = o => owner('/mine', 'POST', { title: 'Đăng ký buổi nghe nhạc', desc: 'Một tờ mỗi người.', look: 'victoria', lang: 'vi', way: 'paper', open: true, items: KINDS, ...o })
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64')
const PHONE = { viewport: { width: 375, height: 740 }, hasTouch: true, isMobile: true }, DESKTOP = { viewport: { width: 1280, height: 800 } }
const open = async (device, url, theme = 'dune') => {
  const ctx = await browser.newContext({ ...device, serviceWorkers: 'block', acceptDownloads: true }), errs = []
  await ctx.addInitScript(([pw, t]) => { if (!localStorage.getItem('cozyroom-theme')) localStorage.setItem('cozyroom-theme', t); sessionStorage.setItem('cozyroom_owner_password', pw) }, [PW, theme])
  const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.message)); p.errs = errs
  await p.goto(BASE + url); return p
}
const must = (ok, what) => { if (!ok) throw Error(what) }
const until = async (fn, what) => { for (let i = 0; i < 80; i++) { if (await fn()) return; await new Promise(r => setTimeout(r, 100)) } throw Error(what) }
const seg = (p, name) => p.locator('.ui-seg-btn', { hasText: name }).first().click()
const saved = p => p.locator('.b-saved[data-s="saved"]').waitFor()
const shot = async (p, n) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `e2e-${n}.png`), fullPage: false }) }
const errors = p => must(!p.errs.length, 'page error: ' + p.errs.join('; '))

const RUN = {
  'a new form is written in all three styles, and it is one form': async () => {
    const p = await open(DESKTOP, '/notes/forms')
    await p.locator('.fb .ui-btn--solid').first().click(); await p.waitForURL('**/notes/forms/*')
    await p.locator('.b-title').fill('Tiệc cuối năm')
    await p.locator('.s-item.on textarea').first().fill('Tên bạn?')
    await p.locator('.s-last button').click(); await p.locator('.k-sheet [data-kind="one"]').click()
    await p.locator('.s-item.on textarea').first().fill('Ăn gì?'); await p.locator('.s-item.on .e-row input').first().fill('Phở'); await p.keyboard.press('Enter'); await p.keyboard.type('Bún chả')
    await shot(p, 'paper')
    await seg(p, 'Bàn làm việc'); must(await p.locator('.w-row').count() === 2, 'the desk shows another number of questions')
    await p.locator('.w-pane [data-kind="stars"]').click(); await p.locator('.w-set textarea').first().fill('Mấy sao?')
    // drag "Đoạn văn" from the left in front of the first question
    await p.locator('.w-pane [data-kind="long"]').dragTo(p.locator('.w-row').first(), { targetPosition: { x: 200, y: 6 } })
    await until(async () => await p.locator('.w-row').count() === 4, 'dragging a kind into the form added nothing')
    await shot(p, 'desk')
    await seg(p, 'Từng câu'); must(await p.locator('.c-th').count() === 4, 'the strip shows another number of questions')
    await p.locator('.c-th').nth(1).click(); await p.locator('.c-stage .f-title', { hasText: 'Tên bạn?' }).waitFor()
    await shot(p, 'steps')
    // delete, then take it back
    await p.locator('.c-set [aria-label="Xoá"]').click(); must(await p.locator('.c-th').count() === 3, 'delete did nothing')
    await p.locator('.b-undo button').click(); must(await p.locator('.c-th').count() === 4, 'undo did nothing')
    await saved(p); await p.waitForTimeout(900); await saved(p)
    const id = p.url().split('/').pop(), f = await owner('/mine/' + id)
    must(f.title === 'Tiệc cuối năm' && f.items.map(x => x.type).join() === 'long,short,one,stars', 'what was saved is not what was written: ' + f.items.map(x => x.type))
    must(f.items[2].opts.slice(0, 2).join() === 'Phở,Bún chả', 'choices: ' + f.items[2].opts)
    await p.reload(); await p.locator('.c-th').nth(3).waitFor(); errors(p); await p.context().close()
  },
  'on a phone: pressing opens a question, moving and changing its kind work': async () => {
    const { id } = await make({}), p = await open(PHONE, '/notes/forms/' + id)
    await p.locator('.s-item').nth(1).locator('.s-open').click(); await p.locator('.s-item.on [aria-label="Đưa lên trên"]').click()
    await p.locator('.s-item.on .e-type').click(); await p.locator('.k-sheet [data-kind="long"]').click()
    await saved(p); await p.waitForTimeout(900); await saved(p)
    const f = await owner('/mine/' + id); must(f.items[0].id === 'q1' && f.items[0].type === 'long' && f.items[0].title === 'Tên', 'moved or changed wrongly: ' + JSON.stringify(f.items[0]))
    for (const [style, row] of [['Bàn làm việc', '.w-row'], ['Từng câu', '.c-th']]) { await seg(p, style); await p.locator(row).nth(5).waitFor(); must(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth && document.querySelector('.app-main').scrollWidth <= innerWidth), style + ' is wider than the phone') }
    errors(p); await p.context().close()
  },
  'a visitor on a phone: missing answers are pointed at, then everything is sent and arrives': async () => {
    const f = await make({}), p = await open(PHONE, '/f/' + f.code)
    await p.locator('.f-list').waitFor(); await until(() => p.evaluate(() => document.documentElement.dataset.theme === 'victoria'), 'the page does not wear the look of the form')
    must(!(await p.locator('.room-bar, .mini, .app-dock').count()), 'the visitor sees parts of the house')
    await p.locator('.f-send .ui-btn--solid').click(); await p.locator('.f-err').first().waitFor(); must(await p.locator('.f-err').count() === 3, 'three answers are required, marked: ' + await p.locator('.f-err').count())
    await shot(p, 'missing')
    const at = t => p.locator('.f-q', { hasText: t }).first()
    await at('Tên').locator('input').fill('Lan Anh'); await at('Email').locator('input').fill('khong phai'); await at('Điện thoại').locator('input').fill('0912 345 678')
    await at('Mấy người').locator('button').last().click(); await at('Đã tới chưa?').locator('.f-opt').first().click()
    await at('Thể loại').locator('.f-opt--other .f-in').fill('Bolero'); await at('Mang gì').locator('.f-opt', { hasText: 'Loa' }).click(); await at('Mang gì').locator('.f-opt', { hasText: 'Đồ ăn' }).click()
    await at('Mấy giờ').locator('select').selectOption('19:00'); await at('Chấm bài').locator('tbody tr').nth(0).locator('input').nth(1).check({ force: true }); await at('Rảnh hôm nào').locator('tbody tr').nth(1).locator('input').nth(0).check({ force: true })
    await at('Thích tới đâu').locator('.f-step').nth(7).click(); await at('Chỗ ngồi').locator('label').nth(3).click()
    await at('Ngày sinh').locator('input').fill('1990-04-12'); await at('Giờ về').locator('input').fill('21:30'); await at('Hẹn gọi').locator('input').fill('2026-12-28T09:15')
    const cells = at('Đĩa cho mượn').locator('td input'); await cells.nth(0).fill('Abbey Road'); await cells.nth(1).fill('1969'); await cells.nth(2).fill('2027-01-05')
    await at('Ảnh bìa').locator('input[type=file]').setInputFiles({ name: 'bìa đĩa.png', mimeType: 'image/png', buffer: PNG }); await at('Ảnh bìa').locator('.f-had').waitFor()
    await at('Lời nhắn').locator('textarea').fill('Gần loa nhé.\nCảm ơn.')
    const c = at('Ký tên').locator('canvas'); await c.scrollIntoViewIfNeeded(); const b = await c.boundingBox()
    await p.mouse.move(b.x + 30, b.y + 60); await p.mouse.down(); for (let i = 0; i < 12; i++) await p.mouse.move(b.x + 30 + i * 12, b.y + 60 + (i % 2 ? 20 : -20)); await p.mouse.up()
    await shot(p, 'signed')
    await p.reload(); await p.locator('.f-list').waitFor(); must(await at('Tên').locator('input').inputValue() === 'Lan Anh', 'a reload loses what was typed')
    await p.locator('.f-send .ui-btn--solid').click(); await p.locator('.f-err').first().waitFor(); must(await p.locator('.f-err').count() === 1, 'only the wrong email should be marked: ' + await p.locator('.f-err').allTextContents())
    await at('Email').locator('input').fill('lan@vidu.com'); await p.locator('.f-send .ui-btn--solid').click(); await p.locator('.f-done').waitFor(); await shot(p, 'thanks')
    const [a] = await owner(`/mine/${f.id}/answers`).then(x => x.answers ?? x), v = a.vals
    const want = { q1: 'Lan Anh', q2: 'lan@vidu.com', q3: '0912 345 678', q6: 'yes', 'q8.other': 'Bolero', q9: ['Loa', 'Đồ ăn'], q10: '19:00', q13: 8, q14: 4, q15: '1990-04-12', q16: '21:30', q17: '2026-12-28T09:15', q18: [['Abbey Road', '1969', '2027-01-05']], q20: 'Gần loa nhé.\nCảm ơn.' }
    for (const [k, w] of Object.entries(want)) must(JSON.stringify(k === 'q18' ? v[k]?.filter(r => r.some(Boolean)) : v[k]) === JSON.stringify(w), `${k} arrived as ${JSON.stringify(v[k])}`)
    must(v.q19[0].name === 'bìa đĩa.png' && v.q21[0].size > 200, 'files: ' + JSON.stringify([v.q19, v.q21]))
    must(await p.evaluate(() => localStorage.getItem('cozyroom-theme')) === 'dune', "the visitor's own look was changed for good")
    const csv = (await owner(`/mine/${f.id}/csv`)).toString('utf8'); must(csv.includes('Lan Anh') && csv.includes('Bolero'), 'the table for Excel misses answers')
    errors(p)
    const o = await open(DESKTOP, '/notes/forms/' + f.id); await seg(o, 'Câu trả lời'); await o.locator('.r-card').nth(5).waitFor(); await shot(o, 'answers')
    await seg(o, 'Từng người'); await o.locator('.r-one').waitFor(); await shot(o, 'person'); errors(o)
    const pdf = await owner(`/mine/${f.id}/pdf?mode=ink&answer=${a.id}`); must(pdf.subarray(0, 5).toString() === '%PDF-', 'no PDF of the answer'); if (SHOTS) fs.writeFileSync(path.join(SHOTS, 'e2e-filled.pdf'), pdf)
    await p.context().close(); await o.context().close()
  },
  'part by part and one question at a time end in the same answers': async () => {
    const items = [KINDS[0], KINDS[1], KINDS[7], KINDS[8]], got = []
    await Promise.all(['parts', 'steps'].map(async way => {
      const f = await make({ way, items }), p = await open(way === 'parts' ? DESKTOP : PHONE, '/f/' + f.code), next = p.locator('.f-send .ui-btn--solid')
      await next.click(); if (way === 'steps' && !(await p.locator('.f-q input').count())) await next.click()
      if (way === 'steps') await p.locator('.f-q input').first().waitFor(); else await p.locator('.f-err').first().waitFor()
      await p.locator('.f-q input').first().fill('Minh'); await shot(p, way); await next.click()
      for (let i = 0; i < 4 && !(await p.getByText('Jazz').count()); i++) { await next.click(); await p.waitForTimeout(100) }
      await p.locator('.f-opt', { hasText: 'Jazz' }).click(); await next.click(); await p.locator('.f-done').waitFor(); errors(p)
      got.push(JSON.stringify((await owner(`/mine/${f.id}/answers`).then(x => x.answers ?? x))[0].vals)); await p.context().close()
    }))
    must(got[0] === got[1], 'the two ways sent different answers: ' + got)
  },
  'PDF: A4, both modes, dark and light looks, 23 questions in under 10 s': async () => {
    const one = async (look, mode) => {
      const f = await make({ look }), t = Date.now(), r = await fetch(`${API}/f/${f.code}/pdf?mode=${mode}`), b = Buffer.from(await r.arrayBuffer()), ms = Date.now() - t
      must(r.ok && b.subarray(0, 5).toString() === '%PDF-', `${look} ${mode}: ${r.status}`); must(ms < 10_000, `${look} ${mode} took ${ms} ms`)
      const box = [...b.toString('latin1').matchAll(/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)]; must(box.length >= 2 && box.length <= 4 && box.every(m => Math.abs(m[1] - 595) < 2 && Math.abs(m[2] - 842) < 2), `${look} ${mode}: sheets ${box.map(m => m.slice(1))}`)
      if (SHOTS) fs.writeFileSync(path.join(SHOTS, `e2e-${look}-${mode}.pdf`), b)
    }
    for (const [l, m] of [['tron', 'ink'], ['tron', 'color'], ['victoria', 'color'], ['noir', 'ink'], ['g-rune', 'color']]) await one(l, m)
  },
  'a closed form, a wrong link and a service that is away each say so': async () => {
    const f = await make({ open: false }), a = await open(PHONE, '/f/' + f.code), b = await open(PHONE, '/f/khong-co-ma-nay-dau'), c = await open(PHONE, '/f/' + f.code)
    await a.getByText('Biểu mẫu đã đóng').waitFor(); await b.getByText('Không có biểu mẫu ở đây').waitFor()
    await c.route('**/api/**', r => r.abort()); await c.reload(); await c.getByText('Chưa kết nối được').waitFor(); await shot(a, 'closed')
    for (const p of [a, b, c]) { errors(p); await p.context().close() }
  },
}
const bad = []
await Promise.all(Object.entries(RUN).map(async ([name, fn]) => { const t = Date.now(); try { await fn(); console.log(`PASS  ${name} (${((Date.now() - t) / 1000).toFixed(1)} s)`) } catch (e) { bad.push(name); console.log(`FAIL  ${name}\n      ${String(e.message).split('\n').slice(0, 6).join('\n      ')}`) } }))
console.log(bad.length ? `forms-e2e: FAIL (${bad.length})` : 'forms-e2e: PASS')
await done(bad.length ? 1 : 0)
