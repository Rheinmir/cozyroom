// Browser gate: opens a BUILT frontend against fake data and checks the UI bugs that reached
// the family before (rule ids in frontend/RULES.md). Needs no backend and never touches production.
//
//   node scripts/fe-ui-check.mjs [--dist ../backend/dist] [--shots DIR]
//   node scripts/fe-ui-check.mjs --self-test    put each bug back on purpose: every check must fail
//   node scripts/fe-ui-check.mjs --only FE-A07  run only the checks whose name contains the text
//
// Exit 0 pass, 1 violation, 2 could not run. Playwright: frontend/node_modules, else $PW_DIR.
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const arg = n => { const i = process.argv.indexOf(n); return i < 0 ? null : process.argv[i + 1] }
const DIST = path.resolve(arg('--dist') ?? path.join(HERE, '../../backend/dist'))
const SHOTS = arg('--shots')
const SELF = process.argv.includes('--self-test')
const ONLY = arg('--only')   // run only the checks whose name contains this text (debugging)
const die = m => { console.error('fe-ui-check: ' + m); process.exit(2) }
let chromium
for (const from of [import.meta.url, path.join(process.env.PW_DIR || '/home/olive/pw973', 'x.js')]) {
  try { ({ chromium } = createRequire(from)('playwright')); break } catch { /* next */ }
}
if (!chromium) die('playwright not found (set PW_DIR to a folder with node_modules/playwright)')
if (!fs.existsSync(path.join(DIST, 'index.html'))) die(`no index.html in ${DIST} (build first, or pass --dist)`)

// ── Fake backend ──
const pad = n => String(n).padStart(3, '0')
const track = i => ({ id: `t${i}`, album_id: `al${i % 9}`, title: `Bài hát số ${pad(i)}`, track_num: i, duration_s: 200 + i, artist_id: `ar${i % 5}`, artist_name: `Nghệ sĩ ${i % 5}`, album_title: `Album ${i % 9}` })
const TRACKS = Array.from({ length: 300 }, (_, i) => track(i + 1))
const album = i => ({ id: `al${i}`, artist_id: 'ar1', artist_name: 'Nghệ sĩ 1', title: `Album ${i}`, year: 2020, cover_url: `/api/covers/al${i}` })
const LINES = ['Every night I walk alone', 'Under silver city lights', 'Tell me where the river goes']
const API = [
  [/^\/stats$/, () => ({ artists: 5, albums: 9, tracks: TRACKS.length })],
  [/^\/tracks$/, u => u.searchParams.get('album_id') ? TRACKS.slice(0, 12) : TRACKS],
  [/^\/albums$/, () => Array.from({ length: 9 }, (_, i) => album(i))],
  [/^\/albums\/\w+$/, () => album(1)],
  [/^\/artists$/, () => Array.from({ length: 5 }, (_, i) => ({ id: `ar${i}`, name: `Nghệ sĩ ${i}` }))],
  [/^\/artists\/\w+$/, () => ({ id: 'ar1', name: 'Nghệ sĩ 1', album_count: 2, track_count: 60, genres: ['Pop'] })],
  [/^\/search$/, () => ({ artists: [{ id: 'ar1', name: 'Nghệ sĩ 1' }], albums: [album(1)], tracks: TRACKS.slice(0, 12) })],
  [/^\/playlists$/, () => [{ id: 'p1', name: 'Đi ngủ', track_ids: ['t2'] }, { id: 'p2', name: 'Nấu ăn', track_ids: [] }]],
  [/^\/playlists\/\w+\/tracks$/, () => TRACKS.slice(0, 12)],
  [/^\/lastfm\/status$/, () => ({ connected: false, username: '', configured: false })],
  // AI stats page: an empty but well-formed answer (a bare [] froze the page; the real API sends this shape)
  [/^\/ai\/stats$/, () => ({ actions: [], all_models: [], daily: [], failures: [], hourly: [], models: [], providers: [], summary: { total: 0, failed: 0, tokens_in: 0, tokens_out: 0, avg_ms: 0 } })],
  [/^\/ai\/extremes$/, () => ({})],
  [/^\/lyrics\/detect-language$/, () => ({ lang: 'en', confidence: 0.99 })],
  // The translation answers for OTHER lyrics that share only the last line (the WATCH ME bug).
  [/^\/lyrics\/\w+\/translate$/, () => ({ source: 'lrclib', orig: ['A line of another song', 'One more foreign line', LINES[2]], lines: ['DỊCH NHẦM 1', 'DỊCH NHẦM 2', 'DỊCH ĐÚNG'] })],
  [/^\/lyrics\/\w+$/, () => ({ cached: true, sources: [], results: [{ source: 'lrclib', plain: LINES.join('\n'), synced: LINES.map((text, i) => ({ time: 10 + i * 20, text })) }] })],
]
const COVER = '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" fill="#c84"/></svg>'
// 10 s of silence, so the player loads normally instead of showing its error message
const WAV = (n => { const b = Buffer.alloc(44 + n, 128); b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40); return b })(80_000)
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' }
const server = http.createServer((q, s) => {
  const u = new URL(q.url, 'http://x')
  const send = (code, type, body) => { s.writeHead(code, { 'content-type': type }); s.end(body) }
  if (/^\/(api|media)\//.test(u.pathname)) {
    if (q.method !== 'GET') return send(204, 'text/plain')
    // Every third track has no cover, like the real library
    const cover = u.pathname.match(/\/track-covers\/t(\d+)/)
    if (cover) return cover[1] % 3 ? send(200, 'image/svg+xml', COVER) : send(404, 'text/plain', '')
    if (/\/(covers|artist-images)\//.test(u.pathname)) return send(200, 'image/svg+xml', COVER)
    if (u.pathname.startsWith('/media/audio/')) return send(200, 'audio/wav', WAV)
    if (u.pathname.startsWith('/media/')) return send(404, 'text/plain', '')
    const p = u.pathname.replace(/^\/api(\/v1)?/, '')
    const hit = API.find(([re]) => re.test(p))
    return send(200, 'application/json', JSON.stringify(hit ? hit[1](u) : []))
  }
  let f = path.join(DIST, decodeURIComponent(u.pathname))
  if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html')
  send(200, TYPES[path.extname(f)] ?? 'application/octet-stream', fs.readFileSync(f))
})
await new Promise(r => server.listen(0, '127.0.0.1', r))
const BASE = `http://127.0.0.1:${server.address().port}`
const browser = await chromium.launch().catch(e => die(e.message))

// ── Page helpers ──
const PHONE = { viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true }, DESKTOP = { viewport: { width: 1440, height: 900 } }
// At most 8 pages at a time, so a slow machine does not change the result
let free = 8
const queue = []
const open = async (route, o = {}) => {
  if (free) free--; else await new Promise(r => queue.push(r))
  const p = await openNow(route, o)
  p.context().once('close', () => { const next = queue.shift(); if (next) next(); else free++ })
  return p
}
const openNow = async (route, { device = PHONE, theme = 'dark', bug = {}, player = false, store = {}, wait = '.track-row' } = {}) => {
  const ctx = await browser.newContext({ ...device, serviceWorkers: 'block' })
  await ctx.route(u => u.origin !== BASE, r => r.abort())
  const ls = { 'cozyroom-theme': theme, ...store }
  if (player) ls['hs-player'] = JSON.stringify({ track: TRACKS[0], queue: TRACKS.slice(0, 5), queueIdx: 0, progress: 0, repeat: 'off', shuffleMode: 'off', quality: 'auto' })
  await ctx.addInitScript(o => { for (const [k, v] of Object.entries(o)) localStorage.setItem(k, v) }, ls)
  if (bug.js) await ctx.addInitScript(bug.js)
  const p = await ctx.newPage()
  p.setDefaultTimeout(15_000)
  p.api = {}
  p.errors = []
  p.on('pageerror', e => p.errors.push(e.message.split('\n')[0]))
  p.on('request', r => { const u = new URL(r.url()); if (/^\/api\//.test(u.pathname) && r.method() === 'GET') p.api[u.pathname] = (p.api[u.pathname] ?? 0) + 1 })
  await p.goto(BASE + route)
  if (bug.css) await p.addStyleTag({ content: bug.css })
  await p.locator(wait).first().waitFor({ state: 'attached' })
  // Judge the finished page: on a busy machine a cover that is still loading would hide a fault
  await p.waitForFunction(() => [...document.images].every(i => i.complete || i.getBoundingClientRect().top > innerHeight))
  await p.waitForTimeout(700)
  if (SHOTS && !SELF) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, `${route.replace(/\W+/g, '_')}-${theme}-${device === PHONE ? 'phone' : 'desktop'}.png`) }) }
  return p
}
const FREEZE = '*,*::before,*::after{animation-play-state:paused!important;transition:none!important}'
// Pixels of two screenshots, decoded by the browser itself
const pixels = (p, buf) => p.evaluate(async b64 => {
  const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode()
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height
  const g = c.getContext('2d'); g.drawImage(im, 0, 0); return Array.from(g.getImageData(0, 0, c.width, c.height).data)
}, buf.toString('base64'))

// In the page: how many nested boxes of about the same size draw an edge around one field
const countEdges = el => {
  const alpha = c => { const m = c.match(/[\d.]+/g); return !m ? 0 : m.length > 3 ? +m[3] : c === 'transparent' ? 0 : 1 }
  const drawn = e => {
    const s = getComputedStyle(e), r = []
    if (['Top', 'Right', 'Bottom', 'Left'].every(k => parseFloat(s[`border${k}Width`]) > 0 && s[`border${k}Style`] !== 'none' && alpha(s[`border${k}Color`]) > .03)) r.push('border')
    // a ring is a shadow with spread and no blur
    if (s.boxShadow.split(/,(?![^(]*\))/).some(x => { const n = x.replace(/\w+\([^)]*\)/, '').match(/-?[\d.]+px/g)?.map(parseFloat); return n && n[2] === 0 && n[3] > 0 && alpha(x.match(/\w+\([^)]*\)/)?.[0] ?? '') > .03 })) r.push('ring')
    if (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0 && alpha(s.outlineColor) > .03) r.push('outline')
    return r
  }
  const b = el.getBoundingClientRect(), out = []
  for (let e = el; e; e = e.parentElement) {
    const q = e.getBoundingClientRect()
    if (q.width > b.width + 100 || q.height > b.height + 24) break
    const r = drawn(e)
    if (r.length) out.push(`${e.className || e.tagName}: ${r.join('+')}`)
  }
  return out
}
const FIELDS = 'input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]), select, textarea'
const ROUTES = ['/music/tracks', '/music/albums/al1', '/music/search?q=bai', '/music']
const firstOf = { '/music': '.artist-card' }

// ── Checks: each returns a list of violations. `bug` puts the original fault back (--self-test). ──
const CHECKS = {
  'FE-A07 a field draws one outline': {
    bug: { css: '.sf{box-shadow:inset 0 0 0 1px #888!important}.sf .sf-input{border:1px solid #888!important}' },
    run: async bug => (await Promise.all(['dark', 'light', 'warm'].flatMap(theme => [PHONE, DESKTOP].flatMap(device => ['/music/tracks', '/music/search?q=bai'].map(async route => {
      const bad = []
      const p = await open(route, { theme, device, bug })
      for (const el of await p.locator(FIELDS).all()) {
        if (!await el.isVisible()) continue
        const rest = await el.evaluate(countEdges)
        await el.focus(); await p.waitForTimeout(250)
        // on focus the ring may be added to the same box that already has the line
        const focus = await el.evaluate(countEdges)
        for (const [state, e] of [['rest', rest], ['focus', focus]]) if (e.length > 1) bad.push(`${route} ${theme} ${device === PHONE ? 'phone' : 'desktop'} ${state}: ${e.join(' | ')}`)
      }
      await p.context().close(); return bad
    }))))).flat(),
  },
  'FE-A08 a phone screen shows one search box': {
    bug: { css: '.app-side{display:flex!important}' },
    run: async bug => (await Promise.all(ROUTES.map(async r => {
      const p = await open(r, { bug, wait: firstOf[r] })
      const n = await p.locator('input[type=search]').evaluateAll(l => l.filter(e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getBoundingClientRect().width > 0).map(e => e.className))
      await p.context().close(); return n.length > 1 ? [`${r}: ${n.length} (${n.join(', ')})`] : []
    }))).flat(),
  },
  'FE-A09 a list row has one secondary button, at least 44 px': {
    bug: { css: '.row-menu-btn{width:24px!important;height:24px!important}' },
    run: async bug => (await Promise.all(ROUTES.slice(0, 3).map(async r => {
      const p = await open(r, { bug })
      const bad = await p.locator('.track-row').first().evaluate(row => {
        const b = [...row.querySelectorAll('button')].filter(e => e.checkVisibility()).map(e => { const q = e.getBoundingClientRect(); return [Math.round(q.width), Math.round(q.height)] })
        return [b.length > 1 && `${b.length} buttons in one row`, ...b.filter(([w, h]) => w < 44 || h < 44).map(([w, h]) => `button ${w}x${h}`)].filter(Boolean)
      })
      await p.context().close(); return bad.map(x => `${r}: ${x}`)
    }))).flat(),
  },
  'FE-A10 on a phone the first song starts in the top quarter of the screen': {
    bug: { css: '.tl-bar{padding-bottom:120px!important}' },
    run: async bug => {
      const p = await open('/music/tracks', { bug })
      const y = await p.locator('.track-row').first().evaluate(e => Math.round(e.getBoundingClientRect().top))
      await p.context().close(); return y > 852 / 4 ? [`first song starts at ${y}px, allowed ${852 / 4}px`] : []
    },
  },
  'FE-A11 mini-player text stays readable over the moving progress fill': {
    bug: { css: '.mini .mini-artist{color:rgba(128,128,128,.6)!important}' },
    run: async bug => (await Promise.all(['dark', 'light', 'warm'].map(async theme => {
      const p = await open('/music/tracks', { theme, bug, player: true, wait: '.mini-artist' })
      await p.addStyleTag({ content: '.mini, .mini *{--pct:60%!important}' })
      const bad = []
      for (const sel of ['.mini-title', '.mini-artist']) {
        const el = p.locator(sel), color = await el.evaluate(e => { const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); c.fillStyle = getComputedStyle(e).color; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return [...d] })
        // What is painted behind the text: same box, text made transparent, at a few moments of the animation
        const hide = await p.addStyleTag({ content: `.mini ${sel}{color:transparent!important;transition:none!important}` })
        let worst = 99
        for (let i = 0; i < 4; i++) {
          const box = await el.boundingBox(), d = await pixels(p, await p.screenshot({ clip: box }))
          const lum = c => { const [r, g, b] = c.map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b }
          const a = color[3] / 255
          for (let k = 0; k < d.length; k += 28) {
            const bg = [d[k], d[k + 1], d[k + 2]], fg = bg.map((v, j) => color[j] * a + v * (1 - a)), [x, y] = [lum(fg), lum(bg)]
            worst = Math.min(worst, (Math.max(x, y) + .05) / (Math.min(x, y) + .05))
          }
          await p.waitForTimeout(400)
        }
        await hide.evaluate(e => e.remove())
        if (worst < 4.5) bad.push(`${theme} ${sel}: ${worst.toFixed(2)}:1, needs 4.5:1`)
      }
      await p.context().close(); return bad
    }))).flat(),
  },
  'FE-S01 a closed now-playing screen does not block the page': {
    bug: { css: '.npo:not(.npo--open) *{pointer-events:auto!important}' },
    run: async bug => (await Promise.all([PHONE, DESKTOP].map(async device => {
      const p = await open('/music/tracks', { device, bug, player: true, wait: '.npo' })
      const hit = await p.evaluate(() => {
        let n = 0, all = 0
        for (let x = 10; x < innerWidth; x += 40) for (let y = 10; y < innerHeight; y += 40) { all++; if (document.elementFromPoint(x, y)?.closest('.npo')) n++ }
        return [n, all]
      })
      await p.context().close(); return hit[0] ? [`${device === PHONE ? 'phone' : 'desktop'}: ${hit[0]} of ${hit[1]} points are covered by the closed .npo`] : []
    }))).flat(),
  },
  'FE-S04 an open row menu hides what is behind it': {
    bug: { css: '.row-menu .fav-dropdown{background:var(--card)!important}' },
    run: async bug => (await Promise.all([...['dark', 'light', 'warm'].map(t => [t, PHONE]), ['dark', DESKTOP]].map(async ([theme, device]) => {
      const p = await open('/music/tracks', { theme, device, bug })
      await p.addStyleTag({ content: FREEZE })
      await p.locator('.track-row button[aria-haspopup], .track-row .row-menu-btn, .track-row .fav-arrow').first().click()
      const menu = p.locator('.fav-dropdown').first()
      await menu.waitFor(); await p.mouse.move(1, 1); await p.waitForTimeout(400)
      const box = await menu.boundingBox(), clip = { x: box.x + 16, y: box.y + 16, width: box.width - 32, height: Math.min(box.height - 32, device.viewport.height - box.y - 32) }
      const shot = async () => pixels(p, await p.screenshot({ clip }))
      const a = await shot()
      // Paint everything behind the menu in one loud colour: an opaque menu looks the same
      await p.addStyleTag({ content: '.track-row td>span,.track-row img{visibility:hidden!important}.track-row,.track-row td,.page{background:#f0f!important}' })
      const b = await shot()
      let n = 0
      for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 12) n++
      const pct = 100 * n / (a.length / 4)
      await p.context().close(); return pct > 1 ? [`${theme} ${device === PHONE ? 'phone' : 'desktop'}: the page shows through ${pct.toFixed(0)}% of the menu`] : []
    }))).flat(),
  },
  'FE-D01 opening a page asks for the same thing at most twice': {
    bug: { js: "addEventListener('load', () => { for (let i = 0; i < 40; i++) fetch('/api/v1/playlists') })" },
    run: async bug => (await Promise.all(ROUTES.map(async r => {
      const p = await open(r, { bug, wait: firstOf[r] })
      const bad = Object.entries(p.api).filter(([, n]) => n > 2)
      await p.context().close(); return bad.map(([u, n]) => `${r}: GET ${u} x${n}`)
    }))).flat(),
  },
  'FE-D06 a translation never lands on another line': {
    // The fault was in the pairing code, so the old build proves this one, not a style.
    run: async () => {
      const p = await open('/music/tracks', { player: true, wait: '.lyrics-line', store: { 'lyrics-manual-translate': '1' } })
      await p.locator('.lyrics-line-translation').first().waitFor({ state: 'attached' })
      const got = await p.locator('.lyrics-line').evaluateAll(l => l.map(e => e.textContent))
      await p.context().close()
      const bad = got.filter(x => x.includes('DỊCH NHẦM'))
      return bad.length ? bad.map(x => `wrong translation shown: "${x}"`) : got.some(x => x.includes(LINES[2]) && x.includes('DỊCH ĐÚNG')) ? [] : ['the matching line has no translation']
    },
  },
  'FE-D08 a missing cover never shows the broken-image icon': {
    bug: { js: "addEventListener('error', e => { if (e.target?.tagName === 'IMG') e.stopImmediatePropagation() }, true)" },
    run: async bug => (await Promise.all(ROUTES.map(async r => {
      const p = await open(r, { bug, wait: firstOf[r] })
      const n = await p.locator('img').evaluateAll(l => l.filter(i => i.getAttribute('src') && i.complete && !i.naturalWidth && i.checkVisibility({ opacityProperty: true, visibilityProperty: true })).length)
      await p.context().close(); return n ? [`${r}: ${n} broken images`] : []
    }))).flat(),
  },
  // ── App shell (A1). Not rule ids yet: they guard the navigation model of the redesign. ──
  'shell: the phone tab bar has 4 tabs of at least 44 px, each opening its page': {
    bug: { css: '.app-tab{height:36px!important}' },
    run: async bug => {
      const p = await open('/music/albums/al1', { bug })
      const tabs = await p.locator('.app-tabs .app-tab').evaluateAll(l => l.filter(e => e.checkVisibility()).map(e => { const q = e.getBoundingClientRect(); return [e.dataset.tab, Math.round(q.width), Math.round(q.height)] }))
      const want = { home: '/', library: '/music', tracks: '/music/tracks', search: '/music/search' }
      const bad = tabs.length === 4 ? [] : [`${tabs.length} tabs, expected 4`]
      for (const [k, w, h] of tabs) if (w < 44 || h < 44) bad.push(`tab ${k} is ${w}x${h}px`)
      for (const [k] of tabs) {
        await p.locator(`.app-tab[data-tab="${k}"]`).click()
        await p.waitForTimeout(250)
        const at = new URL(p.url()).pathname, cur = await p.locator('.app-tab[aria-current="page"]').getAttribute('data-tab', { timeout: 2000 }).catch(() => null)
        if (at !== want[k]) bad.push(`tab ${k} opened ${at}, expected ${want[k]}`)
        if (cur !== k) bad.push(`after tapping ${k} the highlighted tab is ${cur}`)
      }
      await p.context().close(); return bad
    },
  },
  'shell: every page in routes.ts is reachable by clicking (Trang chủ on the phone, sidebar on desktop) and opens without an error': {
    bug: { js: "new MutationObserver(() => document.querySelectorAll('a[href=\"/notes\"]').forEach(a => a.remove())).observe(document, { subtree: true, childList: true })" },
    run: async bug => {
      // every list page of ROUTES (pages with an :id are reached from their list)
      const src = fs.readFileSync(path.join(HERE, '../src/routes.ts'), 'utf8')
      const pages = [...src.slice(src.indexOf('export const ROUTES'), src.indexOf('} as const')).matchAll(/^\s*(\w+):\s*'([^']+)'/gm)].map(m => m[2]).filter(r => !r.includes(':'))
      const bad = pages.length < 15 ? [`only ${pages.length} routes read from routes.ts`] : []
      const [phone, desk] = await Promise.all([PHONE, DESKTOP].map(device => open('/', { device, bug, wait: '.home-tile' })))
      const hrefs = async (p, sel) => new Set(await p.locator(sel).evaluateAll(l => l.map(a => a.getAttribute('href'))))
      const onPhone = await hrefs(phone, '.app-main a[href], .app-tabs a[href]'), onDesk = await hrefs(desk, '.app-side a[href]')
      for (const r of pages) {
        if (!onPhone.has(r)) bad.push(`phone: no link to ${r} on Trang chủ or the tab bar`)
        // desktop reaches the Search page through the sidebar's search field (tested below), not a link
        if (!onDesk.has(r) && r !== '/music/search') bad.push(`desktop: no link to ${r} in the sidebar`)
      }
      // click every sidebar link in turn: each page must render something and throw nothing
      for (const r of pages) {
        const link = desk.locator(`.app-side a[href="${r}"]`).first()
        if (!await link.count()) continue
        const before = desk.errors.length
        await link.click()
        await desk.waitForTimeout(400)
        const at = new URL(desk.url()).pathname, kids = await desk.locator('.app-main').evaluate(m => m.childElementCount)
        if (at !== r) bad.push(`sidebar link ${r} opened ${at}`)
        if (!kids) bad.push(`${r} rendered nothing`)
        if (desk.errors.length > before) bad.push(`${r}: ${desk.errors.slice(before).join('; ')}`)
      }
      // the one search field drives /music/search?q= on both layouts
      await phone.locator('.app-tab[data-tab="search"]').click()
      for (const [p, field, name] of [[phone, '.app-dock input[type=search]', 'phone'], [desk, '.app-side input[type=search]', 'desktop']]) {
        await p.locator(field).fill('bai'); await p.locator(field).press('Enter'); await p.waitForTimeout(300)
        const u = new URL(p.url())
        if (u.pathname !== '/music/search' || u.searchParams.get('q') !== 'bai') bad.push(`${name}: searching "bai" opened ${u.pathname}${u.search}`)
      }
      await Promise.all([phone, desk].map(p => p.context().close()))
      return bad
    },
  },
  'FE-I03 <html lang> follows the language chosen in Cài đặt': {
    bug: { js: "Object.defineProperty(HTMLElement.prototype, 'lang', { configurable: true, get() { return this.getAttribute('lang') ?? '' }, set() {} })" },
    run: async bug => {
      const bad = []
      const p = await open('/', { bug, wait: '.home-tile' })
      const lang = () => p.evaluate(() => document.documentElement.lang)
      if (await lang() !== 'vi') bad.push(`Vietnamese UI, but <html lang="${await lang()}">`)
      for (const [name, want] of [['English', 'en'], ['Tiếng Việt', 'vi']]) {
        await p.locator('.home-set [role=group] button', { hasText: name }).click()
        await p.waitForTimeout(150)
        if (await lang() !== want) bad.push(`chose ${name}, but <html lang="${await lang()}">`)
      }
      await p.context().close()
      // a saved English choice is applied at load
      const q = await open('/', { bug, wait: '.home-tile', store: { 'app-language': 'en' } })
      const l = await q.evaluate(() => document.documentElement.lang)
      if (l !== 'en') bad.push(`English saved, but the page loads with <html lang="${l}">`)
      await q.context().close(); return bad
    },
  },
}

// ── Run ──
const t0 = Date.now()
let failed = 0
const results = await Promise.all(Object.entries(CHECKS).filter(([name]) => !ONLY || name.includes(ONLY)).map(async ([name, c]) => {
  if (SELF && !c.bug) return [name, null]
  try { return [name, await c.run(SELF ? c.bug : {})] } catch (e) { return [name, [`could not run: ${e.message.split('\n')[0]}`], true] }
}))
for (const [name, bad, broken] of results) {
  if (bad === null) { console.log(`SKIP  ${name} (proved against an old build)`); continue }
  const ok = SELF ? bad.length > 0 && !broken : !bad.length
  if (!ok) failed++
  console.log(`${ok ? 'PASS ' : 'FAIL '} ${name}${SELF ? (ok ? '  -> caught: ' + bad[0] : '  -> the bug was put back and NOT caught ' + bad.join('; ')) : bad.map(b => '\n        ' + b).join('')}`)
}
await browser.close(); server.close()
console.log(`\nfe-ui-check${SELF ? ' --self-test' : ''}: ${failed ? failed + ' failed' : 'PASS'} in ${((Date.now() - t0) / 1000).toFixed(0)}s`)
process.exit(failed ? 1 : 0)
