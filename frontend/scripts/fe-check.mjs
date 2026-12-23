#!/usr/bin/env node
// fe-check.mjs — measure the deployed (or local) cozyroom UI per route and fail
// when a frontend/RULES.md threshold (frontend/scripts/fe-budgets.json) is exceeded.
//
// Read-only by design: it only navigates, scrolls nothing, presses Tab/Escape and
// clicks the player bar to open/close the now-playing overlay. No login, no forms.
//
// Usage:
//   node frontend/scripts/fe-check.mjs [--base http://localhost:30080] [--out DIR]
//        [--routes music,tracks] [--viewports desktop,mobile] [--no-screens]
//        [--ratchet frontend/scripts/fe-known-failures.json] [--write-known FILE]
//        [--compare DIR_WITH_REFERENCE_SCREENSHOTS] [--theme tron|gothic|victoria]
//
// Exit codes: 0 = no fail-level violation (after ratchet), 1 = violation, 2 = tool error.
//
// Playwright: resolved from frontend/node_modules, else from $PW_DIR (default /home/olive/pw973/).

import { createRequire } from 'module'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import zlib from 'zlib'

const here = path.dirname(fileURLToPath(import.meta.url))

function loadPlaywright() {
  const candidates = [import.meta.url, (process.env.PW_DIR || '/home/olive/pw973/')]
  for (const c of candidates) {
    try { return createRequire(c)('playwright') } catch { /* try next */ }
  }
  console.error('fe-check: playwright not found (set PW_DIR to a folder with node_modules/playwright)')
  process.exit(2)
}

// ---------- args ----------
const argv = process.argv.slice(2)
const arg = (name, def) => {
  const i = argv.indexOf('--' + name)
  if (i === -1) return def
  const v = argv[i + 1]
  return v === undefined || v.startsWith('--') ? true : v
}
const BASE = String(arg('base', 'http://localhost:30080')).replace(/\/$/, '')
const today = new Date().toISOString().slice(0, 10)
const OUT = path.resolve(String(arg('out', path.join(here, '..', 'audit', today))))
const SCREENS = !arg('no-screens', false)
const ONLY = arg('routes', '') ? String(arg('routes')).split(',') : null
const VIEWPORTS = String(arg('viewports', 'desktop,mobile')).split(',')
const RATCHET = arg('ratchet', '')
const WRITE_KNOWN = arg('write-known', '')
const COMPARE = arg('compare', '')
const THEME = String(arg('theme', 'tron'))   // tron | gothic | victoria (localStorage 'cozyroom-theme')
const flatKeys = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? flatKeys(v, p + k + '.') : [p + k]))
const i18nDir = path.join(here, '..', 'src', 'i18n')
const I18N = Object.fromEntries(['en', 'vi'].map(l => [l, flatKeys(JSON.parse(fs.readFileSync(path.join(i18nDir, l + '.json'), 'utf8')))]))
const I18N_KEYS = [...new Set([...I18N.en, ...I18N.vi])]
const budgets = JSON.parse(fs.readFileSync(path.join(here, 'fe-budgets.json'), 'utf8'))
delete budgets.$comment

const VP = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 },
  // iPhone 12–15 logical size. Chromium engine, not WebKit (WebKit is not installed here).
  mobile: {
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1',
  },
}

// ---------- route table ----------
// `npo` is not a URL: it loads /music with a restored (paused) player track, then
// opens and closes the now-playing overlay and checks the closed overlay is inert.
async function routeTable() {
  let albumId = null, track = null
  try { albumId = (await (await fetch(`${BASE}/api/v1/albums?limit=1`)).json())[0]?.id } catch {}
  try { track = (await (await fetch(`${BASE}/api/v1/tracks?limit=1`)).json())[0] } catch {}
  return [
    { id: 'home',      path: '/' },
    { id: 'library',   path: '/music' },
    { id: 'artists',   path: '/music/artists' },
    { id: 'albums',    path: '/music/albums' },
    { id: 'tracks',    path: '/music/tracks' },
    { id: 'search',    path: '/music/search?q=love' },
    albumId && { id: 'album', path: `/music/albums/${albumId}` },
    track && { id: 'npo', path: '/music', npo: true, track },
    { id: 'playlists', path: '/music/playlists' },
    { id: 'discover',  path: '/music/discover' },
    { id: 'notes',     path: '/notes' },
    { id: 'ai',        path: '/ai' },
    { id: 'books',     path: '/read/books' },
    { id: 'comics',    path: '/read/comics' },
    { id: 'video',     path: '/video' },
    { id: 'trending',  path: '/explore/trending' },
  ].filter(Boolean).filter(r => !ONLY || ONLY.includes(r.id))
}

// ---------- in-page instrumentation ----------
const INIT = () => {
  const fe = (window.__fe = { lt: [], lcp: 0, shifts: [] })
  try {
    new PerformanceObserver(l => { for (const e of l.getEntries()) fe.lt.push({ start: e.startTime, dur: e.duration }) })
      .observe({ type: 'longtask', buffered: true })
  } catch {}
  try {
    new PerformanceObserver(l => { for (const e of l.getEntries()) fe.lcp = e.startTime })
      .observe({ type: 'largest-contentful-paint', buffered: true })
  } catch {}
  try {
    new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) fe.shifts.push({ t: e.startTime, v: e.value }) })
      .observe({ type: 'layout-shift', buffered: true })
  } catch {}
}

// Runs in the page. Returns DOM / a11y / trap / i18n metrics for the current state.
const PROBE = ({ mobile, i18nKeys }) => {
  const keySet = new Set(i18nKeys)
  const W = innerWidth, H = innerHeight
  const cs = el => getComputedStyle(el)
  const desc = el => {
    if (!el || !el.tagName) return String(el)
    const cls = typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).slice(0, 3).join('.') : ''
    return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + cls
  }
  const effOpacity = el => { let o = 1; for (let n = el; n && n.nodeType === 1; n = n.parentElement) o *= parseFloat(cs(n).opacity); return o }
  const inView = r => r.width > 0 && r.height > 0 && r.bottom > 0 && r.right > 0 && r.top < H && r.left < W

  // colour parsing via canvas so oklch()/color() values work too
  const cv = document.createElement('canvas'); cv.width = cv.height = 1
  const cx = cv.getContext('2d', { willReadFrequently: true })
  const cache = new Map()
  const rgba = c => {
    if (cache.has(c)) return cache.get(c)
    let out = null
    const m = c.match(/^rgba?\(([^)]+)\)$/)
    if (m) { const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number); out = [p[0], p[1], p[2], p.length > 3 ? p[3] : 1] }
    else { cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); const d = cx.getImageData(0, 0, 1, 1).data; out = [d[0], d[1], d[2], d[3] / 255] }
    cache.set(c, out); return out
  }
  const over = (top, bot) => { const a = top[3]; return [top[0] * a + bot[0] * (1 - a), top[1] * a + bot[1] * (1 - a), top[2] * a + bot[2] * (1 - a), 1] }
  const lum = c => { const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4) }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]) }
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) }

  // Candidate backgrounds behind el: composite ancestor background colours. A pure CSS
  // gradient (no url()) contributes each colour stop as a candidate and the worst one is
  // used; an image background makes the element unverifiable (null).
  const bgOf = el => {
    const layers = []
    let stops = null
    for (let n = el; n && n.nodeType === 1; n = n.parentElement) {
      const s = cs(n)
      const c = rgba(s.backgroundColor)
      if (s.backgroundImage && s.backgroundImage !== 'none') {
        if (/url\(/.test(s.backgroundImage)) return null
        stops = (s.backgroundImage.match(/(rgba?|oklch|oklab|lab|lch|hsla?|color)\([^)]*\)/g) || []).map(rgba)
        if (!stops.length) return null
        break
      }
      if (c && c[3] > 0) { layers.push(c); if (c[3] >= 1) break }
    }
    const under = stops ? stops.map(st => over(st, [255, 255, 255, 1])) : [[255, 255, 255, 1]]
    return under.map(u => { let base = u; for (let i = layers.length - 1; i >= 0; i--) base = over(layers[i], base); return base })
  }

  // --- DOM size ---
  const domNodes = document.getElementsByTagName('*').length

  // --- contrast (visible text in viewport) ---
  const contrast = { checked: 0, unverifiable: 0, failures: [] }
  const seen = new Set()
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let t = tw.nextNode(); t; t = tw.nextNode()) {
    if (!t.nodeValue.trim()) continue
    const el = t.parentElement
    if (!el || seen.has(el)) continue
    seen.add(el)
    const s = cs(el)
    if (s.visibility !== 'visible' || s.display === 'none') continue
    if (el.closest('[disabled],[aria-disabled="true"],[aria-hidden="true"],svg,script,style,noscript')) continue
    const r = el.getBoundingClientRect()
    if (!inView(r)) continue
    const op = effOpacity(el)
    if (op < 0.1) continue
    const bgs = bgOf(el)
    if (!bgs) { contrast.unverifiable++; continue }
    const fg0 = rgba(s.color)
    const size = parseFloat(s.fontSize), bold = parseInt(s.fontWeight, 10) >= 700
    const need = size >= 24 || (size >= 18.66 && bold) ? 3 : 4.5
    let cr = Infinity, fg = null, bg = null
    for (const b of bgs) { const f = over([fg0[0], fg0[1], fg0[2], fg0[3] * op], b); const r = ratio(f, b); if (r < cr) { cr = r; fg = f; bg = b } }
    contrast.checked++
    if (cr < need) contrast.failures.push({ el: desc(el), text: t.nodeValue.trim().slice(0, 40), ratio: +cr.toFixed(2), need, fg: fg.slice(0, 3).map(Math.round), bg: bg.slice(0, 3).map(Math.round) })
  }

  // --- invisible hit-blocking layers: probe a grid with elementFromPoint ---
  const traps = []
  const COLS = 16, ROWS = 10
  for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) {
    const x = Math.round((i + 0.5) * W / COLS), y = Math.round((j + 0.5) * H / ROWS)
    const hit = document.elementFromPoint(x, y)
    if (!hit) continue
    if (effOpacity(hit) < 0.05 || cs(hit).visibility !== 'visible') {
      let layer = hit
      for (let n = hit; n && n.nodeType === 1; n = n.parentElement) if (parseFloat(cs(n).opacity) < 0.05) layer = n
      traps.push({ x, y, hit: desc(hit), layer: desc(layer) })
    }
  }

  // --- controls: accessible names + tap target size ---
  const ctrls = [...document.querySelectorAll('button, a[href], [role="button"], input:not([type="hidden"]), select, textarea, [tabindex]:not([tabindex="-1"])')]
  const unnamed = []
  const small24 = [], small44 = []
  for (const el of ctrls) {
    const s = cs(el)
    if (s.display === 'none' || s.visibility !== 'visible') continue
    const r = el.getBoundingClientRect()
    if (r.width === 0 || r.height === 0) continue
    const tag = el.tagName
    if (tag === 'BUTTON' || tag === 'A' || el.getAttribute('role') === 'button') {
      const name = (el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || '').trim()
        || [...el.querySelectorAll('img[alt]')].map(i => i.alt).join('').trim()
        || [...el.querySelectorAll('svg title')].map(i => i.textContent).join('').trim()
        || (el.getAttribute('aria-labelledby') ? 'labelledby' : '')
      if (!name && unnamed.length < 400) unnamed.push(desc(el))
    }
    if (mobile && inView(r) && effOpacity(el) >= 0.1 && !(tag === 'A' && s.display === 'inline')) {
      if (r.width < 24 || r.height < 24) small24.push({ el: desc(el), w: Math.round(r.width), h: Math.round(r.height) })
      else if (r.width < 44 || r.height < 44) small44.push({ el: desc(el), w: Math.round(r.width), h: Math.round(r.height) })
    }
  }

  // --- raw i18n keys visible (e.g. "player.hint") ---
  const rawKeys = []
  const tw2 = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let t = tw2.nextNode(); t; t = tw2.nextNode()) {
    const v = t.nodeValue.trim()
    if (keySet.has(v)) {
      const el = t.parentElement
      if (el && el.getClientRects().length) rawKeys.push({ el: desc(el), key: v })
    }
  }

  // iOS Safari zooms the page when a focused input has font-size < 16px
  const smallInputs = mobile ? [...document.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=range]), textarea, select')]
    .filter(el => el.getClientRects().length && parseFloat(cs(el).fontSize) < 16).map(el => desc(el) + ' ' + cs(el).fontSize) : []
  const overflowX = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - W
  const infiniteAnimations = document.getAnimations().filter(a => a.playState === 'running' && a.effect && a.effect.getTiming().iterations === Infinity)
    .map(a => desc(a.effect.target)).slice(0, 20)
  let uiLang = 'vi'
  try { uiLang = localStorage.getItem('app-language') || 'vi' } catch {}

  return {
    domNodes, smallInputs, overflowX: Math.max(0, overflowX), infiniteAnimations, uiLang,
    contrast: { checked: contrast.checked, unverifiable: contrast.unverifiable, failures: contrast.failures.length, samples: contrast.failures.slice(0, 25) },
    traps,
    unnamed: { count: unnamed.length, samples: [...new Set(unnamed)].slice(0, 20) },
    tap: { under24: small24.length, under44: small44.length, samples24: small24.slice(0, 20), samples44: small44.slice(0, 10) },
    rawKeys: rawKeys.slice(0, 20), rawKeyCount: rawKeys.length,
    htmlLang: document.documentElement.lang,
  }
}

const PERF = () => {
  const fe = window.__fe || { lt: [], lcp: 0, shifts: [] }
  // CLS = largest session window (gap < 1 s, window <= 5 s)
  let cls = 0, cur = 0, start = -1, last = -1
  for (const s of fe.shifts) {
    if (start < 0 || s.t - last > 1000 || s.t - start > 5000) { cur = 0; start = s.t }
    cur += s.v; last = s.t; cls = Math.max(cls, cur)
  }
  return { lt: fe.lt, lcp: fe.lcp, cls }
}

const ltStats = (lt) => ({
  longTasks: lt.length,
  longTaskTotalMs: Math.round(lt.reduce((a, t) => a + t.dur, 0)),
  longTaskMaxMs: Math.round(lt.reduce((a, t) => Math.max(a, t.dur), 0)),
  tbtMs: Math.round(lt.reduce((a, t) => a + Math.max(0, t.dur - 50), 0)),
})

// Focus visibility: Tab through the first N stops, compare styles focused vs blurred.
async function focusCheck(page, n = 12) {
  const res = { checked: 0, invisible: [] }
  for (let i = 0; i < n; i++) {
    await page.keyboard.press('Tab')
    const r = await page.evaluate(() => {
      const el = document.activeElement
      if (!el || el === document.body) return null
      const pick = s => ['outlineStyle', 'outlineWidth', 'outlineColor', 'boxShadow', 'backgroundColor', 'borderColor', 'color', 'textDecorationLine', 'transform', 'opacity'].map(k => s[k]).join('|')
      const a = pick(getComputedStyle(el))
      el.blur()
      const b = pick(getComputedStyle(el))
      el.focus()
      const cls = typeof el.className === 'string' ? el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''
      return { el: el.tagName.toLowerCase() + (cls ? '.' + cls : ''), visible: a !== b }
    })
    if (!r) continue
    res.checked++
    if (!r.visible) res.invisible.push(r.el)
  }
  return res
}

async function settle(page, inflight, { quietMs = 1500, maxMs = 25000 } = {}) {
  const t0 = Date.now()
  let quietSince = Date.now()
  while (Date.now() - t0 < maxMs) {
    if (inflight.size > 0) quietSince = Date.now()
    if (Date.now() - quietSince >= quietMs) return Date.now() - t0
    await page.waitForTimeout(100)
  }
  return Date.now() - t0
}

const LONG_LIVED = new Set(['media', 'eventsource', 'websocket'])

async function measure(browser, route, vpName) {
  const ctx = await browser.newContext({ ...VP[vpName], serviceWorkers: 'block', locale: 'vi-VN' })
  if (route.npo) {
    await ctx.addInitScript(track => {
      if (!localStorage.getItem('hs-player')) localStorage.setItem('hs-player', JSON.stringify({ track, queue: [track], queueIdx: 0, progress: 0, repeat: 'off', shuffleMode: 'off', quality: 'auto' }))
    }, route.track)
  }
  if (THEME !== 'tron') await ctx.addInitScript(t => localStorage.setItem('cozyroom-theme', t), THEME)
  await ctx.addInitScript(INIT)
  // Read-only guarantee: any non-GET request the page tries is aborted and recorded.
  const blockedWrites = []
  await ctx.route('**/*', r => {
    const m = r.request().method()
    if (m === 'GET' || m === 'HEAD' || m === 'OPTIONS') return r.continue()
    blockedWrites.push(`${m} ${r.request().url().replace(BASE, '').slice(0, 100)}`)
    return r.abort('blockedbyclient')
  })
  const page = await ctx.newPage()
  const reqs = [], inflight = new Set(), sizePromises = []
  const pageErrors = [], consoleErrors = []
  page.on('pageerror', e => pageErrors.push(String(e.message || e).slice(0, 200)))
  page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 200)) })
  page.on('request', r => {
    const rec = { url: r.url(), method: r.method(), type: r.resourceType(), status: 0, bytes: 0, failed: false, t0: Date.now(), t1: 0 }
    reqs.push(rec); r.__rec = rec
    if (!LONG_LIVED.has(rec.type)) inflight.add(r)
  })
  page.on('requestfinished', r => {
    inflight.delete(r); r.__rec.t1 = Date.now()
    sizePromises.push(Promise.all([r.response(), r.sizes()]).then(async ([resp, s]) => {
      r.__rec.status = resp ? resp.status() : 0
      r.__rec.encoding = resp ? (await resp.headerValue('content-encoding').catch(() => null)) || '' : ''
      r.__rec.bytes = s.responseBodySize + s.responseHeadersSize
      if (r.__rec.status >= 400) r.__rec.failed = true
      // JS/CSS budgets are judged on gzip size so the result does not depend on
      // whether the server in front (nginx on :30080 vs Cloudflare) compresses.
      if (resp && (r.__rec.type === 'script' || r.__rec.type === 'stylesheet')) {
        const body = await resp.body().catch(() => null)
        if (body) { r.__rec.raw = body.length; r.__rec.gz = zlib.gzipSync(body, { level: 6 }).length }
      }
    }).catch(() => {}))
  })
  page.on('requestfailed', r => {
    inflight.delete(r); r.__rec.t1 = Date.now()
    const err = r.failure()?.errorText || ''
    // ERR_NETWORK_CHANGED = the measuring machine's network changed (WSL/VPN), not an app failure
    if (!/ERR_ABORTED|ERR_BLOCKED_BY_CLIENT|ERR_NETWORK_CHANGED/.test(err)) { r.__rec.failed = true; r.__rec.error = err }
  })

  // Coverage: how much of the shipped JS/CSS a route actually executes/applies.
  await page.coverage.startJSCoverage({ resetOnNavigation: false }).catch(() => {})
  await page.coverage.startCSSCoverage({ resetOnNavigation: false }).catch(() => {})
  const t0 = Date.now()
  let navError = null
  try { await page.goto(BASE + route.path, { waitUntil: 'load', timeout: 45000 }) } catch (e) { navError = String(e.message).slice(0, 200) }
  const settleMs = await settle(page, inflight)
  await page.waitForTimeout(800)
  const loadWallMs = Date.now() - t0
  await Promise.all(sizePromises)

  const perf = await page.evaluate(PERF)
  const probe = await page.evaluate(PROBE, { mobile: vpName === 'mobile', i18nKeys: I18N_KEYS })
  const coverage = await collectCoverage(page)
  const shot = SCREENS ? path.join(OUT, 'screens', `${route.id}-${vpName}.png`) : null
  if (shot) await page.screenshot({ path: shot })

  const out = {
    route: route.id, path: route.path, viewport: vpName, navError, loadWallMs, settleMs,
    ...ltStats(perf.lt), lcpMs: Math.round(perf.lcp), cls: +perf.cls.toFixed(4),
    domNodes: probe.domNodes,
    requests: summarizeRequests(reqs),
    contrast: probe.contrast, traps: probe.traps, unnamed: probe.unnamed, tap: probe.tap,
    rawKeys: probe.rawKeys, rawKeyCount: probe.rawKeyCount, htmlLang: probe.htmlLang, uiLang: probe.uiLang,
    smallInputs: probe.smallInputs, overflowX: probe.overflowX, infiniteAnimations: probe.infiniteAnimations,
    writesOnLoad: blockedWrites.length,
    coverage, blockedWrites, pageErrors, consoleErrors: consoleErrors.slice(0, 15), screenshot: shot && path.relative(OUT, shot),
  }

  if (route.npo) out.npo = await npoFlow(page, reqs, vpName)
  if (vpName === 'desktop') out.focus = await focusCheck(page)
  await ctx.close()
  return out
}

// Used bytes of first-party JS/CSS. CSS ranges are kept so main() can union them across routes.
async function collectCoverage(page) {
  const out = { jsTotalKB: 0, jsUsedKB: 0, cssTotalKB: 0, cssUsedKB: 0, cssRanges: {} }
  try {
    const js = await page.coverage.stopJSCoverage()
    for (const e of js) {
      if (!e.url.startsWith(BASE) || !e.source) continue
      // V8 block coverage: count bytes whose innermost range has count > 0
      const len = e.source.length, used = new Uint8Array(len)
      for (const f of e.functions) for (const r of f.ranges) used.fill(r.count > 0 ? 1 : 0, r.startOffset, Math.min(r.endOffset, len))
      let u = 0; for (let i = 0; i < len; i++) u += used[i]
      out.jsTotalKB += len / 1024; out.jsUsedKB += u / 1024
    }
    const css = await page.coverage.stopCSSCoverage()
    for (const e of css) {
      if (!e.url.startsWith(BASE) || !e.text) continue
      out.cssTotalKB += e.text.length / 1024
      out.cssUsedKB += e.ranges.reduce((a, r) => a + r.end - r.start, 0) / 1024
      out.cssRanges[e.url.replace(BASE, '')] = { len: e.text.length, ranges: e.ranges.map(r => [r.start, r.end]) }
    }
  } catch { /* coverage is best-effort */ }
  for (const k of ['jsTotalKB', 'jsUsedKB', 'cssTotalKB', 'cssUsedKB']) out[k] = Math.round(out[k])
  return out
}

function summarizeRequests(reqs) {
  const kb = b => Math.round(b / 102.4) / 10
  const by = t => reqs.filter(r => r.type === t)
  const api = reqs.filter(r => r.type === 'fetch' || r.type === 'xhr')
  const apiGets = api.filter(r => r.method === 'GET')
  const counts = {}
  for (const r of apiGets) counts[r.url] = (counts[r.url] || 0) + 1
  const dups = Object.entries(counts).filter(([, n]) => n > 1).map(([u, n]) => ({ url: u.replace(BASE, ''), n }))
  const methods = {}
  for (const r of reqs) methods[r.method] = (methods[r.method] || 0) + 1
  return {
    total: reqs.length,
    failed: reqs.filter(r => r.failed && r.type !== 'image').map(r => ({ url: r.url.replace(BASE, '').slice(0, 120), status: r.status, error: r.error })),
    failedImages: reqs.filter(r => r.failed && r.type === 'image').map(r => ({ url: r.url.replace(BASE, '').slice(0, 120), status: r.status })),
    api: api.length, apiByPath: topPaths(api), images: by('image').length,
    jsKB: kb(by('script').reduce((a, r) => a + (r.gz ?? r.bytes), 0)),
    jsRawKB: kb(by('script').reduce((a, r) => a + (r.raw ?? r.bytes), 0)),
    cssKB: kb(by('stylesheet').reduce((a, r) => a + (r.gz ?? r.bytes), 0)),
    cssRawKB: kb(by('stylesheet').reduce((a, r) => a + (r.raw ?? r.bytes), 0)),
    imgKB: kb(by('image').reduce((a, r) => a + r.bytes, 0)),
    totalKB: kb(reqs.reduce((a, r) => a + r.bytes, 0)),
    duplicateApiGets: dups.reduce((a, d) => a + d.n - 1, 0), duplicates: dups.slice(0, 15),
    // first-party JS/CSS >= 10 KB served without gzip/br by the origin
    uncompressed: reqs.filter(r => (r.type === 'script' || r.type === 'stylesheet') && r.url.startsWith(BASE) && (r.raw ?? 0) >= 10240 && !r.encoding).map(r => r.url.replace(BASE, '')),
    assetMaxMs: reqs.filter(r => (r.type === 'script' || r.type === 'stylesheet') && r.url.startsWith(BASE)).reduce((a, r) => Math.max(a, (r.t1 || Date.now()) - r.t0), 0),
    slowest: reqs.map(r => ({ ms: (r.t1 || Date.now()) - r.t0, done: !!r.t1, type: r.type, url: r.url.replace(BASE, '').slice(0, 100) })).sort((a, b) => b.ms - a.ms).slice(0, 6),
    methods, nonGet: reqs.filter(r => r.method !== 'GET').map(r => `${r.method} ${r.url.replace(BASE, '').slice(0, 100)}`).slice(0, 10),
  }
}

function topPaths(list) {
  const m = {}
  for (const r of list) { const p = new URL(r.url).pathname.replace(/\/[0-9a-f]{8,}(?=\/|$)/g, '/:id'); m[p] = (m[p] || 0) + 1 }
  return Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([p, n]) => `${n}x ${p}`)
}

// Open the now-playing overlay from the player bar, measure, close with Escape (desktop)
// or the back button (mobile), then probe for invisible hit-blocking layers.
async function npoFlow(page, reqs, vpName) {
  const res = {}
  const before = reqs.length
  const opener = vpName === 'mobile' ? '.mini-open' : '.pbar-open'   // shell/MiniPlayer · shell/PlayerBar
  try {
    await page.evaluate(() => { window.__fe.lt.length = 0 })
    // The mobile mini bar has an infinite progress animation, so Playwright never sees it
    // "stable"; fall back to a forced click at the same spot (still a real pointer event).
    await page.click(opener, { timeout: 5000 }).catch(() => page.click(opener, { timeout: 5000, force: true }))
    await page.waitForTimeout(1500)
    const perf = await page.evaluate(PERF)
    const p = await page.evaluate(PROBE, { mobile: vpName === 'mobile', i18nKeys: I18N_KEYS })
    res.open = { ...ltStats(perf.lt), domNodes: p.domNodes, requestsOnOpen: reqs.length - before, apiOnOpen: topPaths(reqs.slice(before).filter(r => r.type === 'fetch' || r.type === 'xhr')), contrastFailures: p.contrast.failures, contrastSamples: p.contrast.samples.slice(0, 10), tapUnder24: p.tap.under24, unnamed: p.unnamed.count }
    if (SCREENS) await page.screenshot({ path: path.join(OUT, 'screens', `npo-open-${vpName}.png`) })
    if (vpName === 'mobile') await page.click('.npo-close', { timeout: 3000 }).catch(() => page.keyboard.press('Escape'))   // nowplaying/NowPlaying.tsx
    else await page.keyboard.press('Escape')
    await page.waitForTimeout(1200)
    const c = await page.evaluate(PROBE, { mobile: vpName === 'mobile', i18nKeys: I18N_KEYS })
    res.closed = { traps: c.traps, domNodes: c.domNodes }
    if (SCREENS) await page.screenshot({ path: path.join(OUT, 'screens', `npo-closed-${vpName}.png`) })
  } catch (e) { res.error = String(e.message).slice(0, 200) }
  return res
}

// Pixel diff of two PNGs inside the browser (no extra npm deps).
async function visualDiff(browser, a, b) {
  const page = await browser.newPage()
  const pct = await page.evaluate(async ([da, db]) => {
    const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src })
    const [ia, ib] = await Promise.all([load(da), load(db)])
    if (ia.width !== ib.width || ia.height !== ib.height) return 100
    const px = img => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0); return x.getImageData(0, 0, c.width, c.height).data }
    const pa = px(ia), pb = px(ib)
    let diff = 0
    for (let i = 0; i < pa.length; i += 4) if (Math.max(Math.abs(pa[i] - pb[i]), Math.abs(pa[i + 1] - pb[i + 1]), Math.abs(pa[i + 2] - pb[i + 2])) > 32) diff++
    return (diff / (pa.length / 4)) * 100
  }, [a, b].map(f => 'data:image/png;base64,' + fs.readFileSync(f).toString('base64')))
  await page.close()
  return +pct.toFixed(2)
}

// ---------- evaluation ----------
function metricsOf(r) {
  return {
    domNodes: r.domNodes, longTaskMaxMs: r.longTaskMaxMs, tbtMs: r.tbtMs,
    apiRequests: r.requests.api, jsKB: r.requests.jsKB, cssKB: r.requests.cssKB,
    lcpMs: r.lcpMs || null,
    assetMaxMs: r.requests.assetMaxMs ?? null,
    uncompressedAssets: r.requests.uncompressed ? r.requests.uncompressed.length : null, cls: r.cls, imageRequests: r.requests.images,
    duplicateApiGets: r.requests.duplicateApiGets, failedRequests: r.requests.failed.length,
    pageErrors: r.pageErrors.length,
    failedImages: r.requests.failedImages ? r.requests.failedImages.length : null,
    writesOnLoad: r.writesOnLoad ?? null,
    smallInputs: r.viewport === 'mobile' && r.smallInputs ? r.smallInputs.length : null,
    overflowX: r.overflowX ?? null,
    langMismatch: r.htmlLang !== undefined && r.uiLang ? (r.htmlLang === r.uiLang ? 0 : 1) : null,
    infiniteAnimations: r.infiniteAnimations ? r.infiniteAnimations.length : null,
    invisibleHitTraps: r.traps.length + (r.npo?.closed?.traps?.length || 0),
    contrastFailures: r.contrast.failures + (r.npo?.open?.contrastFailures || 0),
    unnamedControls: r.unnamed.count,
    focusInvisible: r.focus ? r.focus.invisible.length : null,
    tapTargetsUnder24: r.viewport === 'mobile' ? r.tap.under24 + (r.npo?.open?.tapUnder24 || 0) : null,
    tapTargetsUnder44: r.viewport === 'mobile' ? r.tap.under44 : null,
    rawI18nKeys: r.rawKeyCount,
    visualDiffPct: r.visualDiffPct ?? null,
  }
}

function evaluate(results) {
  const violations = []
  for (const r of results) {
    const m = metricsOf(r)
    for (const [rule, b] of Object.entries(budgets)) {
      const v = m[b.metric]
      if (v === null || v === undefined) continue
      if (v > b.max) violations.push({ rule, level: b.level, route: r.route, viewport: r.viewport, metric: b.metric, value: v, max: b.max })
    }
  }
  return violations
}

function writeSummary(results, violations, file, cssUnion = []) {
  const L = []
  L.push(`# fe-check ${today} — ${BASE}`, '')
  L.push('| route | vp | DOM | long tasks (n/total/max ms) | TBT | LCP ms | CLS | req (api/img/fail) | dup API | JS KB | CSS KB | contrast fail/checked | traps | unnamed | tap<24 / <44 |')
  L.push('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|')
  for (const r of results) {
    const q = r.requests
    L.push(`| ${r.route} | ${r.viewport} | ${r.domNodes} | ${r.longTasks}/${r.longTaskTotalMs}/${r.longTaskMaxMs} | ${r.tbtMs} | ${r.lcpMs} | ${r.cls} | ${q.total} (${q.api}/${q.images}/${q.failed.length}) | ${q.duplicateApiGets} | ${q.jsKB} | ${q.cssKB} | ${r.contrast.failures}/${r.contrast.checked} | ${r.traps.length}${r.npo?.closed ? '+' + r.npo.closed.traps.length : ''} | ${r.unnamed.count} | ${r.viewport === 'mobile' ? r.tap.under24 + ' / ' + r.tap.under44 : '-'} |`)
  }
  const npo = results.filter(r => r.npo)
  if (npo.length) {
    L.push('', '## Now-playing overlay', '')
    for (const r of npo) L.push(`- ${r.viewport}: open → DOM ${r.npo.open?.domNodes}, long tasks ${r.npo.open?.longTasks} (max ${r.npo.open?.longTaskMaxMs} ms), requests on open ${r.npo.open?.requestsOnOpen}; closed → invisible hit traps ${r.npo.closed?.traps?.length ?? 'n/a'}${r.npo.error ? ' — error: ' + r.npo.error : ''}`)
  }
  L.push('', '## Coverage (first-party, after load)', '')
  for (const r of results) if (r.coverage) L.push(`- ${r.route}/${r.viewport}: JS used ${r.coverage.jsUsedKB}/${r.coverage.jsTotalKB} KB, CSS used ${r.coverage.cssUsedKB}/${r.coverage.cssTotalKB} KB`)
  for (const c of cssUnion) L.push(`- CSS ${c.url}: ${c.usedByAnyRouteKB}/${c.totalKB} KB used by at least one measured route → ${c.unusedPct}% never used`)
  L.push('', '## Violations', '')
  const byRule = {}
  for (const v of violations) (byRule[v.rule] ||= []).push(v)
  for (const [rule, vs] of Object.entries(byRule).sort()) {
    L.push(`- **${rule}** (${budgets[rule].level}, ${budgets[rule].label}, max ${budgets[rule].max}): ` + vs.map(v => `${v.route}/${v.viewport}=${v.value}`).join(', '))
  }
  if (!violations.length) L.push('none')
  fs.writeFileSync(file, L.join('\n') + '\n')
}

// ---------- main ----------
async function main() {
  fs.mkdirSync(path.join(OUT, 'screens'), { recursive: true })
  const { chromium } = loadPlaywright()
  const browser = await chromium.launch()
  const routes = await routeTable()
  const results = []
  for (const route of routes) for (const vp of VIEWPORTS) {
    process.stderr.write(`fe-check: ${route.id} @ ${vp} ... `)
    try {
      const r = await measure(browser, route, vp)
      if (COMPARE && r.screenshot) {
        const ref = path.join(String(COMPARE), r.screenshot)
        if (fs.existsSync(ref)) r.visualDiffPct = await visualDiff(browser, ref, path.join(OUT, r.screenshot))
      }
      results.push(r)
      process.stderr.write(`DOM ${r.domNodes}, long tasks ${r.longTasks} (max ${r.longTaskMaxMs} ms), req ${r.requests.total}\n`)
    } catch (e) {
      process.stderr.write(`ERROR ${e.message}\n`)
      results.push({ route: route.id, viewport: vp, toolError: String(e.message) })
    }
  }
  await browser.close()

  const ok = results.filter(r => !r.toolError)
  // CSS used by at least one route/viewport (union of coverage ranges)
  const union = {}
  for (const r of ok) for (const [u, c] of Object.entries(r.coverage?.cssRanges || {})) {
    const m = (union[u] ||= new Uint8Array(c.len))
    for (const [a, b] of c.ranges) m.fill(1, a, Math.min(b, c.len))
  }
  const cssUnion = Object.entries(union).map(([u, m]) => { let n = 0; for (const x of m) n += x; return { url: u, totalKB: Math.round(m.length / 1024), usedByAnyRouteKB: Math.round(n / 1024), unusedPct: +(100 - (n / m.length) * 100).toFixed(1) } })
  for (const r of ok) if (r.coverage) delete r.coverage.cssRanges
  let violations = evaluate(ok)
  // FE-I02 (static): every UI string key exists in both languages.
  const missing = [...I18N.en.filter(k => !I18N.vi.includes(k)).map(k => 'vi:' + k), ...I18N.vi.filter(k => !I18N.en.includes(k)).map(k => 'en:' + k)]
  if (budgets['FE-I02'] && missing.length > budgets['FE-I02'].max) violations.push({ rule: 'FE-I02', level: budgets['FE-I02'].level, route: 'static', viewport: '-', metric: 'missingTranslations', value: missing.length, max: budgets['FE-I02'].max, detail: missing.slice(0, 20) })
  fs.writeFileSync(path.join(OUT, 'results.json'), JSON.stringify({ base: BASE, date: new Date().toISOString(), budgets, cssUnion, results }, null, 2))
  writeSummary(ok, violations, path.join(OUT, 'summary.md'), cssUnion)

  if (WRITE_KNOWN) {
    const known = violations.filter(v => v.level === 'fail').map(({ rule, route, viewport, value }) => ({ rule, route, viewport, value }))
    fs.writeFileSync(String(WRITE_KNOWN), JSON.stringify(known, null, 2) + '\n')
  }
  // Ratchet: a known failure passes only while it does not get worse.
  if (RATCHET) {
    const known = JSON.parse(fs.readFileSync(String(RATCHET), 'utf8'))
    const key = v => `${v.rule}|${v.route}|${v.viewport}`
    const k = new Map(known.map(x => [key(x), x.value]))
    // Rules marked "flaky" in fe-budgets.json (they depend on which pod serves the request)
    // are compared rule-wide: any route passes while it is not worse than the worst known value.
    const worst = {}
    for (const x of known) if (budgets[x.rule]?.flaky) worst[x.rule] = Math.max(worst[x.rule] ?? -Infinity, x.value)
    violations = violations.map(v => {
      const base = budgets[v.rule]?.flaky ? worst[v.rule] : k.get(key(v))
      // timing metrics vary run to run; ratchetTolerance (relative) absorbs that noise
      const limit = base === undefined ? undefined : base * (1 + (budgets[v.rule]?.ratchetTolerance ?? 0))
      return limit !== undefined && v.value <= limit ? { ...v, level: 'known' } : v
    })
  }

  const fails = violations.filter(v => v.level === 'fail')
  const warns = violations.filter(v => v.level === 'warn')
  const known = violations.filter(v => v.level === 'known')
  console.log(`fe-check: ${ok.length} runs, ${fails.length} failing, ${warns.length} warnings, ${known.length} known (ratchet). Results: ${path.relative(process.cwd(), OUT)}`)
  for (const v of fails) console.log(`  FAIL ${v.rule} ${v.route}/${v.viewport}: ${v.metric}=${v.value} > ${v.max}`)
  if (results.some(r => r.toolError)) { console.log('fe-check: some routes could not be measured (see results.json)'); process.exit(2) }
  process.exit(fails.length ? 1 : 0)
}

main().catch(e => { console.error(e); process.exit(2) })
