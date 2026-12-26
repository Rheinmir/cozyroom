#!/usr/bin/env node
// The photographs in the chooser: Trang chủ in every look, with covers drawn here (none of the family's), as public/looks/t/<key>.webp.
//   node scripts/gallery/thumbs.mjs --dist DIR [key …]     DIR is a build; without keys, every look. Then build again so the pictures are in it.
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
const HERE = path.dirname(fileURLToPath(import.meta.url)), args = process.argv.slice(2), DIST = path.resolve(args[args.indexOf('--dist') + 1])
const OUT = path.join(HERE, '../../public/looks/t'); fs.mkdirSync(OUT, { recursive: true })
const { chromium } = createRequire(path.join(process.env.PW_DIR || '/home/olive/pw973', 'x.js'))('playwright')
const src = f => fs.readFileSync(path.join(HERE, '../../src', f), 'utf8')
const ALL = [...src('theme.ts').match(/THEMES: Theme\[\] = \[([^\]]+)\]/)[1].match(/[\w-]+/g), ...[...src('gallery.gen.ts').matchAll(/^ {2}\['(g-\w+)'/gm)].map(m => m[1])]
const keys = args.filter((a, i) => a !== '--dist' && args[i - 1] !== '--dist'), todo = keys.length ? keys : ALL

// eight sleeves, a film still, book covers: flat shapes, painted afterwards in the look's own colours, so that each photograph shows its look and not the records
const art = (n, w, h) => {
  const s = [`<circle cx="50" cy="${h / 2}" r="30" fill="B"/><path d="M0 ${h * .7}h100v${h}H0z" fill="C"/>`, `<path d="M0 ${h}L50 ${h * .25}L100 ${h}z" fill="B"/><circle cx="74" cy="${h * .22}" r="10" fill="C"/>`, `<path d="M0 0h50v${h}H0z" fill="B"/><circle cx="50" cy="${h / 2}" r="24" fill="C"/>`, `<circle cx="20" cy="${h}" r="60" fill="B"/><circle cx="20" cy="${h}" r="34" fill="C"/>`][n % 4]
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 4}" height="${h * 4}" viewBox="0 0 ${w} ${h}"><path fill="A" d="M0 0h${w}v${h}H0z"/>${s}</svg>`
}
const paint = async () => {   // runs in the page
  const css = getComputedStyle(document.documentElement), v = n => css.getPropertyValue(n).trim(), mix = (a, b, p) => `color-mix(in oklab, ${a} ${p}%, ${b})`
  const ac = v('--c-accent'), ink = v('--c-ink'), s2 = v('--c-surface-2')
  const deep = mix(ac, '#000', 45), soft = mix(ac, '#fff', 40), wash = mix(ac, s2, 22), mid = mix(ink, s2, 45)
  const sets = [[deep, ac, soft], [soft, deep, ac], [wash, soft, ac], [ac, soft, deep], [mid, wash, deep], [deep, soft, ac], [wash, ac, deep], [soft, ac, deep]]
  await Promise.all([...document.images].filter(i => /\/(api|media)\//.test(i.src)).map(async i => {
    const n = +(i.src.match(/(\d+)$/)?.[1] ?? 4), svg = await (await fetch(i.src)).text()
    const c = sets[n % 8]; i.src = 'data:image/svg+xml,' + encodeURIComponent(svg.replace(/fill="([ABC])"/g, (_, k) => `style="fill:${c['ABC'.indexOf(k)]}"`)); await i.decode()
  }))
}
const API = {
  '/stats': { artists: 640, albums: 1612, tracks: 2940 }, '/lastfm/status': { connected: false, username: '', configured: false },
  '/stats/plays': { top: Array.from({ length: 8 }, (_, i) => ({ id: 't' + i, title: 'Bài ' + i, artist_name: 'Nghệ sĩ', album_title: 'Album ' + i, cover_url: '/api/covers/' + i, plays: 9 })), daily: [] },
  '/videos': Array.from({ length: 15 }, (_, i) => ({ id: 'v' + i, title: 'Phim', duration_s: 0, size_bytes: 1, created_at: 0, group_name: '' })),
  '/ebooks': Array.from({ length: 104 }, (_, i) => ({ id: 'b' + i, title: 'Sách ' + i, author: 'Tác giả', format: 'epub', size_bytes: 1, cover_url: '/api/ebook-covers/' + i, is_nsfw: false, collection: '', progress: '' })),
}
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png' }
const server = http.createServer((q, r) => {
  const p = decodeURIComponent(new URL(q.url, 'http://x').pathname), send = (t, b) => { r.writeHead(200, { 'content-type': t }); r.end(b) }
  if (/^\/(api|media)\//.test(p)) {
    const n = +(p.match(/(\d+)$/)?.[1] ?? 0)
    if (/ebook-covers/.test(p)) return send('image/svg+xml', art(n + 3, 100, 150))
    if (/covers|posters/.test(p)) return send('image/svg+xml', art(/posters/.test(p) ? 5 : n, 100, 100))
    return send('application/json', JSON.stringify(API[p.replace(/^\/api(\/v1)?/, '')] ?? []))
  }
  let f = path.join(DIST, p); if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html')
  send(TYPES[path.extname(f)] ?? 'application/octet-stream', fs.readFileSync(f))
})
await new Promise(r => server.listen(0, '127.0.0.1', r))
const BASE = `http://127.0.0.1:${server.address().port}`, browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
let kb = 0; const left = [...todo]
await Promise.all(Array.from({ length: 6 }, async () => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block', reducedMotion: 'reduce' }), p = await ctx.newPage(), dark = await ctx.newPage()
  await p.goto(BASE + '/stats.json')
  for (let k; (k = left.shift());) {
    // the look before this one lives on in the cookie that the homelab shares, and it would win (26/12/2026: seventeen photographs under the wrong name)
    await ctx.clearCookies(); await p.evaluate(k => localStorage.setItem('cozyroom-theme', k), k); await p.goto(BASE + '/?goc=nook')
    await p.waitForFunction(() => document.querySelectorAll('.hub-cover img').length > 7 && [...document.images].every(i => i.complete)); await p.evaluate(paint)
    // the room is the same in every look: the photo shows what differs, the backdrop and the cards
    await p.addStyleTag({ content: '.room,.home-top,.recent{visibility:hidden}.app-shell[data-home]::after{display:none!important}.corner-sheet{right:50%!important;width:600px!important;transform:translate(50%,-50%) scale(1.38)!important;animation:none!important}.corner-sheet .ui-icon-btn{visibility:hidden}' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(900)
    const worn = await p.evaluate(() => document.documentElement.dataset.theme) ?? ALL[0]; if (worn !== k) throw new Error(`the page wears ${worn}, not ${k}: no photograph taken`)
    const png = (await p.screenshot()).toString('base64')
    const url = await dark.evaluate(async b => {   // half, then the rest: one step of 3.2 would leave jagged edges
      const im = new Image(); im.src = 'data:image/png;base64,' + b; await im.decode()
      const to = (s, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, w, h); return c }
      return to(to(im, 640, 400), 400, 250).toDataURL('image/webp', .74)
    }, png)
    const buf = Buffer.from(url.split(',')[1], 'base64'); kb += buf.length / 1024; fs.writeFileSync(path.join(OUT, k + '.webp'), buf)
  }
}))
await browser.close(); server.close()
console.log(`thumbs: ${todo.length} looks, ${Math.round(kb)} KB`)
