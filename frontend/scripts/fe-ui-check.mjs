// Browser gate: opens a BUILT frontend against fake data and checks the UI bugs that reached
// the family before (rule ids in frontend/RULES.md). Needs no backend and never touches production.
//
//   node scripts/fe-ui-check.mjs [--dist ../backend/dist] [--shots DIR]
//   node scripts/fe-ui-check.mjs --self-test    put each bug back on purpose: every check must fail
//   node scripts/fe-ui-check.mjs --only FE-A07  run only the checks whose name contains the text
//   node scripts/fe-ui-check.mjs --fresh        run everything again, use no saved result
//
// A run that was stopped is not lost: each PASS is saved the moment it is known, and the same command goes on
// with the checks that are left. It counts only for exactly the same build and the same version of this file.
//
// Exit 0 pass, 1 violation, 2 could not run or stopped halfway. Playwright: frontend/node_modules, else $PW_DIR.
import crypto from 'node:crypto'
import fs from 'node:fs'
import http from 'node:http'
import zlib from 'node:zlib'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const arg = n => { const i = process.argv.indexOf(n); return i < 0 ? null : process.argv[i + 1] }
const DIST = path.resolve(arg('--dist') ?? path.join(HERE, '../../backend/dist'))
const SHOTS = arg('--shots')
const SELF = process.argv.includes('--self-test')
const ONLY = arg('--only')   // run only the checks whose name contains this text (debugging)
const SKIP = arg('--skip')   // leave out the checks whose name contains this text (gate.sh runs the one that measures time by itself)
const die = m => { console.error('fe-ui-check: ' + m); process.exit(2) }
let chromium
for (const from of [import.meta.url, path.join(process.env.PW_DIR || '/home/olive/pw973', 'x.js')]) {
  try { ({ chromium } = createRequire(from)('playwright')); break } catch { /* next */ }
}
if (!chromium) die('playwright not found (set PW_DIR to a folder with node_modules/playwright)')
if (!fs.existsSync(path.join(DIST, 'index.html'))) die(`no index.html in ${DIST} (build first, or pass --dist)`)

// ── Fake backend ──
const pad = n => String(n).padStart(4, '0')
// As big and as mixed as the real library (FE-P13 needs ~3,000 rows): titles from A to Z, Chinese, Japanese,
// digits, and YouTube ids as titles; every third album has no cover.
const WORDS = ['Anh', 'Bên', 'Cây', 'Đêm', 'Em', 'Phố', 'Giấc', 'Hà', 'Im', 'Jazz', 'Khi', 'Lá', 'Mưa', 'Nắng', 'Ơi', 'Quê', 'Ráng', 'Sông', 'Thu', 'Ước', 'Về', 'Wave', 'Xa', 'Yêu', 'Zero', '刚好', '天若有情', 'さくら', '1989']
const nameOf = (i, k) => i % 31 === 30 ? `Zq${String(i).padStart(9, '0')}` : `${WORDS[(i * k) % WORDS.length]} ${pad(i)}`
const track = i => ({ id: `t${i}`, album_id: `al${i % 9}`, title: nameOf(i, 1), track_num: i, duration_s: 200 + i % 300, artist_id: `ar${i % 5}`, artist_name: `Nghệ sĩ ${i % 5}`, album_title: `Album ${i % 9}` })
const TRACKS = Array.from({ length: 3000 }, (_, i) => track(i + 1))
const album = i => ({ id: `al${i}`, artist_id: 'ar1', artist_name: 'Nghệ sĩ 1', title: i < 9 ? `Album ${i}` : nameOf(i, 7), year: 2020, cover_url: i % 3 || i < 9 ? `/api/covers/al${i}` : '' })
const ALBUMS = Array.from({ length: 1600 }, (_, i) => album(i))
const ARTISTS = Array.from({ length: 1000 }, (_, i) => ({ id: `ar${i}`, name: i < 5 ? `Nghệ sĩ ${i}` : nameOf(i, 11), image_url: i % 4 ? `/api/artist-images/ar${i}` : undefined }))
const LINES = ['Every night I walk alone', 'Under silver city lights', 'Tell me where the river goes']
const API = [
  [/^\/stats$/, () => ({ artists: ARTISTS.length, albums: ALBUMS.length, tracks: TRACKS.length })],
  [/^\/tracks$/, u => u.searchParams.get('album_id') ? TRACKS.slice(0, 12) : TRACKS],
  // the real API answers null (not []) for an artist with no album of their own (Kris, NVD Official)
  [/^\/albums$/, u => u.searchParams.get('artist_id') === 'ar_solo' ? null : u.searchParams.get('artist_id') ? ALBUMS.slice(0, 9) : ALBUMS],
  [/^\/albums\/\w+$/, () => album(1)],
  [/^\/artists$/, () => ARTISTS],
  [/^\/artists\/\w+$/, () => ({ id: 'ar1', name: 'Nghệ sĩ 1', album_count: 2, track_count: 60, genres: ['Pop'] })],
  [/^\/search$/, () => ({ artists: [{ id: 'ar1', name: 'Nghệ sĩ 1' }], albums: [album(1)], tracks: TRACKS.slice(0, 12) })],
  [/^\/playlists$/, () => [{ id: 'p1', name: 'Đi ngủ', track_ids: ['t2'] }, { id: 'p2', name: 'Nấu ăn', track_ids: [] }]],
  [/^\/playlists\/\w+\/tracks$/, () => TRACKS.slice(0, 12)],
  [/^\/lastfm\/status$/, () => ({ connected: false, username: '', configured: false })],
  [/^\/stats\/plays$/, () => ({ top: TRACKS.slice(0, 10).map(x => ({ id: x.id, title: x.title, artist_name: x.artist_name, album_title: x.album_title, cover_url: `/api/covers/${x.album_id}`, plays: 9 })), daily: [] })],
  [/^\/trending\/dates$/, () => ['2026-12-22', '2026-12-21']],
  [/^\/trending$/, () => Array.from({ length: 6 }, (_, i) => ({ id: `o/repo${i}`, name: `chu-so-huu-ten-dai/du-an-ten-kha-dai-${i}`, url: 'https://github.com/o/r', language: 'Python', topics: ['ai'], stars: 1000 * (9 - i), star_delta: 100, problem_solved: 'Thay thế hoàn toàn cục bộ cho dịch vụ giọng nói, mã nguồn mở, chạy được trên máy nhà.', tech_used: 'Python', simple_flow: 'Nghe, dịch, đọc lại.', impact_score: 8, impact_label: 'significant' }))],
  // Phim / Sách / Truyện tranh: a film series, a shelf of books, and as many comics as the server discovers (~4,000)
  [/^\/videos$/, () => Array.from({ length: 24 }, (_, i) => ({ id: `v${i}`, title: `Xem Phim Arcane Vietsub - Arcane - Ep${i + 1}`, duration_s: 0, size_bytes: 5e8, created_at: 0, group_name: i < 20 ? 'Arcane' : '' }))],
  [/^\/ebooks$/, () => Array.from({ length: 140 }, (_, i) => ({ id: `b${i}`, title: nameOf(i, 3), author: i % 4 ? `Tác giả ${i % 7}` : 'Unknown Author', format: i % 5 ? 'epub' : 'pdf', size_bytes: 1e6 + i, cover_url: i % 3 ? `/api/ebook-covers/b${i}` : '', is_nsfw: i % 9 === 0, collection: i % 6 ? '' : 'Tiên hiệp', progress: '' }))],
  [/^\/scraper\/downloads$/, () => Array.from({ length: 3000 }, (_, i) => ({ id: `md_${i}`, source: 'md', title: nameOf(i, 5), cover: '', local_dir: '', page_count: i < 6 ? 12 : 0, downloaded: i < 6 ? 12 : 0, status: i < 6 ? 'done' : 'idle', created_at: 0, updated_at: 0 }))],
  [/^\/scraper\/local\/\w+\/chapters$/, () => [{ id: 'c1', page_count: 4 }, { id: 'c2', page_count: 3 }]],
  // AI stats page: an empty but well-formed answer (a bare [] froze the page; the real API sends this shape)
  [/^\/ai\/stats$/, () => ({ actions: [], all_models: [], daily: [], failures: [], hourly: [], models: [], providers: [], summary: { total: 0, failed: 0, tokens_in: 0, tokens_out: 0, avg_ms: 0 } })],
  [/^\/ai\/extremes$/, () => ({})],
  [/^\/lyrics\/detect-language$/, () => ({ lang: 'en', confidence: 0.99 })],
  // Ghi chú (kanban): one board, two columns, two notes (reached with a kanban session token in sessionStorage)
  [/^\/boards$/, () => [{ id: 'b1', name: 'Việc nhà', position: 0, created_at: 0 }]],
  [/^\/boards\/\w+\/columns$/, () => [{ id: 'c1', board_id: 'b1', name: 'Cần làm', position: 0 }, { id: 'c2', board_id: 'b1', name: 'Xong', position: 1 }]],
  [/^\/notes$/, () => ['Mua sữa', 'Gọi thợ sửa máy giặt'].map((title, i) => ({ id: `n${i}`, board_id: 'b1', column_id: 'c1', position: i, title, content: '', priority: '', due_date: null, assigned_user_id: '', label_ids: [], subtask_done: 0, subtask_total: 0 }))],
  // The translation answers for OTHER lyrics that share only the last line (the WATCH ME bug).
  [/^\/lyrics\/\w+\/translate$/, () => ({ source: 'lrclib', orig: ['A line of another song', 'One more foreign line', LINES[2]], lines: ['DỊCH NHẦM 1', 'DỊCH NHẦM 2', 'DỊCH ĐÚNG'] })],
  [/^\/lyrics\/tc_\w+$/, () => ({ cached: true, sources: [], results: [{ source: 'lrclib', plain: LINES.join('\n'), synced: LINES.map((text, i) => ({ time: i * 4, text })) }] })],
  [/^\/lyrics\/\w+$/, () => ({ cached: true, sources: [], results: [{ source: 'lrclib', plain: LINES.join('\n'), synced: LINES.map((text, i) => ({ time: 10 + i * 20, text })) }] })],
  // Biểu mẫu: one form with every kind of question, for its owner and for whoever has the link
  [/^\/forms\/mine$/, () => ['victoria', 'tron', 'g-rune'].map((look, i) => ({ ...FORM, items: undefined, id: `f${i}`, look, answers: i * 7, title: i === 1 ? '' : FORM.title }))],
  [/^\/forms\/mine\/\w+\/answers$/, () => FORM_ANSWERS],
  [/^\/forms\/mine\/\w+$/, () => FORM],
  [/^\/trace\/now$/, () => traceNow()],
  [/^\/trace\/run\/\w+$/, () => traceRun],
  [/^\/trace\/listen$/, () => heardAll],
  [/^\/trace\/listen\/\w+$/, u => heardOne(u.pathname.split('/').pop())],
  [/^\/forms\/f\/\w+$/, u => ({ ...FORM, look: u.pathname.split('/').pop().replace('_', '-') })],
  [/^\/forms\/print\/\w+$/, u => ({ form: { ...FORM, look: u.pathname.split('/').pop().split('__')[0].replace('_', '-') }, mode: u.pathname.split('__')[1] })],
]
// Theo dấu (trace/web.go): books do not open because the data store does not answer. `more` turns it into another day of the house.
const RUN = 'a'.repeat(32), FROM = Date.now() - 600_000
const traceRun = [
  { t: FROM, id: RUN, at: 'me', do: 'page', on: '/read/books', ms: 300, kind: 'iPhone' }, { t: FROM + 20, id: RUN, at: 'door', do: 'GET /api/ebooks', ms: 2100, code: 500, bad: true, kind: 'iPhone' },
  { t: FROM + 24, id: RUN, at: 'music', do: 'GET /api/ebooks', ms: 2090, code: 500, bad: true }, { t: FROM + 30, id: RUN, at: 'store', do: 'database', on: 'GET /api/ebooks', ms: 2000, bad: true, why: 'dial tcp …: i/o timeout' },
  // beside it: one that asks the store many times and somebody outside, one of the forms, a few quick ones
  { t: FROM + 21, id: RUN, at: 'door', do: 'GET /api/playlists', ms: 640, code: 200 }, { t: FROM + 23, id: RUN, at: 'music', do: 'GET /api/playlists', ms: 636, code: 200 },
  { t: FROM + 24, id: RUN, at: 'store', do: 'select playlists', on: 'GET /api/playlists', ms: 9 }, ...Array.from({ length: 30 }, (_, i) => ({ t: FROM + 34 + i * 2, id: RUN, at: 'store', do: 'select playlist_tracks', on: 'GET /api/playlists', ms: 2 })),
  { t: FROM + 100, id: RUN, at: 'out', do: 'translate.googleapis.com', on: 'GET /api/playlists', ms: 540 },
  { t: FROM + 22, id: RUN, at: 'door', do: 'GET /api/forms/links', ms: 3, code: 200 }, ...['stats', 'videos', 'notes', 'albums', 'tracks'].map((x, i) => ({ t: FROM + 25 + i, id: RUN, at: 'door', do: `GET /api/${x}`, ms: 4 + i, code: 304 })),
]
// three times of listening: one with breaks, one without, one where nothing sounded
const heardAll = [{ id: 'aaaaaaaaaaaaaaa1', t: FROM, secs: 200, cuts: 2, lost: 5400, songs: 2, kind: 'Windows' }, { id: 'aaaaaaaaaaaaaaa2', t: FROM - 9e5, secs: 40, cuts: 0, lost: 0, songs: 1, kind: 'iPhone' }, { id: 'aaaaaaaaaaaaaaa3', t: FROM - 18e5, secs: 12, cuts: 0, lost: 0, songs: 0 }]
const heardOne = id => ({ heard: heardAll.find(h => h.id === id), look: 'tron', rows: Array.from({ length: 200 }, (_, i) => [i, i < 120 ? i : i - 120, i > 60 && i < 70 ? 0 : 14, 4, 0, 40 + i % 50]),
  notes: [{ s: 0, do: 'song', on: 'a1b2c3d4e5f60718', say: 'Đêm mưa' }, { s: 64, do: 'cut', n: 4600, on: 'net' }, { s: 120, do: 'song', on: 'a1b2c3d4e5f60719', say: 'Một bài khác có cái tên dài hơn bình thường rất nhiều' }, { s: 150, do: 'cut', n: 800, on: 'busy' }] })
const traceNow = (more = {}) => ({
  now: Date.now(), day: '', have: ['2026-12-26', '2026-12-25'], sight: 'ok', since: FROM, full: false, wait: 1400, songs: 144, key: 'k', newest: [{ id: RUN, t: FROM, do: 'page', on: '/read/books', ms: 300, bad: true, kind: 'iPhone' }], parts: [],
  places: ['me', 'door', 'music', 'store', 'out', 'job'].map(at => ({ at, now: at === 'store' ? 'bad' : 'ok', n: 90, bad: at === 'store' ? 27 : 0, last: FROM })),
  hours: Array.from({ length: 24 }, (_, i) => ({ t: Date.now() - (23 - i) * 3600_000, n: i * 9, bad: i > 19 ? i : 0, bot: 3 })),
  issues: [{ id: 'i1', at: 'store', do: 'GET /api/ebooks', code: 500, why: 'dial tcp …: i/o timeout', state: 'open', first: FROM, last: FROM, n: 27, again: false, runs: [RUN], days: {} }], shut: [],
  jobs: [{ job: 'paper', t: FROM, end: FROM + 9, ok: true, good: FROM + 9, by: '10:15', late: false }], ...more,
})
const FORM_ITEMS = [
  { type: 'section', title: 'Về bạn', help: 'Vài câu để gọi đúng tên.' }, { type: 'short', title: 'Tên đầy đủ', need: true }, { type: 'email', title: 'Email', need: true }, { type: 'phone', title: 'Số điện thoại' }, { type: 'number', title: 'Mấy người đi cùng', min: 0, maxv: 5 }, { type: 'link', title: 'Trang cá nhân' },
  { type: 'yesno', title: 'Đã tới đây chưa?' }, { type: 'section', title: 'Buổi nghe nhạc' }, { type: 'one', title: 'Muốn nghe thể loại nào?', opts: ['Nhạc xưa', 'Jazz', 'Rock Việt', 'Cổ điển'], other: true }, { type: 'many', title: 'Mang gì tới?', opts: ['Đĩa than', 'Băng cassette', 'Loa nhỏ'] },
  { type: 'drop', title: 'Tới lúc mấy giờ?', opts: ['18:00', '19:00'] }, { type: 'grid1', title: 'Chấm các bài', rows: ['Diễm xưa', 'Take Five'], cols: ['Dở', 'Được', 'Hay', 'Rất hay'] }, { type: 'gridn', title: 'Rảnh hôm nào?', rows: ['Sáng', 'Tối'], cols: ['Thứ 6', 'Thứ 7'] },
  { type: 'scale', title: 'Thích tới đâu?', max: 10, lo: 'Không thích', hi: 'Rất thích' }, { type: 'stars', title: 'Chấm chỗ ngồi', max: 5 }, { type: 'date', title: 'Ngày sinh' }, { type: 'time', title: 'Giờ về' }, { type: 'datetime', title: 'Hẹn gọi lại' },
  { type: 'table', title: 'Đĩa cho mượn', cols: ['Tên đĩa', 'Năm', 'Ngày trả'], kinds: ['text', 'number', 'date'], max: 3 }, { type: 'file', title: 'Ảnh bìa' }, { type: 'long', title: 'Nhắn gì cho ban tổ chức' }, { type: 'sign', title: 'Ký tên', need: true }, { type: 'text', title: 'Chỉ dùng cho buổi này.' },
].map((x, i) => ({ id: `q${i}`, ...x }))
const FORM = { id: 'f0', code: 'victoria', title: 'Đăng ký buổi nghe nhạc cuối năm', desc: 'Mỗi người điền một tờ.', look: 'victoria', lang: 'vi', way: 'paper', open: true, items: FORM_ITEMS, rev: 1, created: '2026-12-24T10:00:00Z', updated: '2026-12-24T10:00:00Z' }
const FORM_ANSWERS = Array.from({ length: 9 }, (_, i) => ({ id: `a${i}`, at: '2026-12-24T10:00:00Z', vals: { q1: `Khách ${i}`, q4: i % 4, q6: i % 3 ? 'yes' : 'no', q8: i ? [['Nhạc xưa', 'Jazz', 'Rock Việt'][i % 3]] : [], ...(i ? {} : { 'q8.other': 'Bolero' }), q9: ['Loa nhỏ'], q11: ['Hay', 'Được'], q12: [['Thứ 7'], ['Thứ 6']], q13: 6 + i % 5, q14: 3 + i % 3, q15: '1990-04-12', q18: [['Abbey Road', '1969', '2027-01-05']], q20: 'Cho mình ngồi gần loa nhé.' } }))
// The two sources of the tabs arXiv and Top 10, in the shape nginx passes on (/feeds/). DAIR.AI has no file for this year yet, as in the first days of January.
const ago = h => new Date(Date.now() - h * 3600_000).toISOString().slice(0, 19) + 'Z', YEAR = new Date().getFullYear()
const entry = (n, h, title, cat, more = '') => `<entry><id>http://arxiv.org/abs/2612.${String(n).padStart(5, '0')}v1</id><title>${title}</title><published>${ago(h)}</published><summary>We present a system. ${'It works on real machines and costs less than before. '.repeat(8)}${more}</summary>${['An Nguyen', 'Bo Li', 'Cy Diaz', 'Di Roy', 'Ed Fox'].map(a => `<author><name>${a}</name></author>`).join('')}<arxiv:primary_category term="${cat}"/></entry>`
const arxivFeed = (topic, page) => `<?xml version="1.0" encoding="UTF-8"?><feed xmlns="http://www.w3.org/2005/Atom" xmlns:arxiv="http://arxiv.org/schemas/atom">${page ? entry(1, 1, 'Newest paper: a \\textbf{fast} agent', 'cs.SE') + entry(900 + page, 90, 'An older paper', 'cs.RO') : [
  entry(1, 1, 'Newest paper: a \\textbf{fast} agent', 'cs.SE', 'Code: https://github.com/lab/agent.'), entry(2, 2, 'A theorem about groups', 'math.GR'),
  entry(3, 3, '&lt;img src=x onerror="window.hacked=1"&gt; in a title', 'cs.CR'), ...Array.from({ length: 24 }, (_, i) => entry(10 + i, 20 + i * 2, `${topic} paper ${i} with a title that runs over two lines on a phone`, 'cs.AI'))].join('')}</feed>`
const weekRows = w => Array.from({ length: 10 }, (_, i) => `| ${i + 1}) **${w} paper ${i + 1}** - What the paper asks and what it found, in two plain sentences. It is short.${i < 7 ? ' <br>● Results: 40% cheaper.  <br>● Why it matters: Less waiting. ' : ''} | [Paper](https://academy.dair.ai/papers/p-2612.0000${i}), [Tweet](https://x.com/a/status/${i}) |`).join('\n')
const DAIR = ['December 14 - December 20', 'December 7 - December 13'].map((d, i) => `## Top AI Papers of the Week (${d}) - ${YEAR - 1}\n| **Paper**  | **Links** |\n| --- | --- |\n${weekRows(['New', 'Old'][i])}\n`).join('\n')
// What an agent wrote about two of those papers (scripts/papers-digest.py): the first on arXiv, the first of the week
const DIGESTS = Object.fromEntries(['2612.00001', '2612.00000'].map(id => [id, { s: 'Nhóm tác giả làm ra một hệ thống chạy được trên máy thật và rẻ hơn trước. <b>Chữ lạ</b>', u: 'Hợp với đội phần mềm nhỏ muốn giảm chi phí.', by: 'agy' }]))
const COVER = '<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"><rect width="96" height="96" fill="#c84"/></svg>'
// Real PNG covers that stress the cover-colour engine (album c_<kind>, track tc_<kind>); c_none has no cover at all.
const png = (w, h, px) => {
  const raw = Buffer.alloc((w * 3 + 1) * h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw.set(px(x, y), y * (w * 3 + 1) + 1 + x * 3)
  const chunk = (type, data) => { const len = Buffer.alloc(4), crc = Buffer.alloc(4), td = Buffer.concat([Buffer.from(type), data]); len.writeUInt32BE(data.length); crc.writeUInt32BE(zlib.crc32(td)); return Buffer.concat([len, td, crc]) }
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr.set([8, 2, 0, 0, 0], 8)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))])
}
const COVERS = {
  light: png(96, 96, (x, y) => (y % 12 < 3 && x > 10 && x < 86 && y > 50) ? [70, 70, 74] : [246, 243, 235]),   // paper sleeve, a few dark text lines
  dark: png(96, 96, (x, y) => (x - 60) ** 2 + (y - 40) ** 2 < 200 ? [120, 10, 20] : [12, 12, 16]),             // near-black, one deep red dot
  red: png(96, 96, (x, y) => [255, Math.round((x + y) * 1.3), 20]),                                          // saturated red → yellow
  neon: png(96, 96, x => [Math.round(x * 2.6), 235, 255 - Math.round(x * 0.6)]),                             // bright cyan → lime
  split: png(96, 96, x => x < 48 ? [255, 255, 255] : [0, 0, 0]),                                            // half white, half black
}
const coverTrack = kind => ({ id: `tc_${kind}`, album_id: `c_${kind}`, title: `Bìa ${kind} — Ánh đèn thành phố`, track_num: 1, duration_s: 240, artist_id: 'ar1', artist_name: 'Nghệ sĩ thử màu', album_title: `Album ${kind}` })
// 10 s of silence, so the player loads normally instead of showing its error message
const wav = (rate, n) => { const b = Buffer.alloc(44 + n, 128); b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40); return b }
const WAV = wav(8000, 80_000)
const WAV_LONG = wav(3000, 900_000)   // 5 min: the colour tracks must not end (and change) while they are measured
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2' }
let release = 0
const server = http.createServer((q, s) => {
  const u = new URL(q.url, 'http://x')
  const send = (code, type, body) => { s.writeHead(code, { 'content-type': type }); s.end(body) }
  if (/^\/(api|media)\//.test(u.pathname)) {
    if (q.method !== 'GET') return send(204, 'text/plain')
    // Every third track has no cover, like the real library
    const kind = u.pathname.match(/\/(?:covers|track-covers)\/t?c_(\w+)/)?.[1]
    if (kind) return COVERS[kind] ? send(200, 'image/png', COVERS[kind]) : send(404, 'text/plain', '')
    const cover = u.pathname.match(/\/track-covers\/t(\d+)/)
    if (cover) return cover[1] % 3 ? send(200, 'image/svg+xml', COVER) : send(404, 'text/plain', '')
    if (/\/(covers|artist-images|video-posters|ebook-covers)\//.test(u.pathname)) return send(200, 'image/svg+xml', COVER)
    if (u.pathname.startsWith('/media/audio/')) return send(200, 'audio/wav', u.pathname.includes('tc_') ? WAV_LONG : WAV)
    if (u.pathname.startsWith('/media/')) return send(404, 'text/plain', '')
    const p = u.pathname.replace(/^\/api(\/v1)?/, '')
    const hit = API.find(([re]) => re.test(p))
    return send(200, 'application/json', JSON.stringify(hit ? hit[1](u) : []))
  }
  const feed = u.pathname.match(/^\/feeds\/(?:arxiv\/(\w+)\/(\d)|dair\/(\d+))$/)
  if (feed) return feed[1] ? send(200, 'application/atom+xml', arxivFeed(feed[1], +feed[2])) : +feed[3] === YEAR - 1 ? send(200, 'text/plain; charset=utf-8', DAIR) : send(404, 'text/plain', '')
  if (u.pathname === '/bao/papers.json') return send(200, 'application/json', JSON.stringify(DIGESTS))
  if (u.pathname === '/sw7.js') { s.setHeader('cache-control', 'no-cache'); return send(200, 'text/javascript', `${fs.readFileSync(path.join(DIST, 'sw7.js'), 'utf8')}\n// ${release}`) }   // FE-M04 brings out a new version
  let f = path.join(DIST, decodeURIComponent(u.pathname))
  if (!f.startsWith(DIST) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, 'index.html')
  if (/^\/looks\/.*\.webp$/.test(u.pathname)) s.setHeader('cache-control', 'public, max-age=86400')   // as nginx.conf does
  if (u.pathname.startsWith('/assets/') && !f.endsWith('index.html')) s.setHeader('cache-control', 'public, max-age=31536000, immutable')   // as nginx.conf does
  const give = () => send(200, TYPES[path.extname(f)] ?? 'application/octet-stream', fs.readFileSync(f))
  if (q.headers['x-slow-pictures'] && /\.(webp|svg)$/.test(f)) setTimeout(give, 350 + 500 * Math.random()); else give()
})
await new Promise(r => server.listen(0, '127.0.0.1', r))
const BASE = `http://127.0.0.1:${server.address().port}`
// Playwright tells the browser to keep its drawing memory in /tmp, a disk here: 266 MB/s of writes, and two runs side by side waited on the disk (FE-A25: 23 s alone, 170 s with its self-test). With room in /dev/shm it stays in memory.
const SHM = (() => { try { const f = fs.statfsSync('/dev/shm'); return f.bavail * f.bsize > 2 ** 31 ? { ignoreDefaultArgs: ['--disable-dev-shm-usage'] } : {} } catch { return {} } })()
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'], ...SHM, handleSIGTERM: false, handleSIGINT: false })   // the moving photos (FE-A16) need WebGL.catch(e => die(e.message))

// ── Page helpers ──
/** In the page, for Trang chủ: ROOM() = what is wrong with the picture and its signs, CARDS() = with the open corner, CORNERS(fn) = fn() with each corner open in turn. */
const CARDS = () => {
  const box = e => e.getBoundingClientRect(), words = e => { const r = document.createRange(); r.selectNodeContents(e); return box(r) }, all = s => [...document.querySelectorAll(s)]
  const until = async f => { for (const end = Date.now() + 20000; Date.now() < end;) { if (f()) return true; await new Promise(r => setTimeout(r, 8)) } return f() }   // no frames here: a busy machine can hold one back for seconds
  window.SETTLE = () => { for (const x of document.getAnimations()) if (Number.isFinite(x.effect?.getComputedTiming().endTime)) x.finish() }
  window.PICTURE = async () => { for (const end = Date.now() + 8000; Date.now() < end && !document.querySelector('.room-pic img').naturalWidth;) await new Promise(r => setTimeout(r, 30)) }
  window.ROOM = () => {
    SETTLE()
    const bad = [], pic = document.querySelector('.room-pic img'), q = box(pic), signs = all('.room-sign'), wide = Math.min(innerWidth, innerHeight), end = Math.min(innerHeight, ...all('.pbar, .mini').map(e => box(e).top).filter(Boolean))
    if (!pic.naturalWidth) bad.push('the picture of the room did not load')
    const own = `/looks/room/${document.documentElement.dataset.theme ?? 'tron'}.webp`; if (!pic.currentSrc.split('?')[0].endsWith(own)) bad.push(`the room is ${pic.currentSrc.split('/').pop()}, not the one of this look`)
    if (q.width < wide * .62) bad.push(`the room is small, ${Math.round(q.width)} px on a screen of ${wide}`)
    if (signs.length !== 4) bad.push(`${signs.length} signs, expected 4`)
    signs.forEach((e, i) => {
      const r = box(e), spot = box(e.parentElement), name = e.querySelector('.place-name'), n = words(name), at = `the sign "${name.textContent}"`
      if (r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > end) bad.push(`${at} runs off the screen`)
      if (n.left < r.left || n.right > r.right || n.height > parseFloat(getComputedStyle(name).fontSize) * 2) bad.push(`${at} is cut or on two lines`)
      if (spot.width < 44 || spot.height < 44) bad.push(`${at}: its corner is ${Math.round(spot.width)}x${Math.round(spot.height)}`)
      const x = r.left + r.width / 2, y = r.top + r.height / 2; if (x < spot.left || x > spot.right || y < spot.top - 8 || y > spot.bottom + 8) bad.push(`${at} hangs away from its corner`)
      for (const f of signs.slice(i + 1)) { const z = box(f); if (r.left < z.right && z.left < r.right && r.top < z.bottom && z.top < r.bottom) bad.push(`${at} covers another`) }
      const hit = document.elementFromPoint(x, y); if (!e.parentElement.contains(hit)) bad.push(`${at} cannot be pressed, ${hit?.className} lies over it`)
    })
    const last = all('.recent a'); if (last.length !== 3) bad.push(`${last.length} doors under "Vừa mở", expected 3`)
    for (const e of last) { const r = box(e), n = words(e); if (n.right > r.right - 1 || r.height < 44) bad.push(`"${e.textContent}" under "Vừa mở" is cut or too low`); if (r.bottom > end + 1) bad.push(`"${e.textContent}" under "Vừa mở" ends at ${Math.round(r.bottom)}, the screen at ${Math.round(end)}`) }
    return bad
  }
  window.CARDS = which => {   // CARDS(true): the cards that open around the mouse. CORNERS calls it with the name of the open corner
    const flower = which === true
    SETTLE()
    const bad = [], sheet = document.querySelector(flower ? '.bloom' : '.corner-sheet'); if (!sheet) return ['no corner is open']
    const q = flower ? { left: 0, top: 0, right: innerWidth, bottom: innerHeight } : box(sheet), corner = new URLSearchParams(location.search).get('goc'), spot = !flower && box(document.querySelector(`[data-place="${corner}"]`))
    if (q.top < 0 || q.bottom > innerHeight + 1 || q.left < 0 || q.right > innerWidth + 1) bad.push(`${corner}: the cards run off the screen`)
    // the corner itself stays in sight: its middle lies in what the cards leave free
    const x = spot.left + spot.width / 2, y = spot.top + spot.height / 2; if (!flower) if (x < 0 || y < 0 || x > innerWidth || y > innerHeight || (x > q.left && x < q.right && y > q.top && y < q.bottom)) bad.push(`${corner}: the corner is not in sight beside its cards`)
    for (const d of sheet.querySelectorAll('.home-tile')) {
      const c = box(d), art = d.querySelector('.hub-art'), a = box(art), name = d.querySelector('.hub-name'), n = words(name), line = d.querySelector('.hub-line'), l = line && words(line), at = `"${d.dataset.door ?? name.textContent}"`, below = n.top > c.top + c.height / 2
      if (c.right > q.right + 1 || c.left < q.left - 1 || c.top < q.top - 1) bad.push(`${at} is outside its corner`)
      if (c.width < (innerWidth < 900 && sheet.querySelectorAll('.home-tile').length > 6 ? 92 : 100) || c.height < 88) bad.push(`${at} is too small, ${Math.round(c.width)}x${Math.round(c.height)}`)
      if (n.left < c.left - .5 || n.right > c.right - 1 || n.height > parseFloat(getComputedStyle(name).fontSize) * 2) bad.push(`the name of ${at} is cut or on two lines`)
      if (l?.width && (l.left < c.left - .5 || l.right > c.right - 1)) bad.push(`the line of ${at} is cut`)
      if (d.matches('.hub-paper')) continue
      if (below && n.top < a.bottom - 3) bad.push(`the name of ${at} lies on its picture`)
      const low = Math.max(below ? n.bottom : 0, l?.width ? l.bottom : 0) || a.bottom
      if (low > c.bottom + 1) bad.push(`the words of ${at} end below its card`)
      if (c.bottom - low > 28) bad.push(`${at}: ${Math.round(c.bottom - low)} px empty at the bottom`)
      if (a.height < 40 || a.height < a.width * .24) bad.push(`the picture of ${at} is squashed, ${Math.round(a.width)}x${Math.round(a.height)}`)
    }
    return bad
  }
  window.CORNERS = async fn => {
    const out = []
    for (const b of all('[data-place]')) {
      b.click(); if (!await until(() => document.querySelector('.corner-sheet'))) { out.push(`${b.dataset.place}: pressing it opens nothing`); continue }
      await new Promise(r => requestAnimationFrame(r)); out.push(...await fn(b.dataset.place))
      document.querySelector('.corner-sheet .ui-icon-btn').click(); if (!await until(() => !document.querySelector('.corner-sheet'))) { out.push(`${b.dataset.place}: it does not close`); break }
    }
    return out
  }
}
/** fn over a list, eight at a time: forty pages at once are slower than forty in turn, and run into the time limits. */
const inTurn = async (list, fn, n = 8) => { const out = [], left = [...list.entries()]; await Promise.all(Array.from({ length: n }, async () => { for (let x; (x = left.shift());) out[x[0]] = await fn(x[1]) })); return out }
/** Which corner a page lies behind; opens it and presses the card. */
const cornerOf = href => /^\/explore/.test(href) ? 'window' : /^\/(notes|ai)/.test(href) ? 'desk' : /^\/system/.test(href) ? 'cabinet' : 'nook'
const enter = async (p, href) => { await p.locator(`[data-place="${cornerOf(href)}"]`).click(); await p.locator(`.home-tile[href="${href}"]`).click() }
const PHONE = { viewport: { width: 393, height: 852 }, isMobile: true, hasTouch: true }, DESKTOP = { viewport: { width: 1440, height: 900 } }
// At most 8 pages at a time, so a slow machine does not change the result
let free = 8
const queue = []
const open = async (route, o = {}) => {
  if (free) free--; else await new Promise(r => queue.push(r))
  const release = () => { const next = queue.shift(); if (next) next(); else free++ }
  // a page that fails to open must give its slot back, or every later check waits forever
  let p
  try { p = await openNow(route, o) } catch (e) { release(); throw e }
  p.context().once('close', release)
  return p
}
/** The door to AGs (agents/), played: password x, one machine that is on with four sessions and one that is off. Keeps what was asked, sent and typed. */
const agsDoor = async p => {
  let me = { up: true, in: false, until: 0 }, ask = true
  const got = { asked: [], sent: [], typed: [], set: x => { me = { ...me, ...x } } }, one = (id, x) => ({ id, agent: 'claude', alive: true, ask: false, busy: false, conv: '', cwd: '/home/ai/nha-bep', name: '', title: '', created: 1, structured: false, rmode: '', ...x })
  const sessions = () => [one('s2', { agent: 'codex', cwd: '/home/ai/mot-thu-muc-co-cai-ten-rat-dai-khong-co-khoang-trang-nao', created: 9 }), one('s1', { conv: 'c1', structured: true, ask }), one('s3', { agent: 'shell', title: 'Khối: Kho dữ liệu' }), one('s4', { alive: false, title: 'đã đóng từ lâu' })]
  const items = [{ id: 'a', t: 'user', text: 'Máy giặt kêu to' }, { id: 'b', t: 'tool', name: 'Bash', input: '{"command":"ls"}' }, { id: 'c', t: 'assistant', text: 'Tôi cần **xoá** thư mục cũ.' }], state = () => ({ alive: true, busy: ask, pending: ask ? [{ id: 'q1', kind: 'perm', tool: 'Bash', input: { command: 'rm -r giat', description: 'Xoá thư mục cũ' } }] : [] })
  await p.routeWebSocket(/\/api\/v1\/agents\//, ws => { if (ws.url().includes('/term')) { ws.send(Buffer.from('nha-bep$ ')); ws.onMessage(m => { const x = JSON.parse(m); if (x.type === 'input') got.typed.push(x.data) }) } })
  await p.route(/\/api\/v1\/agents\//, r => {
    const q = r.request(), u = new URL(q.url()).pathname.replace('/api/v1/agents', ''), b = q.method() === 'POST' ? q.postDataJSON() : null, say = (x, status = 200) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(x) }); got.asked.push(u)
    if (u === '/me') return say(me); if (u === '/login') { if (b.password !== 'x') return say({ error: 'wrong' }, 401); me = { ...me, in: true, until: Date.now() + 1e7 }; return say(me) }
    const block = u.match(/^\/block\/(\w+)/)?.[1]; if (block) got.sent.push({ do: 'block', block, ok: me.in }); if (!me.in) return say({ error: 'login' }, 401); if (block) return say({ machine: 'm1', session: 's3' })
    if (u === '/machines') return say([{ id: 'm1', name: 'May-nha', online: true }, { id: 'm2', name: 'May-cu', online: false }]); if (u === '/sessions') return say([{ machine_id: 'm1', sessions: sessions() }]); if (u.endsWith('/names')) return say({ c1: 'Sửa máy giặt' })
    const call = u.split('/call/')[1]; if (call && call !== 'chat.read' && call !== 'runner.state') got.sent.push({ do: call, ...b }); if (call === 'runner.answer') ask = false
    return say(call === 'chat.read' ? b.after ? { items: [], next: 3, first: 0, more: false } : { items, next: 3, first: 0, more: false } : call?.startsWith('runner.') ? state() : {})
  })
  return got
}
/** open → fn(page) → always close (a throwing check must not keep its slot). */
const withPage = async (route, o, fn) => { const p = await open(route, o); try { return await fn(p) } finally { await p.context().close().catch(() => {}) } }
const openNow = async (route, { device = PHONE, theme = 'tron', bug = {}, player = false, store = {}, feel = false, wait = '[data-track-row]' } = {}) => {
  const ctx = await browser.newContext({ ...device, serviceWorkers: 'block' })
  await ctx.route(u => u.origin !== BASE, r => r.abort())
  const ls = { 'cozyroom-theme': theme, ...store }
  if (player) ls['hs-player'] = JSON.stringify({ track: TRACKS[0], queue: TRACKS.slice(0, 5), queueIdx: 0, progress: 0, repeat: 'off', shuffleMode: 'off', quality: 'auto' })
  await ctx.addInitScript(o => { for (const [k, v] of Object.entries(o)) if (v !== null) localStorage.setItem(k, v) }, ls)   // theme: null = never chose a look
  await ctx.addInitScript(CARDS)
  if (!feel) await ctx.addInitScript(() => { const go = Element.prototype.animate; Element.prototype.animate = function (k, o) { return go.call(this, k, [k].flat().every(f => f && Object.keys(f).every(x => ['scale', 'offset', 'easing'].includes(x))) ? { ...o, duration: 1 } : o) } })   // a button that is still springing back is a pixel or two too small: only FE-A51 looks at the press itself
  if (route.startsWith('/notes/forms')) await ctx.addInitScript(() => sessionStorage.setItem('cozyroom_owner_password', 'x'))
  if (bug.js) await ctx.addInitScript(bug.js)
  const p = await ctx.newPage()
  try { return await load(p, route, bug, wait, theme, device) } catch (e) { await ctx.close().catch(() => {}); throw e }
}
const load = async (p, route, bug, wait, theme, device) => {
  p.setDefaultTimeout(15_000)
  p.api = {}
  p.errors = []
  p.on('pageerror', e => p.errors.push(e.message.split('\n')[0]))
  p.on('request', r => { const u = new URL(r.url()); if (/^\/api\//.test(u.pathname) && r.method() === 'GET') { const w = u.searchParams.get('w'), k = u.pathname + (w ? `?w=${w}` : ''); p.api[k] = (p.api[k] ?? 0) + 1 } })   // a cover in another size is another picture
  await p.goto(BASE + route)
  if (bug.css) await p.addStyleTag({ content: bug.css })
  await p.locator(wait).first().waitFor({ state: 'attached' })
  // Judge the finished page: on a busy machine a cover that is still loading would hide a fault
  await p.waitForFunction(() => [...document.images].every(i => { const r = i.getBoundingClientRect(); return i.complete || r.top > innerHeight || r.left > innerWidth }))
  await p.waitForTimeout(700)
  if (SHOTS && !SELF) { fs.mkdirSync(SHOTS, { recursive: true }); await p.screenshot({ path: path.join(SHOTS, `${route.replace(/\W+/g, '_')}-${theme}-${device === PHONE ? 'phone' : 'desktop'}.png`) }) }
  return p
}
// What sounds right now. Background sounds are refused before the first touch, as every browser does; songs are let through.
const EARS = () => {
  const all = window.ears = new Set(), P = HTMLMediaElement.prototype, play = P.play, pause = P.pause; let touched = false
  for (const g of ['pointerup', 'touchend', 'keydown']) window.addEventListener(g, () => { touched = true }, true)
  P.play = function () { all.add(this); if (!this.src.includes('/ambient-sounds/')) { this.heard = true; return play.call(this) } if (!touched) return Promise.reject(new DOMException('no touch yet', 'NotAllowedError')); this.heard = true; return Promise.resolve() }
  P.pause = function () { this.heard = false; return pause.call(this) }
}
const HEARD = () => [...window.ears].filter(e => e.heard).map(e => e.src.includes('/ambient-sounds/') ? e.src.split('/').pop() : 'SONG').join()
const FREEZE = '*,*::before,*::after{animation-play-state:paused!important;transition:none!important}'
// Pixels of two screenshots, decoded by the browser itself
const pixels = (p, buf) => p.evaluate(async b64 => {
  const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode()
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height
  const g = c.getContext('2d'); g.drawImage(im, 0, 0); return Array.from(g.getImageData(0, 0, c.width, c.height).data)
}, buf.toString('base64'))

// The share of pixels that differ between two screenshots, counted in the page: through JSON half a million numbers held up every other page, and a menu was "gone" after 15 s
const differ = (p, one, two) => p.evaluate(async two => {
  const [a, b] = await Promise.all(two.map(async b64 => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); return g.getImageData(0, 0, c.width, c.height).data }))
  let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 12) n++
  return n / (a.length / 4)
}, [one.toString('base64'), two.toString('base64')])

// Only the listed pixels of a screenshot (a full-screen array through JSON takes seconds per page)
const pixelsAt = (p, buf, pts) => p.evaluate(async ([b64, pts]) => {
  const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode()
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0)
  return pts.map(([x, y]) => Array.from(g.getImageData(Math.min(c.width - 1, Math.round(x)), Math.min(c.height - 1, Math.round(y)), 1, 1).data.slice(0, 3)))
}, [buf.toString('base64'), pts])
// Now Playing is opened the way the family opens it: a tap on the mini player (phone) / player bar (desktop).
// Its pages load still (FREEZE, and play() refused as when iOS blocks autoplay — the restored song stays paused):
// in software-rendered headless pages a spinning record or a ticking seek bar re-composites the blurred ambient
// every frame, and a few such pages starve the screenshots of every other check.
const STILL = bug => ({ ...bug, css: FREEZE + (bug.css ?? ''), js: "HTMLMediaElement.prototype.play = function () { return Promise.reject(new DOMException('autoplay blocked', 'NotAllowedError')) };" + (bug.js ?? '') })
const OPENER = { phone: '.mini-open', desktop: '.pbar-open' }
// rooms whose only (or first) page is titled with the room's own name
const TWINS = ['/video', '/read/books', '/read/comics', '/notes']
const devName = d => d === PHONE ? 'phone' : 'desktop'
const openNpo = async (p, device) => {
  const o = p.locator(OPENER[devName(device)])
  await o.click({ timeout: 5000 }).catch(() => o.click({ force: true }))
  await p.locator('.npo').waitFor()
  await p.waitForTimeout(800)   // entrance animation done
}
// The old fault, put back for --self-test: when Now Playing closes, an invisible copy of it stays on the page
const NPO_LEFT_BEHIND = `new MutationObserver(ms => { for (const m of ms) for (const n of m.removedNodes) if (n.classList?.contains('npo') && !document.querySelector('.npo')) { const c = n.cloneNode(true); c.className = 'npo'; c.removeAttribute('inert'); c.style.cssText += ';opacity:0;transform:none;pointer-events:auto;visibility:visible'; document.querySelector('.app-shell')?.append(c) } }).observe(document, { subtree: true, childList: true })`
// In the page: text boxes of Now Playing (colour, sample points where the text is on top) — measure.mjs method
const npoTextBoxes = () => {
  const out = [], parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [v[0], v[1], v[2], v.length > 3 ? v[3] : 1] }
  const w = document.createTreeWalker(document.querySelector('.npo'), NodeFilter.SHOW_TEXT)
  const seen = new Set()
  while (w.nextNode()) {
    const n = w.currentNode, el = n.parentElement
    if (!n.textContent.trim() || !el || seen.has(el) || el.closest('[aria-hidden="true"],[inert]')) continue
    seen.add(el)
    const rg = document.createRange(); rg.selectNodeContents(n)
    const r = rg.getBoundingClientRect()
    if (r.width < 2 || r.height < 2 || r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) continue
    let op = 1; for (let e = el; e && e.nodeType === 1; e = e.parentElement) op *= +getComputedStyle(e).opacity
    const cs = getComputedStyle(el), fg = parse(cs.color)
    if (!fg || fg[3] === 0 || op < .05) continue
    const pts = []
    for (let i = 1; i <= 5; i++) for (let j = 1; j <= 3; j++) {
      const x = r.left + r.width * i / 6, y = r.top + r.height * j / 4
      if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue
      const top = document.elementFromPoint(x, y); if (top && (el.contains(top) || top.contains(el))) pts.push([x, y])
    }
    if (!pts.length) continue
    const scale = el.offsetHeight ? r.height / el.offsetHeight : 1, size = parseFloat(cs.fontSize) * Math.min(1, scale), wt = +cs.fontWeight || 400
    out.push({ fg: [fg[0], fg[1], fg[2], fg[3] * op], pts, large: size >= 24 || (size >= 18.66 && wt >= 700), d: (el.className || el.tagName) + ' "' + n.textContent.trim().slice(0, 18) + '"' })
  }
  return out
}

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
const firstOf = { '/music': '[data-album-tile]', '/music/albums': '[data-album-tile]', '/music/artists': '.mu-lrow', '/notes': '.nt-gate input', '/ai': '.as-input', '/system/tools': '.mcp-search' }

// ── Checks: each returns a list of violations. `bug` puts the original fault back (--self-test). ──
// FE-M04 after a deploy: this tab runs the OLD build, so every /assets/ file it has not fetched yet is gone (404).
// `persistent` = the chunk is missing in the new build too. Counts real page loads (reloads) after the first.
const STALE_ROUTE = '/read/books'   // a lazy route (AppRoutes.tsx)
const staleChunk = (bug, persistent) => withPage('/', { bug, wait: '.room-spot' }, async p => {
  const bad = []
  const have = new Set(await p.evaluate(() => performance.getEntriesByType('resource').map(e => new URL(e.name).pathname).filter(u => u.startsWith('/assets/'))))
  let gone = true, loads = 0
  p.on('domcontentloaded', () => { loads++; if (!persistent) gone = false })   // the new index.html: its chunks exist
  await p.context().route(u => u.pathname.startsWith('/assets/'), r => gone && !have.has(new URL(r.request().url()).pathname) ? r.fulfill({ status: 404, contentType: 'text/plain', body: '' }) : r.continue())
  await enter(p, STALE_ROUTE)
  const want = persistent ? '.route-failed' : '[data-shelf-grid]'
  const shown = await p.waitForFunction(([r, w]) => location.pathname === r && document.querySelector(w), [STALE_ROUTE, want], { timeout: 10_000 }).then(() => true, () => false)
  await p.waitForTimeout(2500)   // a reload loop would show up here
  const root = await p.evaluate(() => ({ kids: document.getElementById('root')?.childElementCount ?? 0, text: document.querySelector('.app-main')?.innerText.trim().slice(0, 80) ?? '' })).catch(() => ({ kids: 0, text: '' }))
  if (!shown) bad.push(persistent ? `chunk still missing: no readable message on ${STALE_ROUTE} (main shows "${root.text}")` : `chunk gone after a deploy: ${STALE_ROUTE} did not open after the reload (main shows "${root.text}")`)
  if (loads !== 1) bad.push(`${loads} page reloads, expected exactly 1${loads > 1 ? ' (reload loop)' : ''}`)
  if (!root.kids) bad.push('blank page: #root is empty')
  return bad
})

// every theme, read from the app itself: a new one is checked without touching this file
const GALLERY = [...fs.readFileSync(path.join(HERE, '../src/gallery.gen.ts'), 'utf8').matchAll(/^ {2}\['(g-\w+)'/gm)].map(m => m[1])   // the looks with a css file of their own (FE-A24)
const LOOKS = fs.readFileSync(path.join(HERE, '../src/theme.ts'), 'utf8').match(/THEMES: Theme\[\] = \[([^\]]+)\]/)[1].match(/[\w-]+/g)
const DESKS = ['microsoft', 'macos', 'gnome', 'liquidglass', 'chill']   // three desktops, Liquid Glass and Chill: a background of their own and no carved frame
const STYLES = ['skeuomorphism', 'glassmorphism', 'webbrutalism', 'neobrutalism', 'y2k', 'frutigeraero', 'flatdesign', 'modernism', 'claymorphism', 'vernacularweb', 'aqua', 'windowsaero', 'youtube', 'atlas']   // styles of screen design: known by what a door is made of
const PLACES = LOOKS.filter(t => !['neomorphism', 'noir', 'minimalism', 'navyline', 'zen', ...DESKS, ...STYLES].includes(t))   // the ones with a frame and a backdrop

const CHECKS = {
  'FE-A07 a field draws one outline': {
    bug: { css: '.sf{box-shadow:inset 0 0 0 1px #888!important}.sf .sf-input{border:1px solid #888!important}' },
    run: async bug => (await Promise.all(LOOKS.flatMap(theme => [PHONE, DESKTOP].flatMap(device => ['/music/tracks', '/music/search?q=bai', '/notes', '/ai', '/system/tools'].map(async route => {
      const bad = []
      const p = await open(route, { theme, device, bug, wait: firstOf[route] })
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
    bug: { js: "new MutationObserver(() => { const m = document.querySelector('.app-dock'); if (m && !m.querySelector('.twice')) m.insertAdjacentHTML('beforeend', '<input type=search class=twice><input type=search class=twice>') }).observe(document, { subtree: true, childList: true })" },
    run: async bug => (await Promise.all(ROUTES.map(async r => {
      const p = await open(r, { bug, wait: firstOf[r] })
      const n = await p.locator('input[type=search]').evaluateAll(l => l.filter(e => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.getBoundingClientRect().width > 0).map(e => e.className))
      await p.context().close(); return n.length > 1 ? [`${r}: ${n.length} (${n.join(', ')})`] : []
    }))).flat(),
  },
  'FE-A09 a list row has one secondary button, at least 44 px': {
    bug: { css: '[data-row-more]{width:24px!important;height:24px!important}' },
    run: async bug => (await Promise.all(ROUTES.slice(0, 3).map(async r => {
      const p = await open(r, { bug })
      const bad = await p.locator('[data-track-row]').first().evaluate(row => {
        // the row itself is one play button ([data-row-main]); every other button is a secondary one
        const b = [...row.querySelectorAll('button:not([data-row-main])')].filter(e => e.checkVisibility()).map(e => { const q = e.getBoundingClientRect(); return [Math.round(q.width), Math.round(q.height)] })
        return [b.length > 1 && `${b.length} buttons in one row`, ...b.filter(([w, h]) => w < 44 || h < 44).map(([w, h]) => `button ${w}x${h}`)].filter(Boolean)
      })
      await p.context().close(); return bad.map(x => `${r}: ${x}`)
    }))).flat(),
  },
  'FE-A10 on a phone the first song starts in the top quarter of the screen': {
    bug: { css: '.tl-sort{margin-bottom:120px!important}' },
    run: async bug => {
      const p = await open('/music/tracks', { bug })
      const y = await p.locator('[data-track-row]').first().evaluate(e => Math.round(e.getBoundingClientRect().top))
      await p.context().close(); return y > 852 / 4 ? [`first song starts at ${y}px, allowed ${852 / 4}px`] : []
    },
  },
  'FE-A11 mini-player text stays readable over the moving progress fill': {
    bug: { css: '.mini .mini-artist{color:rgba(128,128,128,.6)!important}' },
    run: async bug => (await Promise.all(LOOKS.map(async theme => {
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
    bug: { js: NPO_LEFT_BEHIND },
    run: async bug => (await Promise.all([PHONE, DESKTOP].map(device => withPage('/', { device, bug: STILL(bug), player: true, wait: OPENER[devName(device)] }, async p => {
      await openNpo(p, device)
      await p.locator('.npo-close').click()
      await p.waitForTimeout(900)
      const [n, all, left] = await p.evaluate(() => {
        let n = 0, all = 0
        for (let x = 10; x < innerWidth; x += 40) for (let y = 10; y < innerHeight; y += 40) { all++; if (document.elementFromPoint(x, y)?.closest('.npo')) n++ }
        // FE-S02: closed = unmounted, or inert AND not visible
        const left = [...document.querySelectorAll('.npo')].filter(e => !(e.closest('[inert]') && getComputedStyle(e).visibility === 'hidden')).length
        return [n, all, left]
      })
      return [n && `${devName(device)}: ${n} of ${all} points are covered by the closed .npo`, left && `${devName(device)}: ${left} closed .npo still mounted without inert + visibility:hidden`].filter(Boolean)
    })))).flat(),
  },
  'FE-S03 Esc closes now playing and gives focus back to the button that opened it': {
    // the old focus fault: nothing moves focus back, it falls to <body>
    bug: { js: 'HTMLElement.prototype.focus = function () {}' },
    run: async bug => (await Promise.all([PHONE, DESKTOP].map(device => withPage('/', { device, bug: STILL(bug), player: true, wait: OPENER[devName(device)] }, async p => {
      await openNpo(p, device)
      const inside = await p.evaluate(() => !!document.activeElement?.closest('.npo'))
      await p.keyboard.press('Escape')
      await p.waitForTimeout(900)
      const [still, focus] = await p.evaluate(sel => [!!document.querySelector('.npo'), document.activeElement?.matches(sel) ? 'opener' : (document.activeElement?.className || document.activeElement?.tagName)], OPENER[devName(device)])
      return [!inside && `${devName(device)}: focus did not move into Now Playing when it opened`, still && `${devName(device)}: Esc did not close Now Playing`, focus !== 'opener' && `${devName(device)}: after Esc focus is on "${focus}", not on ${OPENER[devName(device)]}`].filter(Boolean)
    })))).flat(),
  },
  'now playing: swipe down closes it on a phone, a short drag does not': {
    bug: { js: "addEventListener('pointermove', e => e.stopPropagation(), true)" },
    run: bug => withPage('/', { bug: STILL(bug), player: true, wait: OPENER.phone }, async p => {
      await openNpo(p, PHONE)
      // a still sheet first: on a loaded machine the entrance may still be running
      await p.waitForFunction(() => !document.querySelector('.npo')?.getAnimations({ subtree: true }).some(a => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity))
      await p.evaluate(() => { window.__pe = []; for (const t of ['pointerdown', 'pointerup', 'pointercancel']) addEventListener(t, e => window.__pe.push(t), true) })
      const cdp = await p.context().newCDPSession(p)
      const drag = async (y0, y1, steps, ms) => {
        const pt = y => [{ x: 196, y }]
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: pt(y0) })
        for (let i = 1; i <= steps; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: pt(y0 + (y1 - y0) * i / steps) }); await p.waitForTimeout(ms / steps) }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      }
      const settled = (fn, arg) => p.waitForFunction(fn, arg, { timeout: 3000 }).then(() => true, () => false)
      const bad = []
      await drag(60, 100, 8, 400)                     // 40 px, slow: springs back
      if (!await settled(() => { const e = document.querySelector('.npo'); return !e || getComputedStyle(e).transform === 'none' })) bad.push(`after a short drag the sheet did not spring back (${await p.evaluate(() => window.__pe.join(' '))})`)
      if (!await p.locator('.npo').count()) bad.push('a short slow drag closed Now Playing')
      await drag(60, 520, 12, 180)                    // from the handle bar, a real swipe
      if (!await settled(() => !document.querySelector('.npo'))) bad.push(`a swipe down from the handle did not close Now Playing (${await p.evaluate(() => window.__pe.join(' '))})`)
      else if (new URL(p.url()).searchParams.has('np')) bad.push('swiped closed, but ?np= is still in the URL')
      return bad
    }),
  },
  'FE-A01 now playing text stays readable on every cover (real pixels, 3 themes)': {
    // the ambient light no longer governed: a light cover glows under light text
    bug: { css: '.npo-bg{filter:brightness(3.2) saturate(1.4)!important}' },
    run: async bug => {
      const lum = c => { const [r, g, b] = c.map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b }
      // one page per theme × device; "next" walks through the covers (light, dark, saturated, neon, half white/black, none)
      const runs = LOOKS.flatMap(theme => [[theme, PHONE, ['light', 'dark', 'red', 'neon', 'split', 'none']], [theme, DESKTOP, ['light', 'red', 'none']]])
      return (await Promise.all(runs.map(([theme, device, kinds]) => {
        const q = kinds.map(coverTrack)
        // frozen from the start: a spinning record + blur repainting in software-rendered pages starves the machine
        return withPage('/?np=lyrics', { device, theme, bug: STILL(bug), wait: '.npl-line', store: { 'lyrics-manual-translate': '1', 'hs-player': JSON.stringify({ track: q[0], queue: q, queueIdx: 0, progress: 0, repeat: 'off', shuffleMode: 'off', quality: 'auto' }) } }, async p => {
          const bad = []
          for (let n = 0; n < kinds.length; n++) {
            const kind = kinds[n], where = `${theme} ${devName(device)} cover "${kind}"`
            if (n) await p.locator('.npo-ctrls button').nth(3).click()          // next
            await p.locator('.npo-t', { hasText: `Bìa ${kind} ` }).waitFor()
            await p.locator('.npl-line').first().waitFor()
            await p.waitForTimeout(500)                                           // the new cover's grid is read
            if (kind !== 'none') await p.locator('.npo[data-tone="cover"]').waitFor()
            await p.waitForTimeout(150)
            const boxes = await p.evaluate(npoTextBoxes)
            const hide = await p.addStyleTag({ content: '.npo *{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important}' })
            await p.waitForTimeout(60)
            const px = await pixelsAt(p, await p.screenshot(), boxes.flatMap(b => b.pts))
            await hide.evaluate(e => e.remove())
            let at = 0
            for (const b of boxes) {
              let worst = 99
              for (let i = 0; i < b.pts.length; i++) {
                const bg = px[at++], a = b.fg[3], fg = bg.map((v, j) => b.fg[j] * a + v * (1 - a))
                const [l1, l2] = [lum(fg), lum(bg)]; worst = Math.min(worst, (Math.max(l1, l2) + .05) / (Math.min(l1, l2) + .05))
              }
              if (worst < (b.large ? 3 : 4.5)) bad.push(`${where}: ${b.d} ${worst.toFixed(2)}:1, needs ${b.large ? 3 : 4.5}:1`)
            }
            if (boxes.length < 8) bad.push(`${where}: only ${boxes.length} text boxes measured`)
          }
          return bad
        })
      }))).flat()
    },
  },
  'FE-S04 an open row menu hides what is behind it': {
    bug: { css: '[data-sheet]{background:var(--no-such-token)!important}' },
    run: async bug => (await inTurn([...LOOKS.map(t => [t, PHONE]), ['tron', DESKTOP]], async ([theme, device]) => {   // all at once: 41 pages, too many for a busy machine
      const p = await open('/music/tracks', { theme, device, bug })
      await p.locator('[data-track-row] [data-row-more]').first().click()
      const menu = p.locator('[data-sheet]').first()
      // frozen only once the sheet has slid in (frozen earlier, it would stay below the screen)
      await menu.waitFor(); await p.mouse.move(1, 1)
      await menu.evaluate(e => Promise.all(e.getAnimations().map(a => a.finished)))
      await p.waitForTimeout(200)
      await p.addStyleTag({ content: FREEZE }); await p.waitForTimeout(100)
      const box = await menu.boundingBox(), clip = { x: box.x + 16, y: box.y + 16, width: box.width - 32, height: Math.min(box.height - 32, device.viewport.height - box.y - 32) }
      // generous timeout: 8 pages render in software at once during the gate
      const shot = () => p.screenshot({ clip, timeout: 45_000 }), a = await shot()
      // Paint everything behind the menu in one loud colour: an opaque menu looks the same
      await p.addStyleTag({ content: '[data-track-row] *{visibility:hidden!important}[data-track-row],.mu-page,.app-main{background:#f0f!important}' })
      const pct = 100 * await differ(p, a, await shot())
      await p.context().close(); return pct > 1 ? [`${theme} ${device === PHONE ? 'phone' : 'desktop'}: the page shows through ${pct.toFixed(0)}% of the menu`] : []
    })).flat(),
  },
  'FE-S02/S03 a confirm dialog is opaque, Esc cancels it, leaves nothing behind and gives focus back': {
    bug: { js: "window.addEventListener('keydown', e => { if (e.key === 'Escape') e.stopImmediatePropagation() }, true)" },
    run: async bug => (await Promise.all([['tron', PHONE], ['gothic', PHONE], ['victoria', DESKTOP]].map(async ([theme, device]) => {
      const bad = [], at = `${theme} ${devName(device)}`
      const p = await open('/', { theme, device, bug, wait: '.room-spot' })
      const writes = []
      p.on('request', r => { if (r.method() !== 'GET') writes.push(`${r.method()} ${new URL(r.url()).pathname}`) })
      // a kanban session (the Notes page keeps it in sessionStorage), then "⋯ → Xoá ghi chú" on the first note
      await p.evaluate(() => sessionStorage.setItem('cozyroom_kanban_token', 'tok'))
      await p.goto(BASE + '/notes')
      const more = p.locator('[data-note-card] .nt-card-more').first()
      await more.click()
      await p.locator('[data-sheet] .ui-menu-item--danger').click()
      const dlg = p.locator('[data-dialog]')
      await dlg.waitFor(); await dlg.evaluate(e => Promise.all(e.getAnimations().map(a => a.finished))); await p.waitForTimeout(300)
      const st = await dlg.evaluate(d => ({
        bg: getComputedStyle(d).backgroundColor, op: getComputedStyle(d).opacity,
        inside: d.contains(document.activeElement), inert: document.getElementById('root').hasAttribute('inert'),
      }))
      const alpha = (st.bg.match(/[\d.]+/g) ?? []).map(Number)[3] ?? 1
      if (alpha < 1 || +st.op < 1) bad.push(`${at}: the dialog is see-through (${st.bg}, opacity ${st.op})`)
      if (!st.inside) bad.push(`${at}: focus is not inside the open dialog`)
      if (!st.inert) bad.push(`${at}: the page behind the open dialog is not inert`)
      await p.keyboard.press('Escape'); await p.waitForTimeout(300)
      const after = await p.evaluate(() => ({
        left: document.querySelectorAll('[data-dialog], .dlg-scrim').length, inert: document.getElementById('root').hasAttribute('inert'),
        focus: document.activeElement?.matches('[data-note-card] .nt-card-more') && document.activeElement === document.querySelector('[data-note-card] .nt-card-more'),
      }))
      if (after.left) bad.push(`${at}: Esc did not close the dialog (${after.left} node(s) left in the DOM)`)
      if (after.inert) bad.push(`${at}: the page stays inert after the dialog closed`)
      if (!after.left && !after.focus) bad.push(`${at}: focus did not go back to the ⋯ button that opened it`)
      if (writes.length) bad.push(`${at}: cancelling still sent ${writes.join(', ')}`)
      await p.context().close(); return bad
    }))).flat(),
  },
  'FE-D01 opening a page asks for the same thing at most twice': {
    bug: { js: "addEventListener('load', () => { for (let i = 0; i < 40; i++) fetch('/api/v1/playlists') })" },
    run: async bug => (await Promise.all([...ROUTES, '/?np=lyrics'].map(async r => {
      const npo = r.includes('np=')
      const p = await open(r, npo ? { bug, player: true, wait: '.npl-line' } : { bug, wait: firstOf[r] })
      if (npo) { await p.locator('.npo-seg button').first().click(); await p.waitForTimeout(300); await p.locator('.npo-seg button').nth(1).click(); await p.waitForTimeout(500) }
      // Now Playing asks for its lyrics once (the old overlay asked twice: lyrics view + vinyl line)
      const bad = Object.entries(p.api).filter(([u, n]) => n > (npo && u.includes('/lyrics/') ? 1 : 2))
      await p.context().close(); return bad.map(([u, n]) => `${r}: GET ${u} x${n}`)
    }))).flat(),
  },
  'FE-D06 a translation never lands on another line': {
    // The fault was in the pairing code, so the old build proves this one, not a style.
    run: async () => {
      const p = await open('/?np=lyrics', { player: true, wait: '.npl-line', store: { 'lyrics-manual-translate': '1' } })
      await p.locator('.npl-tr').first().waitFor({ state: 'attached' })
      const got = await p.locator('.npl-line').evaluateAll(l => l.map(e => e.textContent))
      await p.context().close()
      const bad = got.filter(x => x.includes('DỊCH NHẦM'))
      return bad.length ? bad.map(x => `wrong translation shown: "${x}"`) : got.some(x => x.includes(LINES[2]) && x.includes('DỊCH ĐÚNG')) ? [] : ['the matching line has no translation']
    },
  },
  'FE-D08 a missing cover never shows the broken-image icon, rows and cards show the designed tile': {
    bug: { js: "addEventListener('error', e => { if (e.target?.tagName === 'IMG') e.stopImmediatePropagation() }, true)" },
    run: async bug => (await Promise.all([...ROUTES, '/music/albums', '/music/artists'].map(async r => {
      const p = await open(r, { bug, wait: firstOf[r] })
      const n = await p.locator('img').evaluateAll(l => l.filter(i => i.getAttribute('src') && i.complete && !i.naturalWidth && i.checkVisibility({ opacityProperty: true, visibilityProperty: true })).length)
      // every third song / album of the fake library has no cover: those must be the designed tile (ui/Cover)
      const want = { '/music/tracks': '[data-track-row] .ui-cover--fb', '/music/albums': '[data-album-tile] .ui-cover--fb' }[r]
      const fb = want ? await p.locator(want).count() : 1
      await p.context().close(); return [n && `${r}: ${n} broken images`, !fb && `${r}: no designed no-cover tile (${want})`].filter(Boolean)
    }))).flat(),
  },
  'FE-D03 an artist with no album of their own opens (the API sends null, not [])': {
    // The fault was in the page code (null albums crashed it), so the old build proves this one.
    run: async () => {
      const p = await open('/music/artists/ar_solo', { wait: '.app-main h1, .route-failed, .ui-empty' })
      await p.waitForTimeout(300)
      const r = await p.evaluate(() => ({ failed: !!document.querySelector('.route-failed'), h1: !!document.querySelector('.app-main h1') }))
      await p.context().close()
      return [...p.errors.map(e => `page error: ${e}`), r.failed && 'the page fell back to "could not open this page"', !r.h1 && !r.failed && 'no artist header'].filter(Boolean)
    },
  },
  'FE-D02 the tunnel is down: music pages say so with a retry, no endless skeleton and no "not found"': {
    // Every /api/ answer is 502. After react-query's retries (~7 s) each page must show the designed
    // failed state (ui-empty with a button), not skeletons forever (Thư viện, Khám phá) or "not found"
    // (album, artist). The fault was in the page code, so the old build proves this one.
    run: async () => {
      const down = "{ const f = window.fetch; window.fetch = (u, o) => /\\/api\\//.test(String(u && u.url || u)) ? Promise.resolve(new Response('bad gateway', { status: 502 })) : f(u, o) }"
      const gone = JSON.parse(fs.readFileSync(path.join(HERE, '../src/i18n/vi.json'), 'utf8')).music.not_found
      return (await Promise.all(['/music', '/music/discover', '/music/albums/al1', '/music/artists/ar1'].map(async r => {
        const p = await open(r, { bug: { js: down }, wait: '.app-main' })
        const ok = await p.locator('.app-main .ui-empty button').first().waitFor({ timeout: 12_000 }).then(() => true, () => false)
        const r2 = await p.evaluate(() => ({ skel: [...document.querySelectorAll('.app-main .ui-skel')].filter(e => e.checkVisibility()).length, title: document.querySelector('.app-main .ui-empty-title')?.textContent ?? '' }))
        await p.context().close()
        return [!ok && `${r}: no failed state with a retry button`, r2.skel && `${r}: ${r2.skel} skeletons still shown`, r2.title === gone && `${r}: says "${gone}" while the server is only unreachable`].filter(Boolean)
      }))).flat()
    },
  },
  'FE-P13 long lists are windowed: Tracks to the very end with ≤ 150 rows in the DOM, no task over 200 ms, a tapped row plays; Tracks, Albums, Artists ≤ 3,000 nodes': {
    // the old fault: every row rendered (here: the list believes the screen is a million px tall)
    bug: { js: "{ const d = Object.getOwnPropertyDescriptor(Element.prototype, 'clientHeight'); Object.defineProperty(Element.prototype, 'clientHeight', { configurable: true, get() { return this.classList?.contains('app-main') ? 1e6 : d.get.call(this) } }) }" },
    run: async bug => {
      // scroll the shell's one scroll container to the end in screenful steps, measuring as it goes
      const toEnd = (p, screens) => p.evaluate(async screens => {
        const lt = [], po = new PerformanceObserver(l => { for (const e of l.getEntries()) lt.push(e.duration) })
        po.observe({ type: 'longtask' })
        const m = document.querySelector('.app-main'), h = m.getBoundingClientRect().height
        const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
        let rows = 0, dom = 0
        for (let i = 0; i < 400 && m.scrollTop + h < m.scrollHeight - 2; i++) {
          m.scrollTop += h * screens; await frame()
          rows = Math.max(rows, document.querySelectorAll('[data-track-row]').length); dom = Math.max(dom, document.querySelectorAll('*').length)
        }
        await new Promise(r => setTimeout(r, 300)); po.disconnect()
        rows = Math.max(rows, document.querySelectorAll('[data-track-row]').length); dom = Math.max(dom, document.querySelectorAll('*').length)
        return { rows, dom, long: Math.round(Math.max(0, ...lt)), end: m.scrollTop + h >= m.scrollHeight - 2 }
      }, screens)
      const bad = []
      const p = await open('/music/tracks', { bug })
      const total = await p.evaluate(() => document.querySelector('[data-tracks-list]')?.getBoundingClientRect().height ?? 0)
      const r = await toEnd(p, 3)
      if (total < 3000 * 62) bad.push(`the Tracks list is ${Math.round(total)} px tall, expected all 3,000 songs`)
      if (!r.end) bad.push('could not scroll Tracks to the end')
      if (r.rows > 150) bad.push(`Tracks: ${r.rows} song rows in the DOM while scrolling, allowed 150`)
      if (r.dom > 3000) bad.push(`Tracks: ${r.dom} DOM nodes, allowed 3,000`)
      if (r.long > 200) bad.push(`Tracks: a ${r.long} ms task while scrolling, allowed 200`)
      // a row near the end still plays when tapped
      const row = p.locator('[data-track-row]').last()
      const id = await row.getAttribute('data-track-id')
      await row.locator('[data-row-main]').click()
      await p.waitForTimeout(600)
      const cur = await p.locator('[data-track-row][data-current]').getAttribute('data-track-id', { timeout: 2000 }).catch(() => null)
      if (cur !== id) bad.push(`tapped ${id} at the end of Tracks, the playing row is ${cur}`)
      await p.context().close()
      // the other long lists: DOM size at the top, in the middle and at the end (big jumps)
      bad.push(...(await Promise.all([['/music/albums', PHONE], ['/music/albums', DESKTOP], ['/music/artists', PHONE], ['/music/artists', DESKTOP], ['/music/tracks', DESKTOP]].map(async ([route, device]) => {
        const q = await open(route, { bug, device, wait: firstOf[route] })
        const x = await toEnd(q, 40)
        await q.context().close()
        return x.dom > 3000 ? [`${route} ${devName(device)}: ${x.dom} DOM nodes, allowed 3,000`] : []
      }))).flat())
      return bad
    },
  },
  'scrubber: the A–Z index on Tracks has 44 px targets and jumps the list to the letter': {
    bug: { js: 'Element.prototype.scrollTo = function () {}' },
    run: async bug => {
      const bad = []
      const p = await open('/music/tracks', { bug })
      const sizes = await p.locator('[data-scrubber] button').evaluateAll(l => l.map(b => { const r = b.getBoundingClientRect(); return [b.dataset.bucket, Math.round(r.width), Math.round(r.height)] }))
      if (sizes.length < 11) bad.push(`${sizes.length} scrubber buttons, expected 11 (A–C … V–Z, 中, 日, #)`)
      for (const [b, w, h] of sizes) if (w < 44 || h < 44) bad.push(`scrubber ${b} is ${w}x${h}px`)
      for (const [bucket, sec] of [['M–O', 'M'], ['中', '中'], ['日', '日'], ['#', '#'], ['A–C', 'A']]) {
        await p.locator(`[data-scrubber] button[data-bucket="${bucket}"]`).click()
        // wait (up to 3 s on a busy machine) for the list to settle on the section, then judge
        await p.waitForFunction(s => { const h = document.querySelector(`[data-sec="${s}"]`), m = document.querySelector('.app-main'); return h && Math.abs(h.getBoundingClientRect().top - m.getBoundingClientRect().top) <= 48 }, sec, { timeout: 3000 }).catch(() => {})
        await p.waitForTimeout(150)
        // the section's header is at the top of the list area, and the header that stays on top names it
        const [top, stuck] = await p.evaluate(s => {
          const m = document.querySelector('.app-main').getBoundingClientRect().top
          const h = document.querySelector(`[data-sec="${s}"]`)
          return [h ? Math.round(h.getBoundingClientRect().top - m) : null, document.querySelector('.mu-sticky')?.textContent ?? null]
        }, sec)
        if (top === null || Math.abs(top) > 48) bad.push(`after tapping ${bucket} the "${sec}" header is ${top === null ? 'not in the DOM' : top + 'px from the top'}`)
        if (stuck !== sec) bad.push(`after tapping ${bucket} the header on top reads "${stuck}", expected "${sec}"`)
      }
      await p.context().close(); return bad
    },
  },
  // ── App shell (A1). Not rule ids yet: they guard the navigation model of the redesign. ──
  'shell: the music room has a phone tab bar of 4 tabs of at least 44 px, each opening its page': {
    bug: { css: '.app-tab{height:36px!important}' },
    run: async bug => {
      const p = await open('/music/albums/al1', { bug })
      const tabs = await p.locator('.app-tabs .app-tab').evaluateAll(l => l.filter(e => e.checkVisibility()).map(e => { const q = e.getBoundingClientRect(); return [e.dataset.tab, Math.round(q.width), Math.round(q.height)] }))
      // Trang chủ last: it leaves the music room, and the tab bar with it
      const want = { library: '/music', tracks: '/music/tracks', search: '/music/search', home: '/' }
      const bad = tabs.length === 4 ? [] : [`${tabs.length} tabs, expected 4`]
      for (const [k, w, h] of tabs) if (w < 44 || h < 44) bad.push(`tab ${k} is ${w}x${h}px`)
      for (const k of Object.keys(want)) {
        await p.locator(`.app-tab[data-tab="${k}"]`).click()
        await p.waitForTimeout(250)
        const at = new URL(p.url()).pathname
        if (at !== want[k]) bad.push(`tab ${k} opened ${at}, expected ${want[k]}`)
        if (k === 'home') { if (await p.locator('.app-tabs').count()) bad.push('the music tab bar is still there on Trang chủ'); continue }
        const cur = await p.locator('.app-tab[aria-current="page"]').getAttribute('data-tab', { timeout: 2000 }).catch(() => null)
        if (cur !== k) bad.push(`after tapping ${k} the highlighted tab is ${cur}`)
      }
      await p.context().close(); return bad
    },
  },
  // 23/12/2026: the shared sidebar went; Trang chủ is the only way from one room to another, so a page it cannot reach is lost
  'shell: every page is reachable from Trang chủ (door, then that room\'s own menu), opens without an error, and has the way back in its fixed place': {
    bug: { js: "new MutationObserver(() => document.querySelectorAll('a[href=\"/ai/stats\"]').forEach(a => a.remove())).observe(document, { subtree: true, childList: true })" },
    run: async bug => {
      // every list page of ROUTES (pages with an :id are reached from their list)
      const src = fs.readFileSync(path.join(HERE, '../src/routes.ts'), 'utf8')
      const pages = [...src.slice(src.indexOf('export const ROUTES'), src.indexOf('} as const')).matchAll(/^\s*(\w+):\s*'([^']+)'/gm)].map(m => m[2]).filter(r => !r.includes(':') && r !== '/')
      const bad = pages.length < 15 ? [`only ${pages.length} routes read from routes.ts`] : []
      await Promise.all([PHONE, DESKTOP].map(device => withPage('/', { device, bug, wait: '.room-spot' }, async p => {
        const name = devName(device), seen = new Set(), path0 = () => new URL(p.url()).pathname
        const menu = () => p.locator('.room-tabs a[href], .app-tabs a[href], .room-bar a[href]').evaluateAll(l => l.map(a => a.getAttribute('href')))
        const goHome = async from => {
          const b = p.locator(device === DESKTOP ? '.room-home' : (await p.locator('.app-tabs').count()) ? '.app-tab[data-tab="home"]' : '.room-bubble')
          if (await b.count() !== 1) { bad.push(`${name} ${from}: ${await b.count()} Trang chủ buttons, expected 1`); await p.goto(BASE + '/'); await p.locator('.room-spot').first().waitFor(); return }
          const q = await b.boundingBox(), v = p.viewportSize()
          const placed = q && q.width >= 44 && q.height >= 44 && q.x < 60 && (device === DESKTOP ? q.y < 30 : q.y + q.height > v.height - 12)
          if (!placed) bad.push(`${name} ${from}: the Trang chủ button is not in its place (${JSON.stringify(q)})`)
          const bubble = await b.evaluate(e => e.matches('.room-bubble')); await b.click(); if (bubble) await p.locator('.rp-home').click()
          await p.locator('.room-spot').first().waitFor()
          if (path0() !== '/') bad.push(`${name} ${from}: Trang chủ opened ${path0()}`)
        }
        const doors = []; await p.exposeFunction('note', h => { doors.push(...h) }); bad.push(...(await p.evaluate(() => CORNERS(async () => { await note([...document.querySelectorAll('.corner-sheet a.home-tile')].map(a => a.getAttribute('href'))); return [] }))).map(x => `${name}: ${x}`)); await p.waitForTimeout(200)
        for (const door of doors) {
          await enter(p, door); await p.waitForURL(u => u.pathname === door, { timeout: 5000 }).catch(() => {}); await p.waitForTimeout(300)   // a page that is fetched on a busy machine takes longer than 300 ms
          if (seen.has(door)) { if (path0() !== door) bad.push(`${name}: the door ${door} opened ${path0()}`); await goHome(door); continue }   // a second door of the same room
          const own = [...new Set([door, ...await menu()])].filter(h => h !== '/'), root = '/' + door.split('/')[1]
          const other = own.filter(h => !h.startsWith(root)); if (other.length) bad.push(`${name} ${door}: the room's menu leads to another room (${other.join(', ')})`)
          for (const h of own) {
            const before = p.errors.length
            if (path0() !== h) { await p.locator(`.room-tabs a[href="${h}"], .app-tabs a[href="${h}"]`).first().click(); await p.waitForTimeout(300) }
            if (path0() !== h) bad.push(`${name}: the link ${h} opened ${path0()}`)
            if (!await p.locator('.app-main').evaluate(m => m.childElementCount)) bad.push(`${name}: ${h} rendered nothing`)
            if (p.errors.length > before) bad.push(`${name} ${h}: ${p.errors.slice(before).join('; ')}`)
            seen.add(h)
            // from a page whose room menu is hidden on the phone (Tìm kiếm) go back to the door
            if (!await p.locator('.room-tabs').count() && own.length > 1) { await p.goBack(); await p.waitForTimeout(200) }
          }
          await goHome(door)
        }
        for (const r of pages) if (!seen.has(r) && !(device === DESKTOP && r === '/music/search')) bad.push(`${name}: ${r} cannot be reached from Trang chủ`)
        // the one search field of the music room drives /music/search?q= on both layouts
        await enter(p, '/music')
        if (device === PHONE) await p.locator('.app-tab[data-tab="search"]').click()
        const field = p.locator(device === PHONE ? '.app-dock input[type=search]' : '.room-bar input[type=search]')
        await field.fill('bai'); await field.press('Enter'); await p.waitForTimeout(300)
        const u = new URL(p.url())
        if (u.pathname !== '/music/search' || u.searchParams.get('q') !== 'bai') bad.push(`${name}: searching "bai" opened ${u.pathname}${u.search}`)
      })))
      return bad
    },
  },
  'home: one picture of the room with four signs, all on one screen with a song loaded (laptop, iPhone); pressing a corner brings it closer and opens its cards, whole and readable in every theme; Back and the way back from a room find it as it was; it works when the server gives no data': {
    bug: { css: '.home-tile{--hub-text:2px!important}.hub-line{color:#b99!important}' },
    run: async bug => (await Promise.all([
      inTurn([{ viewport: { width: 1366, height: 768 } }, PHONE, { ...PHONE, viewport: { width: 375, height: 667 } }].flatMap(device => LOOKS.map(theme => ({ device, theme }))), ({ device, theme }) => withPage('/', { device, theme, bug: STILL(bug), player: true, wait: '.room-spot' }, async p => {
        await p.waitForFunction(() => document.querySelector('.room-pic img').naturalWidth && document.querySelector('.recent .hub-cover, .recent img'), null, { timeout: 8000 }).catch(() => {})
        return p.evaluate(async () => {
        const at = `${innerWidth}px ${document.documentElement.dataset.theme ?? 'tron'}: `, bad = ROOM()
        const lum = s => { const f = v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, [r, g, b] = s.match(/[\d.]+/g).map(Number); return .2126 * f(r) + .7152 * f(g) + .0722 * f(b) }, ratio = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05)
        for (const e of document.querySelectorAll('.room-sign > *, .recent h2, .recent a')) { const c = ratio(lum(getComputedStyle(e).color), lum(getComputedStyle(e.closest('.room-sign') ?? e).backgroundColor)); if (c < 4.5) bad.push(`"${e.textContent}" ${c.toFixed(2)}:1`) }
        bad.push(...await CORNERS(() => {
          const bad = CARDS()
          for (const d of document.querySelectorAll('.corner-sheet .home-tile')) {
          const probe = d.appendChild(Object.assign(document.createElement('i'), { style: 'display:none;background-color:var(--plate)' })), own = getComputedStyle(d).backgroundColor, clear = c => /^rgba.*, 0\)$/.test(c)
          // a door with cut corners has no colour of its own, its plate is painted as an image: read the plate; a look without boxes shows the sheet;
          // a title bar or a status strip in another colour is named by --name-plate and --line-plate
          let plate = clear(own) ? getComputedStyle(probe).backgroundColor : own; if (clear(plate)) plate = getComputedStyle(d.closest('.corner-sheet')).backgroundColor
          const strip = v => { probe.style.backgroundColor = `var(${v}, transparent)`; const c = getComputedStyle(probe).backgroundColor; return lum(clear(c) ? plate : c) }, name = strip('--name-plate'), line = strip('--line-plate'); probe.remove()
          for (const e of d.querySelectorAll('.hub-name, .hub-line')) { const c = ratio(lum(getComputedStyle(e).color), e.matches('.hub-name') ? name : line); if (c < 4.5) bad.push(`"${e.textContent}" ${c.toFixed(2)}:1`) }
          }
          return bad
        }))
        return bad.map(x => at + x)
      }) })).then(l => l.flat()),
      withPage('/', { device: PHONE, wait: '.room-spot', bug: { ...bug, js: "const f = window.fetch; window.fetch = (u, o) => /\\/(stats|videos|ebooks|trending)/.test(String(u?.url ?? u)) ? Promise.reject(new TypeError('offline')) : f(u, o)" } }, async p => {
        const empty = await p.evaluate(() => CORNERS(() => [...document.querySelectorAll('.corner-sheet .home-tile')].filter(d => [...d.querySelectorAll('.hub-name, .hub-line')].some(e => !e.textContent.trim())).map(d => d.className)))
        await enter(p, '/read/books'); await p.waitForTimeout(300)
        return [...(empty.length ? [`no data: ${empty.join(', ')} without text`] : []), ...(new URL(p.url()).pathname === '/read/books' ? [] : ['no data: the Sách door does not open'])]
      }),
      ...[PHONE, DESKTOP].map(device => withPage('/', { device, wait: '.room-spot', bug }, async p => {
        const bad = [], at = devName(device), open = () => p.locator('.corner-sheet').count(), zoom = () => p.locator('.room-pic').evaluate(e => e.style.transform)
        await p.locator('[data-place="desk"]').click(); await p.waitForTimeout(700); if (!await open() || !await zoom()) bad.push(`${at}: pressing Desk does not open it`)
        await p.goBack(); await p.waitForTimeout(300); if (await open() || await zoom() || new URL(p.url()).pathname !== '/') bad.push(`${at}: Back does not close the corner`)
        await enter(p, '/notes'); await p.waitForTimeout(300); await p.goBack(); await p.waitForTimeout(400); if (!await open()) bad.push(`${at}: coming back from Ghi chú, Desk is closed`)
        await p.keyboard.press('Escape'); await p.waitForTimeout(400); if (await open()) bad.push(`${at}: Esc does not close the corner`)
        const first = await p.locator('.recent a').first().getAttribute('data-recent'); await p.reload(); await p.locator('.recent a').first().waitFor()
        if (await p.locator('.recent a').first().getAttribute('data-recent') !== 'notes') bad.push(`${at}: Ghi chú was opened last, "Vừa mở" begins with ${first}`)
        return bad
      })),
    ])).flat(),
  },
  'shelves: Phim, Sách, Truyện tranh are windowed (3,000 comics ≤ 3,000 nodes), every phone control is ≥ 44 px, the comics reader closes with Esc and gives focus back': {
    bug: { css: '.sh-tile-act .ui-icon-btn { width: 22px !important; height: 22px !important; }' },
    run: async bug => {
      const bad = []
      for (const r of ['/read/comics', '/read/books', '/video']) await withPage(r, { bug, wait: '[data-shelf-grid] .sh-tile' }, async p => {
        // every control in the page (not the shell's dock): ≥ 44×44 on the phone (comics' filter buttons were 21 px)
        const small = await p.evaluate(() => [...document.querySelectorAll('.app-main :is(a[href], button, input, select, [role=button])')].filter(e => {
          const b = e.getBoundingClientRect(); return b.width && b.height && b.bottom > 0 && b.top < innerHeight && (b.width < 44 || b.height < 44)
        }).map(e => `${e.className || e.tagName} ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`))
        if (small.length) bad.push(`${r}: ${small.length} controls under 44 px (${small.slice(0, 3).join(', ')})`)
        if (r !== '/read/comics') return
        // windowed: scrolled to the very end, still only the tiles on screen
        const dom = async () => p.evaluate(() => ({ nodes: document.querySelectorAll('*').length, tiles: document.querySelectorAll('.sh-tile').length }))
        const top = await dom()
        await p.evaluate(() => document.querySelector('.app-main').scrollTo(0, 1e7)); await p.waitForTimeout(400)
        const end = await dom()
        for (const [at, d] of [['top', top], ['end', end]]) if (d.nodes > 3000 || d.tiles > 150) bad.push(`/read/comics at the ${at}: ${d.nodes} nodes, ${d.tiles} tiles in the DOM`)
        // the reader: a saved comic opens full screen, Esc closes it and focus returns to the tile
        await p.evaluate(() => document.querySelector('.app-main').scrollTo(0, 0)); await p.waitForTimeout(300)
        const tile = p.locator('.sh-tile-hit').first()
        await tile.focus(); await p.keyboard.press('Enter')
        await p.locator('[data-comic-reader]').waitFor({ timeout: 5000 }).catch(() => bad.push('a saved comic did not open the reader'))
        await p.keyboard.press('Escape'); await p.waitForTimeout(300)
        if (await p.locator('[data-comic-reader]').count()) bad.push('Esc did not close the comics reader')
        if (!await tile.evaluate(e => e === document.activeElement)) bad.push(`after closing the reader focus is on ${await p.evaluate(() => document.activeElement?.className || document.activeElement?.tagName)}, not the comic`)
      })
      return bad
    },
  },
  'FE-A12 a wide desktop window is filled: no page keeps its content in a narrow column': {
    bug: { css: '.app-main > *{max-width:1336px!important}' },
    run: async bug => {
      // chat, notes sign-in and film keep a chosen width (line length, form, window height)
      const routes = ['/', '/music', '/music/discover', '/music/tracks', '/music/albums', '/music/artists', '/music/albums/al1', '/music/playlists', '/music/search?q=bai', '/music/stats', '/video', '/read/books', '/read/comics', '/explore/news', '/explore/reports', '/explore/trending', '/explore/arxiv', '/explore/top', '/ai/stats', '/system/tools']
      return (await Promise.all(routes.flatMap(r => [1920, 2560].map(width => withPage(r, { device: { viewport: { width, height: 1240 } }, bug, wait: '.app-main h1' }, async p => {
        const [main, used, over] = await p.evaluate(() => {
          const m = document.querySelector('.app-main'), s = getComputedStyle(m.firstElementChild)
          return [m.clientWidth, m.firstElementChild.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight), m.scrollWidth > m.clientWidth]
        })
        return [...(used < main - 100 ? [`${r} at ${width}px: content ${Math.round(used)} of ${main}px`] : []), ...(over ? [`${r} at ${width}px scrolls sideways`] : [])]
      }))))).flat()
    },
  },
  // 24/12/2026: "bung hết ra như này mai mốt thêm chức năng làm gì": a new function is one more card in a corner, Trang chủ keeps its four
  'FE-A26 Trang chủ does not grow: with nine cards in every corner the page stays one screen, the cards keep their size and the last one can be reached': {
    bug: { css: '.corner-sheet{overflow:hidden!important}' },
    run: async bug => (await inTurn([{ ...PHONE, viewport: { width: 375, height: 667 } }, PHONE, DESKTOP, { viewport: { width: 1366, height: 768 } }, { viewport: { width: 1080, height: 1830 } }].flatMap(device => ['tron', 'gothic', 'macos', 'aqua', 'modernism', 'noir'].map(theme => ({ device, theme }))), ({ device, theme }) => withPage('/', { device, theme, bug, wait: '.room-spot' }, p => p.evaluate(async () => {
      const at = `${innerWidth} px ${document.documentElement.dataset.theme ?? 'tron'}: `, box = e => e.getBoundingClientRect(), main = document.querySelector('.app-main'), bad = []
      SETTLE(); if (main.scrollHeight > main.clientHeight + 1) bad.push(`the page is ${main.scrollHeight - main.clientHeight} px longer than the screen`)
      bad.push(...await CORNERS(corner => {
        SETTLE(); const sheet = document.querySelector('.corner-sheet'), all = sheet.querySelector('.place-doors'), first = all.firstElementChild, out = []
        while (all.children.length < 9) all.append(all.lastElementChild.cloneNode(true)); all.dataset.n = 9; SETTLE()
        const last = all.lastElementChild; last.scrollIntoView({ block: 'nearest' }); sheet.scrollTop = sheet.scrollTop   // a clipped sheet can be moved by script, not by a finger
        const s = box(sheet), c = box(last), n = box(last.querySelector('.hub-name'))
        if (s.top < 0 || s.bottom > innerHeight + 1) out.push(`${corner}: nine cards run off the screen`)
        if (sheet.scrollHeight > sheet.clientHeight + 1 && !/auto|scroll/.test(getComputedStyle(sheet).overflowY) || c.bottom > s.bottom + 1) out.push(`${corner}: the last card cannot be reached`)
        for (const d of [box(first), c]) if (d.width < (innerWidth < 900 ? 92 : 100) || d.height < 88) out.push(`${corner}: a card of ${Math.round(d.width)}x${Math.round(d.height)}`)
        if (n.right > c.right + 2) out.push(`${corner}: a name is cut`)
        while (all.children.length > 4) all.lastElementChild.remove()
        return out
      }))
      return [...new Set(bad)].map(x => at + x)
    })))).flat(),
  },
  // 23/12/2026: half of the doors were a flat colour with two words, next to doors with pictures ("trông xấu quá")
  'FE-A15 every door on Trang chủ is a picture: loaded, and at least a quarter of the door': {
    bug: { css: '.door-ai .hub-pic{display:none!important}' },
    run: async bug => (await Promise.all([PHONE, DESKTOP, { viewport: { width: 1920, height: 1080 } }].flatMap(device => ['nook', 'window', 'desk', 'cabinet'].map(goc => withPage(`/?goc=${goc}`, { device, bug, wait: '.room-spot' }, async p => {
      // on a busy machine the pictures arrive after the doors: measure when they are there, or after 8 s as it stands
      await p.waitForFunction(() => [...document.querySelectorAll('.home-tile')].every(d => [...d.querySelectorAll('img')].some(i => i.naturalWidth)), null, { timeout: 8000 }).catch(() => {})
      return p.evaluate(() => [...document.querySelectorAll('.home-tile')].flatMap(d => {
      const q = d.getBoundingClientRect(); let area = 0
      for (const i of d.querySelectorAll('img')) {
        const b = i.getBoundingClientRect(); if (!i.naturalWidth) continue
        area += Math.max(0, Math.min(b.right, q.right) - Math.max(b.left, q.left)) * Math.max(0, Math.min(b.bottom, q.bottom) - Math.max(b.top, q.top))
      }
      const part = area / (q.width * q.height)
      return part < .25 ? [`${innerWidth}px: the "${d.dataset.door}" door is ${Math.round(part * 100)} % picture`] : []
    }))
    }))))).flat(),
  },
  // 23/12/2026: the door said "Nhật Báo", behind it was only the GitHub list
  // 24/12/2026: every morning brings an issue with news only
  'FE-D10 a morning with news only: Nhật Báo shows it first, and the jobs and reports of the last issue that has them stay on their pages': {
    bug: { js: 'window.wrong = 1' },   // the list does not say that the new issue has no reports and no jobs
    run: async bug => {
      const bad = [], js = (bug.js ?? '') + `;{ const f = window.fetch, day = '2099-01-01', json = d => new Response(JSON.stringify(d), { headers: { 'content-type': 'application/json' } })
        const news = [0, 1, 2, 3, 4, 5].map(i => ({ id: 'n' + i, topic: 'AI', title: 'Tin sáng nay ' + i, sum: 'Một câu tóm tắt.', src: 'example.org', url: 'https://example.org/' + i }))
        window.fetch = async (u, o) => String(u).endsWith('/bao/index.json') ? json([{ date: day, lead: { title: news[0].title }, reports: window.wrong ?? 0, jobs: window.wrong ?? 0 }, ...await (await f(u, o)).json()])
          : String(u).endsWith(day + '.json') ? json({ date: day, news, reports: [], jobs: [] }) : f(u, o) }`
      await Promise.all([PHONE, DESKTOP].flatMap(device => [
        withPage('/explore/news', { device, bug: { js }, wait: '.np-front' }, async p => {
          if (!(await p.locator('.np-lead').innerText()).includes('Tin sáng nay 0')) bad.push('Điểm tin does not open on the new issue')
          if (!await p.locator('.np-job').first().waitFor({ timeout: 8000 }).then(() => 1, () => 0)) bad.push('the jobs for agents are gone')
        }),
        withPage('/explore/reports', { device, bug: { js }, wait: '.np-mast' }, async p => { if (!await p.locator('.np-rep').first().waitFor({ timeout: 8000 }).then(() => 1, () => 0)) bad.push('Báo cáo is empty') }),
      ]))
      return bad
    },
  },
  'FE-A16 Nhật Báo opens on the newest issue: lead story with a photo that moves, one button (or the system setting) stops it, readable in 3 themes': {
    bug: { js: "const f = window.fetch; window.fetch = (u, o) => String(u).endsWith('/bao/index.json') ? Promise.resolve(new Response('[]', { headers: { 'content-type': 'application/json' } })) : f(u, o)" },
    run: async bug => {
      const newest = JSON.parse(fs.readFileSync(path.join(DIST, 'bao/index.json'), 'utf8'))[0]
      const moves = async p => { const shot = () => p.locator('.np-lead .photo canvas').evaluate(c => c.toDataURL()); const a = await shot(); await p.waitForTimeout(700); return a !== await shot() }
      const weak = p => p.evaluate(() => {
        const lum = s => { const f = v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, [r, g, b] = s.match(/[\d.]+/g).map(Number); return .2126 * f(r) + .7152 * f(g) + .0722 * f(b) }
        const out = [], walk = document.createTreeWalker(document.querySelector('.np'), NodeFilter.SHOW_TEXT)
        while (walk.nextNode()) {
          const e = walk.currentNode.parentElement, r = e.getBoundingClientRect(); if (!walk.currentNode.textContent.trim() || !r.width) continue
          let b = e, bg; do { bg = getComputedStyle(b).backgroundColor; b = b.parentElement } while (b && /^rgba.*, 0\)$/.test(bg))
          const x = lum(getComputedStyle(e).color), y = lum(bg), c = (Math.max(x, y) + .05) / (Math.min(x, y) + .05)
          if (c < 4.5) out.push(`"${walk.currentNode.textContent.trim().slice(0, 30)}" ${c.toFixed(2)}:1`)
        }
        for (const e of innerWidth < 900 ? document.querySelectorAll('.np :is(a, button)') : []) { const r = e.getBoundingClientRect(); if (r.width && (r.height < 43.5 || r.width < 43.5)) out.push(`"${e.textContent.slice(0, 30)}" is ${Math.round(r.width)}x${Math.round(r.height)} px`) }
        const m = document.querySelector('.app-main'); if (m.scrollWidth > m.clientWidth) out.push('scrolls sideways')
        return out.slice(0, 4)
      })
      return (await Promise.all([
        ...[PHONE, DESKTOP].map(device => withPage('/explore/news', { device, bug, wait: '.np-mast' }, async p => {
          const at = devName(device), bad = [], lead = p.locator('.np-lead')
          if (!await lead.count()) return [`${at}: the paper opens without a story`]
          const title = await lead.locator('h2').textContent()
          if (title !== newest.lead.title) bad.push(`${at}: opens on "${title}", the newest issue leads with "${newest.lead.title}"`)
          if (!await p.waitForSelector('.np-lead .photo.is-live', { timeout: 15000 }).catch(() => null)) return [...bad, `${at}: the lead photo never came alive`]
          // a photo rests 6 s after it came into view; on a busy machine that is over before we look, so point at it, which wakes it again
          let alive = false
          for (let n = 0; n < 3 && !alive; n++) { await p.mouse.move(2, 2); await lead.locator('.photo').hover(); alive = await moves(p) }
          if (!alive) bad.push(`${at}: the lead photo stands still`)
          await p.locator('.np-motion').click(); await p.waitForTimeout(200)
          if (await moves(p)) bad.push(`${at}: the photo still moves after "Dừng ảnh động"`)
          return bad
        })),
        withPage('/explore/news', { device: { ...DESKTOP, reducedMotion: 'reduce' }, bug, wait: '.np-mast' }, async p => {
          await p.waitForSelector('.np-lead .photo.is-live', { timeout: 5000 }).catch(() => null)
          return [...(await p.locator('.np-lead canvas').count() && await moves(p) ? ['the photo moves although the system asks for less motion'] : []), ...(await p.locator('.np-motion').count() ? ['the motion button is shown although nothing moves'] : [])]
        }),
        ...LOOKS.flatMap(theme => ['/explore/news', '/explore/reports', '/explore/arxiv', '/explore/top'].map((r, n) => withPage(r, { device: n % 2 ? DESKTOP : PHONE, theme, bug, wait: n < 2 ? '.np-mast' : '.np-credit' }, async p => (await weak(p)).map(x => `${theme} ${r}: ${x}`)))),
      ])).flat()
    },
  },
  // 23/12/2026: two tabs that fill themselves from arXiv and DAIR.AI; what comes from outside is text, never markup
  'FE-A22 arXiv and Top 10 fill themselves: newest first, technology only, ten a week, older weeks, and a readable message with a retry when a source is down': {
    bug: { js: "const f = window.fetch; window.fetch = (u, o) => String(u).startsWith('/feeds/') ? Promise.resolve(new Response('<!doctype html><title>x</title>', { headers: { 'content-type': 'text/html' } })) : f(u, o)" },
    run: async bug => (await Promise.all([PHONE, DESKTOP].flatMap(device => [
      withPage('/explore/arxiv', { device, bug, wait: '.np-credit, .np-wait .np-copy' }, async p => {
        const at = devName(device), bad = [], titles = () => p.locator('.np-paper h3').allTextContents(), first = await titles()
        if (!first.length) return [`${at}: arXiv shows no paper`]
        if (first[0] !== 'Newest paper: a fast agent') bad.push(`${at}: arXiv opens on "${first[0]}"`)
        if (first.some(x => x.includes('theorem'))) bad.push(`${at}: a paper on pure mathematics is in the list`)
        if (!first.some(x => x.startsWith('<img')) || await p.evaluate(() => window.hacked)) bad.push(`${at}: markup in a title is not shown as plain text`)
        if (await p.locator('.np-paper').first().locator('a[href="https://github.com/lab/agent"]').count() !== 1) bad.push(`${at}: the link to the code is missing`)
        await p.getByRole('button', { name: 'Xem thêm bài cũ hơn' }).click()
        if (!await p.getByText('An older paper').first().waitFor({ timeout: 5000 }).then(() => 1, () => 0)) bad.push(`${at}: "Xem thêm" brings nothing`)
        const all = await titles(); if (all.filter(x => x === first[0]).length !== 1) bad.push(`${at}: a paper is listed twice`)
        await p.getByRole('link', { name: 'Robot', exact: true }).click()
        if (!await p.getByText('robots paper 0').first().waitFor({ timeout: 5000 }).then(() => 1, () => 0)) bad.push(`${at}: the topic Robot does not change the list`)
        return bad
      }),
      withPage('/explore/top', { device, bug, wait: '.np-credit, .np-wait .np-copy' }, async p => {
        const at = devName(device), bad = [], names = () => p.locator('.np-rank h2').allTextContents(), now = await names()
        if (now.length !== 10 || now[0] !== 'New paper 1') return [`${at}: Top 10 shows ${now.length} papers, the first is "${now[0]}"`]
        await p.locator('.np-rank summary').first().click()
        if (!await p.getByText('40% cheaper.').first().isVisible()) bad.push(`${at}: the key points do not open`)
        await p.getByRole('button', { name: 'Tuần trước' }).click(); await p.waitForTimeout(200)
        if ((await names())[0] !== 'Old paper 1' || !p.url().includes('week=')) bad.push(`${at}: "Tuần trước" does not open the week before`)
        return bad
      }),
      withPage('/explore/arxiv', { device, bug: { js: "const f = window.fetch; window.fetch = (u, o) => String(u).startsWith('/feeds/') && !window.back ? Promise.resolve(new Response('', { status: 502 })) : f(u, o)" }, wait: '.np-wait .np-copy' }, async p => {
        await p.evaluate(() => { window.back = 1 }); await p.locator('.np-wait .np-copy').click()
        return await p.locator('.np-paper').first().waitFor({ timeout: 5000 }).then(() => [], () => [`${devName(device)}: "Thử lại" does not bring the papers back`])
      }),
    ]))).flat(),
  },
  // 24/12/2026: both tabs only passed on the English abstracts; the owner had asked for papers an agent has read and summed up
  'FE-A23 a paper an agent has read opens with its Vietnamese summary, what it is good for and who wrote that; the original is one tap away; the others keep their abstract': {
    bug: { js: "const f = window.fetch; window.fetch = (u, o) => String(u).endsWith('/bao/papers.json') ? Promise.resolve(new Response('', { status: 404 })) : f(u, o)" },
    run: async bug => (await Promise.all([PHONE, DESKTOP].flatMap(device => [['/explore/arxiv', '.np-paper'], ['/explore/top', '.np-rank']].map(([route, row]) => withPage(route, { device, bug, wait: row }, async p => {
      const at = `${devName(device)} ${route}`, one = p.locator(row).first(), two = p.locator(row).nth(2), bad = []
      const got = await one.locator('.np-digest').innerText().catch(() => '') , en = one.locator('p[lang=en]')
      if (!got.includes('Nhóm tác giả') || !got.includes('Dùng vào việc gì: Hợp với') || !got.includes('agy tóm tắt')) return [`${at}: no summary by an agent`]
      if (!got.includes('<b>Chữ lạ</b>')) bad.push(`${at}: markup in a summary is not shown as plain text`)
      if (await en.count()) bad.push(`${at}: the English abstract shows before anyone asks for it`)
      await one.getByRole('button', { name: 'Đọc bản gốc tiếng Anh' }).click()
      if (await en.count() !== 1) bad.push(`${at}: "Đọc bản gốc" does not open the abstract`)
      if (await two.locator('.np-digest').count() || await two.locator('p[lang=en]').count() !== 1) bad.push(`${at}: a paper no agent has read does not show its abstract`)
      return bad
    }))))).flat(),
  },
  // 23/12/2026: the network was down for the one minute the server reads GitHub, so the day had no list, and "Làm mới" showed yesterday again
  // 23/12/2026: dark, light and warm were three paints of one look ("nhạt nhoà"); each theme is now a place of its own
  'FE-A17 the themes that are a place (all but Neomorphism, Noir, Minimalism, Navy Line, Zen, Chill, Liquid Glass, the three desktops and the styles of movements.css) differ in type, frame and backdrop, not only in colour; an old saved choice moves over': {
    bug: { css: ':root .home-tile::after{border-image:none!important}' },
    run: async bug => {
      const seen = {}, bad = [], desks = [], doors = {}
      await Promise.all([...PLACES.map(t => [t]), ...[...DESKS, ...STYLES].map(t => [t, t]), ['neomorphism', 'neomorphism'], ['minimalism', 'minimalism'], ['navyline', 'navyline'], ['zen', 'zen'], ['noir', 'noir'], ['dark', 'noir'], ['light', 'victoria'], ['warm', 'victoria']].map(([saved, want]) => withPage('/?goc=nook', { device: DESKTOP, theme: saved, bug, wait: '.room-spot' }, async p => {
        const got = await p.evaluate(async () => {
          await document.fonts.ready
          const cs = (s, x) => getComputedStyle(document.querySelector(s), x), url = v => v.match(/([\w-]+?)(-[\w-]{8})?\.(?:svg|webp)/)?.[1] ?? (v.includes('data:image/svg') ? `inlined-${v.length}` : 'none'), name = cs('.hub-music .hub-name').fontFamily.split(',')[0]
          return { theme: document.documentElement.dataset.theme ?? 'tron', type: `${name} ${cs('.hub-music .hub-name').textTransform} ${cs('.hub-music .hub-name').fontVariantCaps}`, loaded: document.fonts.check(`700 20px ${name}`), soft: cs('.home-tile', 'x').boxShadow, plate: cs('.home-tile', 'x').backgroundColor, door: ['backgroundImage', 'backgroundColor', 'borderTopStyle', 'borderTopColor', 'borderRadius', 'boxShadow'].map(k => cs('.hub-music', 'x')[k]).join(' '), dot: cs('.home-top h1', '::after').backgroundColor, frame: url(cs('.home-tile', '::after').borderImageSource), backdrop: url(cs('.app-shell', '::before').backgroundImage), clicks: cs('.home-tile', '::after').pointerEvents }
        })
        if (want) { if (got.theme !== want) bad.push(`saved "${saved}" opens ${got.theme}, expected ${want}`); else if (STYLES.includes(want)) { if (got.frame !== 'none') bad.push(`${want}: a carved frame of another theme shows`); doors[want] = got.door } else if (DESKS.includes(want)) { if (got.frame !== 'none' || got.backdrop === 'none') bad.push(`${want}: it has its own background and no carved frame`); else desks.push(got.backdrop) } else if (want === 'neomorphism') { if (got.frame !== 'none' || !/rgb\(255, 255, 255\) -\d/.test(got.soft)) bad.push('Neomorphism: a door has a frame, or no light and dark side') } else if (want === 'navyline') { if (got.frame !== 'none' || got.backdrop !== 'none') bad.push('Navy Line: a door has a carved frame, or a picture lies behind the page') } else if (want === 'minimalism') { if (got.frame !== 'none' || got.backdrop !== 'none' || got.soft !== 'none' || got.plate !== 'rgba(0, 0, 0, 0)' || !/^rgb\(/.test(got.dot)) bad.push('Minimalism: a door has a box, a frame or a shadow, or the red dot is gone') } else if (want === 'noir' && (got.frame !== 'none' || got.backdrop !== 'none')) bad.push('Noir is the plain dark look, but it wears a carved frame or a backdrop'); return }
        seen[saved] = got
        if (got.frame === 'none' || got.backdrop === 'none') bad.push(`${saved}: no ${got.frame === 'none' ? 'frame' : 'backdrop'}`)
        if (!got.loaded) bad.push(`${saved}: ${got.type} did not load`)
        if (got.clicks !== 'none') bad.push(`${saved}: the frame takes the clicks`)
      })))
      const kinds = Object.keys(doors), twins = kinds.filter(a => kinds.some(b => b !== a && doors[a] === doors[b])).filter(t => !['webbrutalism', 'youtube'].includes(t))
      if (twins.length) bad.push(`${twins.join(', ')}: the doors are made of the same thing`)
      if (new Set([...desks, ...Object.values(seen).map(s => s.backdrop)]).size < desks.length + PLACES.length) bad.push('a desktop shares its background with another theme')
      for (const k of ['type', 'frame', 'backdrop']) if (new Set(Object.values(seen).map(s => s[k])).size < PLACES.length) bad.push(`two of the ${PLACES.length} places share a ${k}: ${Object.values(seen).map(s => s[k]).join(', ')}`)
      return bad
    },
  },
  // 23/12/2026: the letter column lay over the shuffle button and over the number of albums
  // 24/12/2026: on an iPhone with a notch, or a small one with the mini player, the column still lay over shuffle and "Dài nhất"
  'FE-A18 the A–Z column covers nothing: title, count, sort and buttons of the long lists stay free, on laptop and on every iPhone and theme': {
    bug: { css: '.mu-has-scrub .ui-ph-row{padding-right:0!important}' },
    run: async bug => {
      const NOTCH = { ...PHONE, safe: ':root{--safe-t:59px!important;--safe-b:34px!important}' }, SE = { ...PHONE, viewport: { width: 375, height: 667 }, safe: ':root{--safe-t:20px!important}' }
      const runs = [...['/music/tracks', '/music/albums', '/music/artists'].flatMap(r => [DESKTOP, { viewport: { width: 1366, height: 660 } }, PHONE, NOTCH, SE].map(d => [r, d, 'tron'])), ...LOOKS.slice(1).map(t => ['/music/tracks', SE, t])]
      return (await Promise.all(runs.map(([route, { safe = '', ...device }, theme]) => withPage(route, { device, theme, player: true, bug: { ...bug, css: safe + (bug.css ?? '') }, wait: '.mu-scrub' }, p => p.evaluate(r => {
        const q = document.querySelector('.mu-scrub').getBoundingClientRect(), at = `${innerWidth}x${innerHeight} ${r}`
        return [...document.querySelectorAll('.ui-ph :is(h1, button, a, .ui-ph-count), .mu-page :is(.ui-chip, .ui-seg-btn), .room-tab')].flatMap(e => {
          const b = e.getBoundingClientRect(), name = (e.getAttribute('aria-label') || e.textContent).slice(0, 30)
          return [...b.width && b.right > q.left + 1 && b.left < q.right - 1 && b.bottom > q.top + 1 && b.top < q.bottom - 1 ? [`${at}: the letters cover "${name}"`] : [], ...e.matches('.ui-seg-btn') && [e, ...e.querySelectorAll('span')].some(x => x.scrollWidth > x.clientWidth + 1) ? [`${at}: "${name}" does not fit its button`] : []]
        })
      }, `${route} ${theme}`))))).flat()
    },
  },
  // 23/12/2026: "Trang chủ" and the room's name were two things side by side; the owner asked for one plate that turns over
  'FE-A19 the name of a room is plain words on one line with its pages, turns into "Trang chủ" when pointed at or focused, keeps its width, and leads home; where the title already has the name it is Trang chủ from the start': {
    bug: { css: '.room-flip{transform:none!important}' },
    run: async bug => (await Promise.all(['/music/albums', '/explore/news', '/ai/stats', '/video', '/read/books', '/read/comics', '/notes', '/ai', '/system/tools'].map(route => withPage(route, { device: DESKTOP, bug, wait: '.room-home' }, async p => {
      const bad = [], plate = p.locator('.room-home')
      const side = () => plate.evaluate(e => { const r = e.getBoundingClientRect(), f = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('.room-face'); return { text: f?.textContent ?? '', back: !!f?.matches('.room-back'), w: Math.round(r.width) } })
      const rest = await side()
      // 24/12/2026: "Books" in the bar and "Books" as the title under it: such a page has Trang chủ in the bar, still
      const title = await p.locator('.app-main h1').first().innerText(), twin = await p.locator('.room-home').getAttribute('data-flip') === null
      if (rest.text.trim().toLowerCase() === title.trim().toLowerCase()) bad.push(`${route}: the bar and the title both say "${title}"`)
      if (twin !== TWINS.includes(route)) bad.push(`${route}: ${twin ? 'the name of the room is gone from the bar' : 'the bar should say Trang chủ, the title already has the name'}`)
      const line = await p.evaluate(() => {
        const base = e => { const n = document.createRange(), c = document.createElement('canvas').getContext('2d'), s = getComputedStyle(e); n.selectNodeContents(e); c.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; const r = n.getBoundingClientRect(), m = c.measureText('x'); return r.bottom - r.height * m.fontBoundingBoxDescent / (m.fontBoundingBoxAscent + m.fontBoundingBoxDescent) }
        const name = document.querySelector('.room-name'), tab = document.querySelector('.room-tab'), face = getComputedStyle(name.parentElement)
        return { off: tab ? base(name) - base(tab) : 0, card: !/^rgba.*, 0\)$/.test(face.backgroundColor) || face.boxShadow !== 'none' }
      })
      if (Math.abs(line.off) > 1) bad.push(`${route}: the name stands ${line.off.toFixed(1)} px off the line of its pages`)
      if (line.card) bad.push(`${route}: the name sits on a card`)
      if (twin ? !rest.back : rest.back || !rest.text) bad.push(`${route}: at rest the plate says "${rest.text}", not the name of the room`)
      await plate.hover(); await p.waitForTimeout(550)
      const on = await side()
      if (!on.back) bad.push(`${route}: pointed at, the plate still says "${on.text}"`)
      if (on.w !== rest.w) bad.push(`${route}: the plate changes width, ${rest.w} to ${on.w} px`)
      await p.mouse.move(700, 500); await p.waitForTimeout(550)
      if (!twin && (await side()).back) bad.push(`${route}: the plate does not turn back`)
      await p.keyboard.press('Tab'); await plate.focus(); await p.waitForTimeout(550)
      if (!(await side()).back) bad.push(`${route}: reached with the keyboard, the plate does not say Trang chủ`)
      await plate.click(); await p.waitForTimeout(300)
      if (new URL(p.url()).pathname !== '/') bad.push(`${route}: the plate leads to ${p.url()}`)
      return bad
    })))).flat(),
  },
  // 23/12/2026: the password box of Sách stood at the foot of a 2498 px screen; on an upright monitor every door was a tall strip
  'FE-A20 a dialog stands in the middle of the window: wide, laptop and upright screen': {
    bug: { css: '@media(min-width:900px){.ui-sheet:not(.ui-sheet--pop){top:auto!important;bottom:24px!important;transform:translateX(-50%)!important}}' },
    run: async bug => (await Promise.all([[2498, 1344], [1366, 768], [1080, 1830]].flatMap(([width, height]) => [
      ['/system/tools', '.mcp-row, main button:not([aria-pressed])'], ['/ai', '[aria-label*="uỳ chọn"], [aria-label*="ùy chọn"]'],
    ].map(([route, open]) => withPage(route, { device: { viewport: { width, height } }, bug, wait: '.app-main h1' }, async p => {
      const at = `${width}x${height} ${route}`
      await p.locator(open).last().click().catch(() => {})
      const box = await p.waitForSelector('.ui-sheet:not(.ui-sheet--pop)', { timeout: 4000 }).catch(() => null)
      if (!box) return [`${at}: no dialog opened`]
      const [dx, dy, cut] = await box.evaluate(e => { const r = e.getBoundingClientRect(); return [Math.round(r.x + r.width / 2 - innerWidth / 2), Math.round(r.y + r.height / 2 - innerHeight / 2), r.top < 0 || r.bottom > innerHeight] })
      return [...(Math.abs(dx) > 2 || Math.abs(dy) > 2 ? [`${at}: the dialog is ${dx} px right and ${dy} px below the middle`] : []), ...(cut ? [`${at}: the dialog is cut off`] : [])]
    }))))).flat(),
  },
  'FE-A21 an upright monitor is not a narrow laptop: the room fills its width, the cards open under the corner and leave it in sight, names whole and off the pictures, Now Playing keeps room for the lyrics': {
    bug: { css: '@media(min-width:900px){.room-pic{--w:480px!important}}' },
    run: async bug => (await inTurn([...LOOKS.map(t => [t, 1080, 1830]), ['tron', 1200, 1920], ['noir', 1440, 2560]], ([theme, width, height]) => withPage('/', { device: { viewport: { width, height } }, theme, bug: STILL(bug), wait: '.room-spot' }, async p => {
      await p.waitForFunction(() => document.querySelector('.room-pic img').naturalWidth, null, { timeout: 8000 }).catch(() => {})
      return p.evaluate(async at => [...ROOM(), ...await CORNERS(CARDS)].map(x => `${at}: ${x}`), `${theme} ${width}x${height}`)
    }))).flat().concat(await withPage('/music/tracks', { device: { viewport: { width: 1080, height: 1830 } }, player: true, bug }, async p => {
      await p.locator('.pbar-open').click(); await p.waitForSelector('.npo-panel')
      const w = await p.locator('.npo-panel').evaluate(e => Math.round(e.getBoundingClientRect().width))
      return w < 480 ? [`Now Playing 1080x1830: the lyrics have ${w} px`] : []
    })),
  },
  // 23/12/2026, "Lag quá": the moving front page redrew 39 times a second for as long as it was open (4.6 MB/s to a remote screen)
  'FE-P10 a page nobody touches comes to rest: 9 s after opening it is redrawn at most twice a second': {
    bug: { css: '.app-main{animation:fe-p10 .5s linear infinite alternate}@keyframes fe-p10{to{opacity:.97}}' },
    run: async bug => (await Promise.all(['/', '/explore/news', '/explore/reports', '/music/albums', '/notes/forms/f0', '/f/victoria'].map(route => withPage(route, { device: DESKTOP, bug, wait: '.app-main, .v-page .f-list' }, async p => {
      await p.waitForTimeout(9000)
      const cdp = await p.context().newCDPSession(p); let n = 0
      cdp.on('Page.screencastFrame', e => { n++; cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {}) })
      await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 40 }); await p.waitForTimeout(2000)
      // a busy machine starts the photos late: look once more 4 s later. What never ends is still caught
      if (n / 2 > 2.5) { await p.waitForTimeout(4000); n = 0; await p.waitForTimeout(2000) }
      return n / 2 > 2.5 ? [`${route}: still redrawn ${Math.round(n / 2)} times a second`] : []
    })))).flat(),
  },
  'FE-D09 a GitHub list from an earlier day says so; one tap fetches the new one and it appears without a reload': {
    bug: { css: '.tr-behind{display:none!important}' },
    run: async bug => {
      const today = new Date().toISOString().slice(0, 10)
      const js = `let asked = 0, looks = 0; const f = window.fetch; window.fetch = (u, o) => { const s = String(u), J = x => Promise.resolve(new Response(JSON.stringify(x), { headers: { 'content-type': 'application/json' } }))
        if (s.endsWith('/trending/refresh')) { asked = window.__asked = (window.__asked ?? 0) + 1; return J({ status: 'started' }) }
        if (s.endsWith('/trending/dates')) return J(asked && looks++ > 0 ? ['${today}', '2026-12-01'] : ['2026-12-01'])
        return f(u, o) }`
      return withPage('/explore/trending', { device: DESKTOP, bug: { ...bug, js }, wait: '.tr-date select' }, async p => {
        if (await p.evaluate(() => window.__asked ?? 0)) return ['opening the page already asked the server (FE-D04)']
        if (!await p.locator('.tr-behind button').isVisible()) return ['nothing says that the list is from an earlier day']
        await p.locator('.tr-behind button').click()
        const ok = await p.waitForFunction(d => document.querySelector('.tr-date select')?.value === d, today, { timeout: 14_000 }).catch(() => null)
        const n = await p.evaluate(() => window.__asked ?? 0)
        return [...(n === 1 ? [] : [`the page asked the server ${n} times, expected 1`]), ...(ok ? [] : ["today's list did not appear"])]
      })
    },
  },
  'FE-D11 a new GitHub list shows its scores as they come in, without opening the page again': {
    bug: { js: "const st = window.setTimeout, si = window.setInterval; window.setInterval = (f, ms, ...a) => ms === 10000 ? 0 : si(f, ms, ...a); window.setTimeout = (f, ms, ...a) => ms === 10000 ? 0 : st(f, ms, ...a)" },
    run: async bug => {
      const js = `let n = 0; const f = window.fetch; window.fetch = async (u, o) => { const s = String(u); if (s.endsWith('/trending/dates')) return new Response('["' + new Date().toISOString().slice(0, 10) + '"]', { headers: { 'content-type': 'application/json' } }); const r = await f(u, o); if (!/\\/trending\\?date=/.test(s) || n++ > 0) return r; const l = (await r.json()).map(x => ({ ...x, impact_score: 0, impact_label: '' })); return new Response(JSON.stringify(l), { headers: { 'content-type': 'application/json' } }) }`
      return withPage('/explore/trending', { device: DESKTOP, bug: { js: (bug?.js ?? '') + ';' + js }, wait: '.tr-tier' }, async p => {
        const sum = () => [...document.querySelectorAll('.tr-tier-n')].reduce((a, e) => a + +e.textContent, 0)
        const bad = []; if (await p.evaluate(sum)) bad.push('the test list was scored from the start, nothing to test')
        if (!await p.locator('.tr-behind').isVisible()) bad.push('nothing says that the scores are still coming')
        if (!await p.waitForFunction(sum, null, { timeout: 14_000 }).catch(() => null)) bad.push('the scores never appeared on the open page')
        return bad
      })
    },
  },
  'FE-A13 theme and language stay behind "Tùy chỉnh" on Trang chủ; one click shows both, and they work': {
    bug: { css: '.home-sheet{display:none!important}' },
    run: async bug => (await Promise.all([PHONE, DESKTOP].map(device => withPage('/', { device, bug, wait: '.room-spot' }, async p => {
      const bad = [], sw = p.locator('.home-sheet :is(.set-themes, .ui-seg)'), btn = p.locator('.home-custom')
      if (await p.locator('.ui-seg, .set-themes').count()) bad.push('the switches show before anyone asked for them')
      await btn.click(); await p.waitForTimeout(500)
      const n = await sw.evaluateAll(l => l.filter(e => e.checkVisibility()).length)
      if (n !== 2) return [...bad, `${n} switches visible after opening, expected 2`]
      const q = await p.locator('.home-sheet').boundingBox(), v = p.viewportSize()
      if (q.y < 0 || q.x < 0 || q.x + q.width > v.width || q.y + q.height > v.height) bad.push(`the sheet runs off the screen (${JSON.stringify(q)})`)
      await sw.first().locator('button').nth(1).click()
      await p.waitForFunction(() => document.documentElement.dataset.theme === 'gothic', null, { timeout: 3000 }).catch(() => {})
      const theme = await p.evaluate(() => document.documentElement.dataset.theme)
      if (theme !== 'gothic') bad.push(`chose Gothic, but the theme is ${theme}`)
      // six looks here, all of them in a window of their own; the last one can be chosen there and is then among the six
      const few = await sw.first().locator('button').count()
      if (few > 6) bad.push(`${few} looks in the short list, allowed 6`)
      await p.locator('.set-all').click(); await p.waitForTimeout(400)
      const all = p.locator('.theme-sheet .set-theme'), names = await all.evaluateAll(l => l.map(e => e.dataset.look))
      if (names.length <= few) bad.push(`the full window shows ${names.length} looks`)
      else {
        const wide = await all.evaluateAll(l => l.filter(e => { const s = e.querySelector('span'), g = document.createRange(); g.selectNodeContents(s); return g.getBoundingClientRect().width > e.getBoundingClientRect().width + 1 }).map(e => e.dataset.look))
        if (wide.length) bad.push(`names wider than their card: ${wide}`)
        await all.last().click(); await p.waitForFunction(k => document.documentElement.dataset.theme === k, names.at(-1), { timeout: 3000 }).catch(() => {})
        const last = await p.evaluate(() => document.documentElement.dataset.theme)
        if (last !== names.at(-1)) bad.push(`chose ${names.at(-1)} in the full window, but the theme is ${last}`)
      }
      await p.keyboard.press('Escape'); await p.waitForFunction(() => !document.querySelector('.theme-sheet'), null, { timeout: 3000 }).catch(() => {})
      if (await p.locator('.theme-sheet').count()) bad.push('Esc does not close the full window')
      await btn.click(); await p.waitForTimeout(400)
      if (await p.locator('.home-sheet .set-theme[aria-pressed="true"]').count() !== 1) bad.push('the look in use is missing from the short list')
      await p.keyboard.press('Escape'); await p.waitForFunction(() => !document.querySelector('.home-sheet'), null, { timeout: 3000 }).catch(() => {})
      if (await sw.count()) bad.push('Esc does not close them')
      return bad
    })))).flat(),
  },
  'FE-A24 the showroom: every look once on a shelf, found without accents, chosen with one tap and still there after a reload; a look that cannot be fetched changes nothing': {
    bug: { js: 'String.prototype.normalize = function () { return String(this) }' },   // accents left in: "phu si" finds nothing
    run: async bug => (await Promise.all([PHONE, DESKTOP, { viewport: { width: 1080, height: 1830 } }].map(device => withPage('/', { device, bug, wait: '.room-spot' }, async p => {
      const bad = [], at = `${device.viewport.width} px: `, cards = p.locator('.theme-sheet .set-theme'), box = p.locator('.tg-find input')
      const now = () => p.evaluate(() => [document.documentElement.dataset.theme ?? 'tron', getComputedStyle(document.documentElement).getPropertyValue('--c-bg').trim()].join(' '))
      await p.locator('.home-custom').click(); await p.locator('.set-all').click(); await p.locator('.tg-row').first().waitFor(); await p.waitForTimeout(500)
      const names = await cards.evaluateAll(l => l.map(e => e.dataset.look)), want = [...LOOKS, ...GALLERY]
      const lost = want.filter(t => names.filter(n => n === t).length !== 1)
      if (lost.length || names.length !== want.length) bad.push(`${names.length} cards for ${want.length} looks; not there exactly once: ${lost}`)
      const jumps = p.locator('.tg-jump button'), shelves = await p.locator('.tg-shelf').count()
      if (await jumps.count() !== shelves || await p.locator('.tg-shelf:not(:has(.set-theme))').count()) bad.push('a shelf is empty, or has no button that goes to it')
      await jumps.nth(shelves - 4).click(); await p.waitForTimeout(900)
      if (!await p.locator('.tg-shelf').nth(shelves - 4).evaluate(e => { const y = e.getBoundingClientRect().top, bar = document.querySelector('.tg-bar').getBoundingClientRect().bottom; return y > bar - 4 && y < innerHeight - 150 })) bad.push('the button of a shelf does not bring it into view')
      for (const [q, key, least] of [['phu si', 'g-fuji', 1], ['Phú Sĩ', 'g-fuji', 1], ['noel', 'g-baubles', 8], ['vu tru', 'g-galaxy', 10], ['zzzz', '', 0]]) {
        await box.fill(q); await p.waitForTimeout(150)
        const got = await cards.evaluateAll(l => l.map(e => e.dataset.look))
        if (key ? !got.includes(key) || got.length < least || got.length > 40 : got.length || !await p.locator('.theme-sheet .ui-empty, .theme-sheet [class*="empty"]').count()) bad.push(`searching "${q}" gives ${got.length ? got.slice(0, 5) : 'nothing'}`)
      }
      await p.route('**/looks/g-mars.css*', r => r.abort())
      const before = await now(); await box.fill('mars'); await p.locator('[data-look="g-mars"].set-theme').click(); await p.waitForTimeout(400)
      if (await now() !== before) bad.push(`a look that could not be fetched still changed the page to ${await now()}`)
      if (!/chưa|không|lỗi/i.test(await p.locator('.tg-say').textContent())) bad.push('nothing says that the look could not be fetched')
      await box.fill('phu si'); await p.locator('[data-look="g-fuji"].set-theme').click({ timeout: 2000 }).catch(() => {}); await p.waitForTimeout(500)
      const after = await now(); if (!after.startsWith('g-fuji ') || after.split(' ')[1] === before.split(' ')[1]) bad.push(`chose Fuji, but the page is ${after}`)
      const photo = await cards.first().locator('img').evaluate(i => i.complete && i.naturalWidth).catch(() => 0); if (!photo) bad.push('the photograph on a card does not load')
      await p.evaluate(() => localStorage.setItem('cozyroom-theme', document.documentElement.dataset.theme ?? 'tron'))
      return bad.map(b => at + b)
    })))).concat(await withPage('/', { theme: 'g-fuji', bug, wait: '.room-spot' }, async p => {
      const [t, bg] = await p.evaluate(() => [document.documentElement.dataset.theme, getComputedStyle(document.documentElement).getPropertyValue('--c-bg').trim()])
      return t === 'g-fuji' && fs.readFileSync(path.join(DIST, 'looks/g-fuji.css'), 'utf8').includes(`--c-bg: ${bg};`) ? [] : [`a saved gallery look opens as ${t} on ${bg}`]
    })).flat(),
  },
  'FE-A27 the look of the day: comes by itself only to who never chose, one tap follows the paper and one tap brings the own look back, a hand-made choice ends it, a form keeps its look; its sound starts with the first touch, waits while a song plays, and one tap ends it': {
    bug: { js: "{ const get = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { return k === 'cozyroom-look-day' ? 'on' : get.call(this, k) } }" },   // everybody follows, asked or not
    run: async bug => {
      const list = JSON.parse(fs.readFileSync(path.join(DIST, 'bao/index.json'), 'utf8')), look = { key: 'dune', topic: 'Sa mạc nở hoa', sound: 'ocean', why: 'Hôm nay có tin về sa mạc, nên tờ báo chọn giao diện cát.' }
      const feed = (p, key) => p.route('**/bao/index.json', r => r.fulfill({ json: [{ ...list[0], look: { ...look, key } }, ...list.slice(1)] }))
      const now = p => p.evaluate(() => document.documentElement.dataset.theme ?? 'tron'), open = async p => { await p.goto(BASE + '/'); await p.locator('.room-spot').first().waitFor(); await p.waitForTimeout(900) }
      return [...await Promise.all([PHONE, DESKTOP].map(device => withPage('/', { device, theme: 'victoria', bug, wait: '.room-spot' }, async p => {
        const bad = [], at = `${device.viewport.width} px: `, b = p.locator('.home-sheet .day-look'), say = async (want, when) => { const t = await now(p); if (t !== want) bad.push(`${when}: ${t}, wanted ${want}`) }
        // withPage puts the saved look back on every load: the later loads here must find what the app itself saved
        await feed(p, 'dune'); await open(p); await say('victoria', 'a look chosen before')
        await p.locator('.home-custom:not(.home-mute)').click(); await b.waitFor(); await p.waitForTimeout(400)
        // one line, with the button of the gallery beside it, and nothing told around it
        const [box, all] = await p.evaluate(() => { SETTLE(); return ['.home-sheet .day-look', '.home-sheet .set-all'].map(s => { const { y, height } = document.querySelector(s).getBoundingClientRect(); return { y, height } }) }); if (box.height < 43.5 || box.height > 60 || Math.abs(all.y - box.y) > 1) bad.push(`the paper takes ${Math.round(box.height)} px of the settings, or a line of its own`)
        if (await p.locator('.home-sheet .set-more').evaluate(e => [...e.querySelectorAll('.ui-btn-label')].some(x => x.scrollWidth > x.clientWidth))) bad.push('a button of the looks is cut')
        for (const w of [look.why, look.topic]) if ((await p.locator('.home-sheet').textContent()).includes(w)) bad.push(`the settings tell "${w}"`)
        await b.click(); await p.waitForTimeout(300); await say('dune', 'after following the paper')
        await b.click(); await p.waitForTimeout(300); await say('victoria', 'after going back to the own look')
        await b.click(); await p.waitForTimeout(300); await p.locator('.home-sheet .set-theme[data-look="gothic"]').click(); await p.waitForTimeout(300); await say('gothic', 'a look chosen by hand')
        if (await p.evaluate(() => localStorage.getItem('cozyroom-look-day')) !== 'off') bad.push('the paper still changes the look after a choice by hand')
        return bad.map(b => at + b)
      }))), await withPage('/', { theme: null, player: true, bug, wait: '.room-spot' }, async p => {
        await p.addInitScript(EARS); await feed(p, 'dune'); await open(p)
        const bad = [], mute = p.locator('.home-mute'), heard = () => p.evaluate(HEARD), hear = async (want, when) => { const h = await heard(); if (h !== want) bad.push(`${when} "${h || 'nothing'}" sounds, wanted "${want || 'nothing'}"`) }
        await hear('', 'before the first touch'); await p.mouse.click(5, 300); await p.waitForTimeout(300); await hear('ocean', 'after the first touch')
        const song = p.locator('.mini-pp').first()
        await song.click(); await p.waitForTimeout(400); await hear('SONG', 'while a song plays'); await song.click(); await p.waitForTimeout(400); await hear('ocean', 'after the song was paused')
        const b = await mute.boundingBox(); if (!b || Math.min(b.width, b.height) < 43.5) bad.push('no button of 44 px on Trang chủ ends the sound')
        else { await mute.click(); await p.waitForTimeout(200); await hear('', 'after one tap on silence'); await open(p); await p.mouse.click(5, 300); await p.waitForTimeout(300); await hear('', 'silence was chosen, the page opened again:') }
        const first = await now(p); if (first !== 'dune') bad.push(`who never chose sees ${first}, wanted the look of the day`)
        await p.unroute('**/bao/index.json'); await feed(p, 'g-fuji'); await open(p); const next = await now(p); if (next !== 'g-fuji') bad.push(`the next morning brings ${next}, wanted the new look`)
        await p.unroute('**/bao/index.json'); await feed(p, 'g-not-known-yet'); await open(p); if (await now(p) !== 'g-fuji') bad.push('a look this version does not know changed the page')
        // the form of the mock is dressed as Victoria: the paper's look waits until the form is closed
        await p.unroute('**/bao/index.json'); await feed(p, 'gothic'); await p.evaluate(() => sessionStorage.setItem('cozyroom_owner_password', 'x')); await p.goto(BASE + '/notes/forms/f0'); await p.locator('.s-item').first().waitFor(); await p.waitForTimeout(900)
        if (await now(p) !== 'victoria') bad.push(`an open form wears ${await now(p)} instead of its own look`)
        await open(p); if (await now(p) !== 'gothic') bad.push(`after the form the page wears ${await now(p)}, wanted the look of the day`)
        return bad
      })].flat()
    },
  },
  'FE-A32 one look for every app of the house: a look put on in another app is worn from the first paint and when the app comes back to the front, a choice here is told to the others with the day of the paper, and a card of the house carries it along': {
    bug: { js: "Object.defineProperty(document, 'cookie', { get: () => '', set() {} })" },
    run: async bug => (await Promise.all([PHONE, DESKTOP].map(device => withPage('/', { device, theme: 'victoria', bug, wait: '.room-spot' }, async p => {
      const bad = [], x = p.context(), at = `${device.viewport.width} px: `, no = (ok, what) => { if (!ok) bad.push(at + what) }
      const list = JSON.parse(fs.readFileSync(path.join(DIST, 'bao/index.json'), 'utf8')), day = list[0].date
      await p.route('**/bao/index.json', r => r.fulfill({ json: [{ ...list[0], look: { key: 'dune', topic: 'x', why: 'x' } }, ...list.slice(1)] }))
      const tell = v => x.addCookies([{ name: 'home_look', value: v, url: BASE }]), said = async () => (await x.cookies(BASE)).find(c => c.name === 'home_look')?.value
      const worn = async (want, when) => { await p.waitForFunction(w => (document.documentElement.dataset.theme ?? 'tron') === w, want, { timeout: 5000 }).catch(() => {}); const t = await p.evaluate(() => document.documentElement.dataset.theme ?? 'tron'); no(t === want, `${when}: ${t}, wanted ${want}`) }
      const open = async () => { await p.goto(BASE + '/'); await p.locator('.room-spot').first().waitFor() }
      no(await said() === 'victoria', `the look chosen before is told as "${await said()}"`)
      // the first paint: what stands on the page before a line of the app has run
      await tell('gothic'); await p.addInitScript(() => { window.worn = []; new MutationObserver(() => window.worn.push(document.documentElement.dataset.theme)).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-theme'] }) })
      await open(); await worn('gothic', 'another app put on Gothic'); const seen = await p.evaluate(() => [...new Set(window.worn)].join()); no(seen === 'gothic', `the page opened as ${seen}, one after the other`)
      await tell('g-fuji'); await p.evaluate(() => window.dispatchEvent(new Event('focus'))); await worn('g-fuji', 'back from another app that wears Fuji')
      await tell('g-not-known-yet'); await open(); await worn('victoria', 'a look this version does not know: the own look')
      // a choice here
      await p.locator('.home-custom:not(.home-mute)').click(); await p.locator('.home-sheet .set-theme[data-look="tron"]').click(); await worn('tron', 'chosen by hand'); await p.waitForTimeout(100); no(await said() === 'tron', `a choice by hand is told as "${await said()}"`)
      await p.locator('.home-sheet .day-look').click(); await worn('dune', 'following the paper'); await p.waitForTimeout(100); no(await said() === `dune.${day}`, `the look of the day is told as "${await said()}"`)
      // another app had the paper of tomorrow first: the older list here does not take it back
      await tell('gothic.2099-01-01'); await open(); await worn('gothic', 'the look of a newer issue'); await p.waitForTimeout(700); await worn('gothic', 'a moment later'); no(await said() === 'gothic.2099-01-01', `the newer issue was overwritten with "${await said()}"`)
      // the cards: to an app of the house with the look, to any other place without
      const links = [{ id: 'a', place: 'desk', name: 'Trong nhà', url: BASE + '/x?a=1' }, { id: 'b', place: 'desk', name: 'Ngoài', url: 'https://example.com/y' }]
      await p.route(u => /\/forms\/links$/.test(u.pathname), r => r.fulfill({ json: links })); await p.goto(BASE + '/?goc=desk'); await p.locator('.link-tile').nth(1).waitFor()
      const to = await p.evaluate(() => { document.addEventListener('click', e => e.preventDefault()); return [...document.querySelectorAll('.link-tile')].map(a => { a.click(); return a.href }) })
      no(to[0] === `${links[0].url}&look=gothic.2099-01-01`, `the card of the house leads to ${to[0]}`); no(to[1] === links[1].url, `a card of another place leads to ${to[1]}`)
      return bad
    })))).flat(),
  },
  'FE-A33 the mouse rests on a corner: a line around each of its things, its cards open beside them and cover none; the card pointed at and its thing are marked together, both ways, also in the open corner; a finger gets the sheet as before': {
    bug: { css: '.things .is-lit path:last-child{stroke-width:1.5!important}' },
    run: async bug => {
      const sizes = [DESKTOP, { viewport: { width: 1786, height: 1000 } }, { viewport: { width: 1080, height: 1830 } }, { viewport: { width: 1100, height: 720 } }]
      const lit = () => { const g = document.querySelectorAll('.things .is-lit'); return g.length === 1 && parseFloat(getComputedStyle(g[0].lastElementChild).strokeWidth) >= 3 ? g[0].dataset.thing : `${g.length} things` }
      const mid = async l => { const b = await l.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2] }
      const ways = await Promise.all(sizes.map(device => withPage('/', { device, bug, wait: '.room-spot' }, async p => {
        // out of the corner and its cards: a place on the edge of the screen that is not beside them
        const away = async () => p.mouse.move(...await p.evaluate(() => { const all = [...document.querySelectorAll('.petal, .room-spot[data-on]')].map(e => e.getBoundingClientRect()), out = ([x, y]) => x < Math.min(...all.map(r => r.left)) - 30 || x > Math.max(...all.map(r => r.right)) + 30 || y < Math.min(...all.map(r => r.top)) - 30 || y > Math.max(...all.map(r => r.bottom)) + 30; return [[3, innerHeight / 2], [innerWidth - 3, innerHeight / 2], [3, 3], [3, innerHeight - 3], [innerWidth - 3, innerHeight - 3]].find(out) ?? [3, 3] }))
        const bad = [], at = `${device.viewport.width} px: `, no = (ok, what) => { if (!ok) bad.push(at + what) }
        for (const place of ['nook', 'window', 'desk', 'cabinet']) {
          await p.mouse.move(...await mid(p.locator(`[data-place="${place}"]`)), { steps: 3 }); if (!await p.locator(`.bloom .place-${place} .petal`).first().waitFor({ timeout: 3000 }).then(() => true, () => false)) { no(false, `${place}: no cards come`); continue }
          await p.waitForTimeout(250); bad.push(...(await p.evaluate(() => {
            // 25/12/2026, "không được đẹp": they came out small and slanted, over each other, and landed out of line
            const fly = [...document.querySelectorAll('.petal')].map(e => e.getAnimations().find(x => x.animationName === 'petal')?.effect.getComputedTiming().endTime ?? 0)
            const out = CARDS(true), at = [...document.querySelectorAll('.petal')].map(e => e.getBoundingClientRect()), doors = [...document.querySelectorAll('.bloom .home-tile')].map(e => e.dataset.door), things = [...document.querySelectorAll('.things g')], r = e => e.getBoundingClientRect()
            if (Math.max(...fly) > 700) out.push(`the cards take ${Math.round(Math.max(...fly))} ms to lie still`)
            at.forEach((a, i) => { const rest = at.filter((_, j) => j !== i); if (rest.length && !rest.some(b => Math.abs(a.top - b.top) < 2 || Math.abs(a.left - b.left) < 2)) out.push(`card ${i + 1} stands out of line`); if (rest.some(b => a.left < b.right + 8 && b.left < a.right + 8 && a.top < b.bottom + 8 && b.top < a.bottom + 8)) out.push(`card ${i + 1} touches another`) })
            if (things.map(g => g.dataset.thing).join() !== doors.join()) out.push(`cards ${doors}, but lines around ${things.map(g => g.dataset.thing)}`)
            for (const t of document.querySelectorAll('.petal')) { const c = r(t); if (c.left < 0 || c.top < 0 || c.right > innerWidth || c.bottom > innerHeight) out.push(`the card ${t.textContent} is off the screen`)
              // over a thing of its own corner: none may lose a quarter of itself
              for (const g of things) { const q = r(g), w = Math.min(c.right, q.right) - Math.max(c.left, q.left), h = Math.min(c.bottom, q.bottom) - Math.max(c.top, q.top); if (w > 0 && h > 0 && w * h > q.width * q.height * .25) out.push(`the card ${t.textContent} lies over the thing ${g.dataset.thing}`) }
              for (const e of document.querySelectorAll('.home-custom')) { const q = r(e); if (Math.min(c.right, q.right) - Math.max(c.left, q.left) > 8 && Math.min(c.bottom, q.bottom) - Math.max(c.top, q.top) > 8) out.push(`the card ${t.textContent} lies over a button of the page`) } }
            return out
          })).map(x => `${at}${place}: ${x}`))
          await p.waitForTimeout(500)   // the cards have landed
          const cards = p.locator('.bloom .home-tile'), n = await cards.count()
          // slowly from the corner to the first card, as a hand does it
          // a machine that holds this hand still for longer than the 110 ms after which another corner takes over: the walk is made again
          let there = false
          for (let go = 0; go < 4 && !there; go++) {
            if (go) { await away(); await p.locator('.bloom').waitFor({ state: 'detached' }); await p.mouse.move(...await mid(p.locator(`[data-place="${place}"]`)), { steps: 3 }); await p.locator(`.bloom .place-${place} .petal`).nth(n - 1).waitFor(); await p.waitForTimeout(700) }
            const [x, y] = await mid(p.locator(`[data-place="${place}"]`)), [X, Y] = await mid(cards.first())
            await p.evaluate(() => { let at = 0; window.STOOD = 0; window.WALK?.abort(); window.WALK = new AbortController(); addEventListener('pointermove', () => { const t = performance.now(); if (at) window.STOOD = Math.max(window.STOOD, t - at); at = t }, { capture: true, signal: window.WALK.signal }) })
            for (let k = 1; k <= 12; k++) { await p.mouse.move(x + (X - x) * k / 12, y + (Y - y) * k / 12); await p.waitForTimeout(60) }
            there = await p.locator(`.bloom:not([data-closing]) .place-${place} .petal`).count() === n
            if (!there && await p.evaluate(() => window.STOOD) < 90) break
          }
          no(there, `${place}: the cards are gone before the mouse reaches them`); if (await cards.count() !== n || !there) continue
          for (let i = 0; i < n; i++) { const door = await cards.nth(i).getAttribute('data-door'); await p.mouse.move(...await mid(cards.nth(i)), { steps: 6 }); await p.waitForTimeout(60); const now = await p.evaluate(lit); no(now === door, `${place}: the mouse is on the card ${door}, lit is ${now}`) }
          await away(); await p.locator('.bloom').waitFor({ state: 'detached', timeout: 3000 }).catch(() => no(false, `${place}: the cards stay after the mouse left`))
        }
        if (bad.length) return bad
        // the other way: from the thing to its card. The robot stands in the open, its middle is robot
        const robot = async () => { const [x, y] = await p.evaluate(() => { const r = document.querySelector('.room-pic').getBoundingClientRect(); return [r.left + r.width * .358, r.top + r.height * .64] }); await p.mouse.move(x, y, { steps: 3 }); return [x, y] }
        const spot = await robot(); await p.locator('.petal').first().waitFor(); await robot(); await p.waitForTimeout(150); no(await p.locator('.petal[data-lit] [data-door="ai"]').count() === 1, 'the mouse is on the robot, but its card is not marked')
        await p.mouse.click(...spot); await p.locator('.corner-sheet .home-tile[data-door="notes"]').waitFor(); no(!await p.locator('.bloom').count(), 'the flower stays over the open corner')
        await p.waitForTimeout(600); await p.locator('.corner-sheet .home-tile[data-door="forms"]').hover(); await p.waitForTimeout(80); const now = await p.evaluate(lit); no(now === 'forms', `in the open corner the mouse is on Form, lit is ${now}`)
        return bad
      })))
      // 26/12/2026, "sao tất cả nội thất đều không bo hết khi hover vậy": on a large screen a quarter of the strong line was missing. It must be the same picture as a line without any gap
      ways.push(...await Promise.all(['nook', 'window', 'desk', 'cabinet'].map(place => withPage('/', { device: { viewport: { width: 2560, height: 1440 } }, bug, wait: '.room-spot' }, async p => {
        const bad = []; await p.addStyleTag({ content: '.acts{visibility:hidden}' }); await p.mouse.move(...await mid(p.locator(`[data-place="${place}"]`)), { steps: 3 }); await p.locator(`.bloom .place-${place} .petal`).first().waitFor(); await p.waitForTimeout(800)
        for (const c of await p.locator('.bloom .home-tile:not(.link-tile)').all()) {
          const door = await c.getAttribute('data-door'); await p.mouse.move(...await mid(c), { steps: 4 }); await p.waitForTimeout(700); const g = p.locator('.things .is-lit'); if (await g.count() !== 1) { bad.push(`2560 px: no line around ${door}`); continue }
          const clip = await g.boundingBox(), is = await p.screenshot({ clip }); await p.evaluate(() => document.querySelector('.things .is-lit').lastElementChild.style.setProperty('stroke-dasharray', 'none', 'important')); if (!is.equals(await p.screenshot({ clip }))) bad.push(`2560 px: the line around ${door} is open`)
        }
        return bad
      }))))
      // 25/12/2026, the gate on a busy machine: the mouse crossed one corner and stopped on another in the very moment the cards of the first came. That move was lost, the wrong cards stayed
      ways.push(await withPage('/', { device: DESKTOP, bug, wait: '.room-spot' }, p => p.evaluate(async () => {
        const go = k => { const e = document.querySelector(`[data-place="${k}"]`), r = e.getBoundingClientRect(); e.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 })) }
        const st = window.setTimeout; let crossed = false
        window.setTimeout = (f, ms, ...a) => st(ms > 40 && ms < 200 ? () => { f(); if (!crossed) { crossed = true; go('window') } } : f, ms, ...a)
        go('nook'); await new Promise(r => st(r, 1500)); window.setTimeout = st
        const open = document.querySelector('.bloom .place')?.className ?? 'no cards'
        return !crossed ? ['nothing waits before the cards come, this check tests nothing'] : open.includes('place-window') ? [] : [`the mouse crossed "nook" and stopped on "window", open is: ${open}`]
      })))
      // 25/12/2026, "chuyển hover từ khu vực này sang khu vực khác bị 1 khoảng delay": every little move set the clock back, so the other corner came only once the hand was quite still, 0.8 to 1.3 s
      ways.push(await withPage('/', { device: DESKTOP, bug, wait: '.room-spot' }, p => p.evaluate(async () => {
        const at = k => { const r = document.querySelector(`[data-place="${k}"]`).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] }, nap = ms => new Promise(r => setTimeout(r, ms))
        const go = (x, y) => document.elementFromPoint(x, y).dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', clientX: x, clientY: y })), open = k => !!document.querySelector(`.bloom .place-${k}`)
        const [a, b] = [at('nook'), at('window')]; go(...a); for (let i = 0; i < 200 && !open('nook'); i++) await nap(20)
        await nap(700); for (let k = 1; k <= 8; k++) { go(a[0] + (b[0] - a[0]) * k / 8, a[1] + (b[1] - a[1]) * k / 8); await nap(16) }
        let n = 0; for (; n < 120 && !open('window'); n++) { go(b[0] + n % 4, b[1] + n % 3); await nap(16) }   // the hand has arrived and is never quite still
        return open('window') ? [] : ['the hand has come from "nook" to "window" and trembles a little: the cards of "window" do not come']
      })))
      if (ways.flat().length) return ways.flat()   // broken already: no need to go through every look
      const looks = await inTurn([...LOOKS, ...GALLERY].map(theme => ({ theme })), ({ theme }) => withPage('/', { device: DESKTOP, theme, bug: STILL(bug), wait: '.room-spot' }, async p => {
        const bad = []; await p.evaluate(() => document.fonts.ready)
        for (const place of ['nook', 'window', 'desk', 'cabinet']) { await p.mouse.move(...await mid(p.locator(`[data-place="${place}"]`)), { steps: 2 }); if (!await p.locator(`.bloom .place-${place} .petal`).first().waitFor({ timeout: 5000 }).then(() => true, () => false)) { bad.push(`${theme} ${place}: no cards come`); continue } bad.push(...(await p.evaluate(() => CARDS(true))).map(x => `${theme} ${place}: ${x}`)) }
        return bad
      }))
      const finger = await withPage('/', { device: PHONE, bug, wait: '.room-spot' }, async p => { await p.locator('[data-place="nook"]').tap(); await p.locator('.corner-sheet').waitFor(); return await p.locator('.bloom').count() ? ['a finger gets the flower and the sheet'] : [] })
      return [...ways.flat(), ...looks.flat(), ...finger]
    },
  },
  'FE-A28 opening the app starts no music: the last song waits where it was; a page that reloads itself in the middle of a song plays on': {
    bug: { js: "try { sessionStorage.setItem('hs-on', '1') } catch {}" },   // every opening taken for a reload in the middle of a song
    run: async bug => (await Promise.all([PHONE, DESKTOP].map(device => withPage('/', { device, bug, player: true, wait: '.room-spot' }, async p => {
      const bad = [], song = p.locator('.mini-pp, .pbar-pp').filter({ visible: true }).first(), hear = async (want, when) => { const h = await p.evaluate(HEARD); if (h !== want) bad.push(`${device.viewport.width} px: ${when} "${h || 'nothing'}" plays, wanted "${want || 'nothing'}"`) }
      await p.addInitScript(EARS); await p.evaluate(() => sessionStorage.clear()); await p.goto(BASE + '/'); await p.locator('.room-spot').first().waitFor(); await p.waitForTimeout(1200)
      await hear('', 'just opened:'); await p.mouse.click(5, 300); await p.keyboard.press('Shift'); await p.waitForTimeout(400); await hear('', 'after a touch on an empty place'); if (!await p.evaluate(() => localStorage.getItem('hs-player'))) bad.push('the last song is forgotten')
      await song.click(); await p.waitForTimeout(500); await hear('SONG', 'after a tap on play'); await p.reload(); await p.locator('.room-spot').first().waitFor(); await p.waitForTimeout(1200); await hear('SONG', 'after the page reloaded itself:')
      return bad
    })))).flat(),
  },
  'FE-A29 a card of one\'s own in a corner: only the owner adds it, its name and picture come from the page, it can be changed and removed, and it hangs well in every look': {
    bug: { js: "{ const has = Element.prototype.hasAttribute; Element.prototype.hasAttribute = function (n) { return n !== 'inert' && has.call(this, n) } }" },   // Esc reaches the sheet below too
    run: async bug => {
      const PIC = COVERS.light.toString('base64'), link = (id, name, more = {}) => ({ id, place: 'desk', name, url: `https://${id}.example.com/a`, ...more })
      // the service, in the page's own words: a list that remembers, and what was asked of it
      const serve = async (p, list, { down = false } = {}) => {
        const asked = []
        await p.route(/\/api\/v1\/(forms\/links|owner\/check)/, async r => {
          const q = r.request(), at = new URL(q.url()).pathname.replace(/^\/api\/v1(\/forms\/links)?/, ''), method = q.method(), say = (status, x) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(x) })
          if (at === '/owner/check') return r.fulfill({ status: 401 })
          if (down) return say(502, {})
          if (at.startsWith('/pics/')) return r.fulfill({ contentType: 'image/png', body: COVERS[at.slice(6)] ?? COVERS.light })
          if (method === 'GET') return say(200, list)
          if (q.headers()['x-owner-password'] !== 'x') return say(401, { error: 'owner' })
          const body = q.postDataJSON(); asked.push([method, at, body])
          if (at === '/look') return body.url.includes('nothing') ? say(502, { error: 'page' }) : say(200, { name: 'Trang mẫu', kind: 'image/png', data: PIC })
          if (method === 'DELETE') { list = list.filter(x => '/' + x.id !== at); return r.fulfill({ status: 204 }) }
          const { image, ...rest } = body, old = list.find(x => '/' + x.id === at), kept = { ...old, ...rest, id: old?.id ?? 'new', pic: image === undefined ? old?.pic : image ? 'light' : undefined }
          list = old ? list.map(x => x === old ? kept : x) : [...list, kept]; say(200, kept)
        })
        await p.goto(BASE + '/?goc=desk'); await p.locator('.place-more').waitFor()
        return asked
      }
      const small = { ...PHONE, viewport: { width: 375, height: 667 } }, upright = { viewport: { width: 1080, height: 1830 } }
      const flow = await Promise.all([small, DESKTOP, upright].map(device => withPage('/', { device, bug: STILL(bug), wait: '.room-spot' }, async p => {
        const bad = [], at = `${device.viewport.width} px: `, no = (ok, what) => { if (!ok) bad.push(at + what) }, sheet = p.locator('.link-sheet'), add = p.locator('.place-more .ui-btn').first(), cards = p.locator('.place-doors > .link-tile'), gone = l => l.waitFor({ state: 'detached', timeout: 5000 }).then(() => true, () => false)
        const fits = async what => bad.push(...(await p.evaluate(() => { SETTLE(); const s = document.querySelector('.link-sheet') ?? document.querySelector('.corner-sheet'), q = s.getBoundingClientRect(); return [...(s.scrollWidth > s.clientWidth + 1 ? ['it is wider than its sheet'] : []), ...[...s.querySelectorAll('button, input:not([hidden])')].flatMap(e => { const r = e.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5 ? [`"${e.textContent}" is ${Math.round(r.width)}x${Math.round(r.height)}`] : r.left < q.left || r.right > q.right || e.scrollWidth > e.clientWidth + 1 && e.tagName === 'BUTTON' ? [`"${e.textContent}" is cut`] : [] })] })).map(x => `${at}${what}: ${x}`))
        const asked = await serve(p, []), wrote = () => asked.filter(a => a[1] !== '/look')
        await add.click(); await p.locator('.mu-pw').waitFor(); no(!await sheet.count(), 'a stranger is shown the form'); await p.keyboard.press('Escape'); no(await gone(p.locator('.mu-pw')), 'the password sheet does not close'); no(await p.locator('.corner-sheet').count(), 'Esc in the password sheet closed the corner too')
        if (bad.length) return bad
        await p.evaluate(() => sessionStorage.setItem('cozyroom_owner_password', 'x')); await fits('the corner')
        // what is no web address is refused here, and never asked for
        const address = p.locator('.link-sheet [type=url]'), name = p.locator('.link-field input').nth(1), send = p.locator('.link-act [type=submit]')
        await add.click(); await sheet.waitFor(); await fits('the form')
        for (const x of ['javascript:alert(1)', 'không phải link', 'https://a:b@c.com']) { await address.fill(x); await name.fill('x'); await send.click(); no(await p.locator('#link-wrong').count() === 1, `"${x}" is taken for an address`) }
        await p.waitForTimeout(900); no(!asked.length, `asked the service for what is no address: ${JSON.stringify(asked[0])}`)
        // the page gives its name and picture; a name already typed stays
        await name.fill(''); await address.fill('site.example.com/x'); await p.waitForFunction(() => document.querySelector('.link-look img')?.naturalWidth, null, { timeout: 8000 }).catch(() => no(false, 'the picture of the page does not come'))
        no(await name.inputValue() === 'Trang mẫu', `the name is "${await name.inputValue()}"`); await fits('the filled form')
        await send.click(); no(await gone(sheet), 'the form stays after saving')
        const [, , sent] = wrote()[0] ?? [, , {}]; no(sent.url === 'https://site.example.com/x' && sent.place === 'desk' && sent.image?.length > 100 && /^#[0-9a-f]{6}$/.test(sent.tone), `sent ${JSON.stringify({ ...sent, image: sent.image?.length })}`)
        no(await cards.count() === 1 && await cards.first().getAttribute('href') === 'https://site.example.com/x', 'the new card is not there, or leads elsewhere')
        bad.push(...(await p.evaluate(() => CARDS())).map(x => at + x))
        // change it: the words only, so the picture is not sent again; then a page that gives nothing; then remove it
        await p.locator('.place-more .ui-btn').nth(1).click(); await cards.first().click(); await sheet.waitFor(); await name.fill('Tên khác'); await send.click(); no(await gone(sheet), 'the form stays after a change')
        const [how, , two] = wrote()[1] ?? [, , {}]; no(how === 'PUT' && two.name === 'Tên khác' && !('image' in two), `the change sent ${how} ${JSON.stringify(two).slice(0, 90)}`)
        await cards.first().click(); await sheet.waitFor(); await address.fill('nothing.example.com'); await p.locator('.link-pick .ui-btn').nth(1).click(); await p.locator('.link-look b').waitFor({ timeout: 5000 }).catch(() => no(false, 'no letter where the page gives no picture')); no((await p.locator('.link-pick p').textContent()).length > 10, 'nothing says that the page gave no picture')
        await p.locator('.link-drop').click(); await p.locator('.dlg-danger').click(); no(await gone(sheet) && !await cards.count() && wrote().at(-1)[0] === 'DELETE', 'the card is not removed')
        return bad
      })))
      const down = await withPage('/', { device: PHONE, wait: '.room-spot' }, async p => { await serve(p, [], { down: true }); await p.waitForTimeout(500); const n = await p.locator('.place-doors > .home-tile').count(); return n >= 3 ? [] : [`the service is down: ${n} cards are left in the corner`] })
      // three kinds of card in every look; a long name ends in …, it does not run out of its card
      const looks = await inTurn([small, DESKTOP].flatMap(device => LOOKS.map(theme => ({ device, theme }))), ({ device, theme }) => withPage('/', { device, theme, bug: STILL(bug), wait: '.room-spot' }, async p => {
        await serve(p, [link('a', 'AGs', { pic: 'light', fit: 'icon', tone: '#dbd4e9' }), link('b', 'Ảnh', { pic: 'red', fit: 'cover' }), link('c', 'Chữ')]); await p.locator('.link-tile').first().waitFor(); await p.evaluate(() => document.fonts.ready)
        const bad = await p.evaluate(() => { const out = CARDS(), e = document.querySelector('.link-tile .hub-name'); e.textContent = 'Một cái tên dài gần bốn mươi chữ đó nha'; const n = e.getBoundingClientRect(), c = e.parentElement.getBoundingClientRect(), r = document.createRange(); r.selectNodeContents(e); if (n.left < c.left || n.right > c.right || getComputedStyle(e).overflowX !== 'hidden' || r.getBoundingClientRect().height > parseFloat(getComputedStyle(e).fontSize) * 2) out.push('a long name runs out of its card'); if (getComputedStyle(document.querySelector('.corner-sheet')).overflowX !== 'hidden') out.push('the corner scrolls sideways'); return out })
        return bad.map(x => `${device.viewport.width} px ${theme}: ${x}`)
      }))
      return [...flow.flat(), ...down, ...looks.flat()]
    },
  },
  // 25/12/2026, "sao 2 nút này kỳ thế": as big as the cards, stuck to them and to each other, in their shadow, one with a dark ring that a key had brought out
  'FE-A34 the buttons under the cards of a corner stand clear of them and are quieter; a button pressed with the mouse gets no keyboard ring, Tab brings the ring back': {
    bug: { js: "addEventListener('DOMContentLoaded', () => { const s = document.createElement('style'); s.textContent = ':root .place-more{margin-top:4px}:root[data-mouse] :focus-visible{outline:2px solid!important}'; document.head.append(s) })" },   // js: the page is opened a second time
    run: async bug => (await Promise.all([PHONE, DESKTOP].flatMap(device => ['neomorphism', 'tron', 'neobrutalism'].map(theme => withPage('/', { device, theme, bug, wait: '.room-spot' }, async p => {
      await p.route('**/forms/links', r => r.fulfill({ json: [{ id: 'x', place: 'desk', name: 'AGs', url: 'https://a.example.com/', pic: '', fit: 'icon', tone: '#dbd4e9' }] }))
      await p.goto(BASE + '/?goc=desk'); const two = p.locator('.place-more button'), at = `${device.viewport.width} px ${theme}: `, bad = []; await two.nth(1).waitFor(); await p.waitForTimeout(500)
      bad.push(...await p.evaluate(() => { SETTLE(); const r = e => e.getBoundingClientRect(), [a, b] = [...document.querySelectorAll('.place-more button')].map(r), cards = [...document.querySelectorAll('.place-doors > *')].map(r), low = Math.max(...cards.map(c => c.bottom)), out = []
        if (a.top - low < 14) out.push(`the buttons stand ${Math.round(a.top - low)} px under the cards`)
        if (b.left - a.right < 24) out.push(`${Math.round(b.left - a.right)} px between the two buttons`)
        if (Math.max(a.width, b.width) > cards[0].width * .9) out.push('a button is as wide as a card')
        if (Math.min(a.height, b.height) < 44) out.push('a button is too low for a finger')
        return out }))
      if (device === DESKTOP) {
        const ring = () => p.evaluate(() => getComputedStyle(document.activeElement).outlineStyle !== 'none')
        await two.nth(1).click(); await two.nth(1).click(); await p.keyboard.press('Shift'); if (await ring()) bad.push('pressed with the mouse, then Shift: a ring around the button')
        await p.keyboard.press('Shift+Tab'); if (!await ring()) bad.push('Tab: no ring to be seen')
      }
      return bad.map(x => at + x)
    }))))).flat(),
  },
  // 26/12/2026, "đổi favicon của cozyroom theo phong theme luôn"
  'FE-A35 the icon in the tab is the room of the look that is worn, with nothing around it, and it changes with the look': {
    bug: { js: "{ const set = Element.prototype.setAttribute; Element.prototype.setAttribute = function (k, v) { if (!(this.matches('link[rel=icon]') && k === 'href')) set.call(this, k, v) } }" },
    run: async bug => (await Promise.all([[...LOOKS], GALLERY.slice(0, 40), GALLERY.slice(40)].map(looks => withPage('/', { device: DESKTOP, theme: looks[0], bug, wait: '.room-spot' }, async p => {
      const bad = [], seen = new Map(), icon = () => p.evaluate(() => document.querySelector('link[rel="icon"]').getAttribute('href'))
      for (const look of looks) {
        // as another app of the house puts it on: the cookie, then this page comes to the front again
        await p.evaluate(t => { document.cookie = `home_look=${t}; path=/`; dispatchEvent(new Event('focus')) }, look)
        await p.waitForFunction(t => (document.documentElement.dataset.theme ?? 'tron') === t, look, { timeout: 9000 }).catch(() => bad.push(`${look}: not put on`))
        const href = await icon(); if (!href.split('?')[0].endsWith(`/looks/icon/${look}.webp`)) { bad.push(`${look}: the icon is ${href.slice(0, 40)}`); continue }
        // the room itself, with nothing around it: it reaches both sides, and the corners are clear
        const told = await p.evaluate(async src => {
          const i = new Image(); i.src = src; await i.decode(); const c = document.createElement('canvas'), n = c.width = c.height = 64, x = c.getContext('2d'); x.drawImage(i, 0, 0, n, n)
          const d = x.getImageData(0, 0, n, n).data, a = (u, v) => d[(v * n + u) * 4 + 3]; let l = n, r = 0; for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) if (a(u, v) > 60) { l = Math.min(l, u); r = Math.max(r, u) }
          return { wide: (r - l + 1) / n, corner: Math.max(a(0, 0), a(n - 1, 0), a(0, n - 1), a(n - 1, n - 1)), mid: a(n / 2, n / 2), print: String(d.filter((_, k) => k % 37 === 0)) }
        }, href).catch(() => null)
        if (!told) { bad.push(`${look}: its icon cannot be had`); continue }
        if (told.wide < .93 || told.corner > 20 || told.mid < 250) bad.push(`${look}: not the room by itself (${told.wide.toFixed(2)} wide, corner ${told.corner}, middle ${told.mid})`)
        if (seen.has(told.print)) bad.push(`${look} has the icon of ${seen.get(told.print)}`); seen.set(told.print, look)
      }
      return bad
    })))).flat(),
  },
  // 26/12/2026, "mở nhạc thì cái loa phát nhạc ra … tương tự với phim … đang dùng gì thì có tương tác của đồ vật đó"
  'FE-A36 the things of the room are at work when they are used: pointed at, pressed, on coming back from their room; the gramophone as long as a song plays; nothing goes on after that': {
    bug: { css: '.acts [data-act]{display:none}.act-turn{animation:none!important}.act-light{mix-blend-mode:normal!important}' },
    run: async bug => {
      const act = (p, k) => p.locator(`.acts [data-act="${k}"]`), seen = (p, k, ms = 2500) => act(p, k).waitFor({ timeout: ms }).then(() => true, () => false)
      // 26/12/2026, "dùng chính sprite gốc và vẽ lại hoạt ảnh từ chính chúng" and "nhiều cái khác vẫn như cũ đó là dùng asset khác lạc quẻ": every thing moves as frames of the room that is worn, and as nothing else.
      // "hoạt ảnh bị lỗi" (the comic stood still between two frames when the mouse had left it half open): looked at on every repaint, what shows is one whole frame, on the way out and on the way back
      const watch = () => { window.films = {}; const look = () => { for (const f of document.querySelectorAll('.acts [data-film]')) { const b = f.ownerSVGElement, w = b.viewBox.baseVal.width, m = b.getScreenCTM(), col = (m.e - f.getBoundingClientRect().left) / m.a / (w + 2), o = window.films[f.closest('[data-act]').dataset.act + ' ' + f.dataset.film] ??= { at: [], half: 0 }; o.many = Math.round((f.getBBox().width + 2) / (w + 2)); if (o.many < 2) continue; if (o.at.at(-1) !== Math.round(col)) o.at.push(Math.round(col)); if (Math.abs(col - Math.round(col)) > .02) o.half++ } requestAnimationFrame(look) }; look() }
      const corners = (await Promise.all(['nook', 'window', 'desk', 'cabinet'].map(place => withPage('/', { device: DESKTOP, bug, wait: '.room-spot' }, async p => {
        const bad = []; if (await p.locator('.acts [data-act]').count()) bad.push('a thing is at work though the app has only just been opened')
        const s = await p.locator(`[data-place="${place}"]`).boundingBox(), open = async () => { await p.mouse.move(s.x + s.width / 2, s.y + s.height / 2, { steps: 3 }); await p.locator(`.bloom .place-${place} .petal`).first().waitFor(); await p.waitForTimeout(700) }; await open(); await p.evaluate(watch)
        const cards = await p.locator('.bloom .home-tile:not(.link-tile)').evaluateAll(l => l.map(e => e.dataset.door)), to = async k => { const b = await p.locator(`.petal [data-door="${k}"]`).boundingBox(); await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 4 }) }
        for (const [i, k] of cards.entries()) {
          const point = () => to(k), leave = async () => { if (cards.length > 1) return to(cards[(i + 1) % cards.length]); await p.mouse.move(1430, 890) }, back = async () => { if (cards.length < 2) await open() }, gone = () => act(p, k).waitFor({ state: 'detached', timeout: 3000 }).then(() => true, () => false), films = () => p.evaluate(k => Object.fromEntries(Object.entries(window.films).filter(([n]) => n.startsWith(k + ' ')).map(([n, f]) => [n.split(' ')[1], f])), k)
          await p.evaluate(() => { window.films = {} }); await point(); if (!await seen(p, k)) { bad.push(`the mouse is on the card ${k}, its thing does nothing`); continue }
          await p.waitForFunction(k => Object.entries(window.films).some(([n, f]) => n.startsWith(k + ' ') && f.at.at(-1) > f.many * .3), k, { timeout: 2500 }).catch(() => {}); await leave(); if (!await gone()) bad.push(`${k}: left half way, it did not go back`)   // half way, and away
          const cut = await films(); await back(); await p.evaluate(() => { window.films = {} }); await point(); await p.waitForTimeout(2300); const full = await films()
          const what = await act(p, k).evaluate(e => ({ own: [...e.querySelectorAll('image')].every(i => i.getAttribute('href').includes(`/looks/acts/${document.documentElement.dataset.theme ?? 'tron'}/`)), drawn: e.querySelectorAll('path, rect, circle, ellipse, line, polygon, polyline, text').length })).catch(() => ({}))
          if (!what.own || what.drawn) bad.push(`${k}: not made of the room that is worn`)
          if (!Object.keys(full).length) bad.push(`${k}: nothing moves`)
          for (const [n, f] of Object.entries(full)) { if (f.at.at(-1) !== f.many - 1) bad.push(`${k}: ${n} does not keep its last frame`); const step = Math.max(...f.at.map((v, i) => Math.abs(v - (f.at[i - 1] ?? v)))); if (step > 4 || f.at.length < 4) bad.push(`${k}: ${n} does not run frame by frame (${f.at.length} seen, ${step} at once)`) }
          for (const [n, f] of Object.entries(cut)) if (f.half) bad.push(`${k}: ${n} shows parts of two frames when the mouse leaves it half way`)
          await leave(); if (!await gone()) bad.push(`${k}: left, but it did not go back`)
        }
        return bad
      })))).flat()
      const used = (await Promise.all([PHONE, DESKTOP].map(device => withPage('/music/tracks', { device, bug, player: true }, async p => {
        const bad = [], at = `${device.viewport.width} px: `, home = () => p.evaluate(() => { history.pushState({ key: 'x' }, '', '/'); dispatchEvent(new PopStateEvent('popstate', { state: { key: 'x' } })) }), pp = p.locator('.mini-pp, .pbar-pp').filter({ visible: true }).first()
        await pp.click(); await home(); await p.locator('.room-spot').first().waitFor(); if (!await seen(p, 'music')) bad.push('a song plays, the gramophone is silent')
        // 26/12/2026: "cần có hình trên đĩa và đĩa quay cho có motion ấy"
        const disc = () => p.locator('[data-disc]').evaluate(d => { const i = d.querySelector('image'), q = i.getBoundingClientRect(), pic = document.querySelector('.room-pic').getBoundingClientRect(); return { art: i.getAttribute('href'), turn: getComputedStyle(i).transform, wide: q.width / pic.width, light: [...d.querySelectorAll('svg')].map(s => getComputedStyle(s).mixBlendMode + ' ' + s.firstChild.getAttribute('href').split('/').slice(3, 5).join('/').split('.')[0]).join() } }).catch(() => null)
        const lie = await disc(); if (!lie || !/track-covers|looks\/icon/.test(lie.art) || lie.wide < .015) bad.push('the cover of the song is not on the record')
        // 27/12/2026: "hình đĩa to mà trong lạc quẻ … chỉ muốn chèn cái ảnh bìa vào tâm nhỏ đó thôi … như render ánh sáng trong game"
        if (lie && lie.wide > .05) bad.push('the cover is larger than the label of the record'); if (lie && lie.light !== 'multiply tron/disc,screen tron/disc') bad.push(`the cover does not lie in the light of the room: ${lie.light}`)
        await p.waitForTimeout(3200); const later = await disc(); if (lie && later?.turn === lie.turn) bad.push('a song plays, the record stands still')
        const n = await p.evaluate(() => [...document.querySelectorAll('.acts')].flatMap(a => a.getAnimations({ subtree: true })).filter(a => a.playState === 'running').map(a => a.effect.getTiming().easing + (a.effect.getKeyframes()[0].easing ?? '')).filter(e => !e.includes('steps')).length)
        if (n) bad.push(`${n} movements go on without steps while a song plays`)
        // soft: small steps, but not so many that the page is painted all the time
        const pace = await p.evaluate(() => [...document.querySelectorAll('.acts')].flatMap(a => a.getAnimations({ subtree: true })).filter(a => a.playState === 'running').map(a => { const k = a.effect.getKeyframes(); return [a.animationName, k.slice(0, -1).reduce((s, f) => s + +(/steps\((\d+)/.exec(f.easing)?.[1] ?? 0), 0) / (a.effect.getTiming().duration / 1000)] }).filter(([, r]) => r < 4 || r > 30))
        if (pace.length) bad.push(`steps a second, 4 to 30 allowed: ${pace.map(([k, r]) => `${k} ${r.toFixed(0)}`)}`)
        await pp.click(); await p.waitForTimeout(400); if (await act(p, 'music').count()) bad.push('the song was paused, the gramophone goes on'); const held = await disc(); await p.waitForTimeout(400); if (!held || (await disc()).turn !== held.turn) bad.push('the song was paused, the record goes on or is empty')
        return bad.map(b => at + b)
      })))).flat()
      const films = await withPage('/video', { device: PHONE, bug, wait: 'main' }, async p => {
        await p.evaluate(() => { history.pushState({ key: 'x' }, '', '/'); dispatchEvent(new PopStateEvent('popstate', { state: { key: 'x' } })) }); await p.locator('.room-spot').first().waitFor()
        const bad = await seen(p, 'films') ? [] : ['back from the films, the projector is dark']; await p.waitForTimeout(4200); if (await p.locator('.acts [data-act]').count()) bad.push('back from the films, the projector goes on for ever'); return bad
      })
      return [...corners, ...used, ...films]
    },
  },
  // 26/12/2026, "cần bong bóng quick navigate giữa các thẻ nữa đấy, icon của nó thì chính là hình của phòng thôi"
  'FE-A37 the bubble: on every page but Trang chủ, its face is the room in the look that is worn; two presses lead to any card; it can be dragged, stays where it was left and covers no button in its own place': {
    bug: { css: '.room-bubble{visibility:hidden}.rp-item{pointer-events:none}' },
    run: async bug => {
      const DOORS = ['music', 'films', 'books', 'comics', 'news', 'github', 'arxiv', 'top', 'notes', 'forms', 'ai', 'system', 'diagrams', 'colors']
      const go = (p, to) => p.evaluate(to => { history.pushState({ key: 'x' }, '', to); dispatchEvent(new PopStateEvent('popstate', { state: { key: 'x' } })) }, to)
      const links = p => p.route('**/forms/links', r => r.fulfill({ json: [{ id: 'x', place: 'desk', name: 'AGs', url: 'https://a.example.com/', pic: '', fit: 'icon', tone: '#dbd4e9' }] }))
      const small = { ...PHONE, viewport: { width: 375, height: 667 } }
      const walk = [PHONE, DESKTOP, { viewport: { width: 1080, height: 1920 } }].map(device => withPage('/notes', { device, theme: 'dune', bug, wait: 'main' }, async p => {
        const bad = [], at = `${device.viewport.width} px: `, ball = p.locator('.room-bubble'); await links(p)
        if (!await ball.isVisible()) return [at + 'no bubble']
        const round = await ball.evaluate(e => { const c = getComputedStyle(e); return c.backgroundColor !== 'rgba(0, 0, 0, 0)' && c.boxShadow !== 'none' && c.borderRadius === '50%' })
        if (round !== !!device.isMobile) bad.push(device.isMobile ? 'on a phone it is not a round button' : 'on a computer something is around the room')
        for (const k of DOORS) {
          await ball.click({ timeout: 5000 }); const item = p.locator(`.rp-item[data-door="${k}"]`); await item.waitFor()
          if (k === 'music') {
            await p.waitForTimeout(500)
            bad.push(...await p.evaluate(() => { const out = [], s = document.querySelector('.room-panel').getBoundingClientRect(), b = document.querySelector('.room-bubble').getBoundingClientRect()
              if (s.top < 0 || s.bottom > innerHeight || s.left < 0 || s.right > innerWidth) out.push('the panel runs off the screen')
              if (innerWidth >= 900 && s.bottom > b.top) out.push('the panel lies over its bubble')
              for (const i of document.querySelectorAll('.rp-item')) { const r = i.getBoundingClientRect(), n = i.lastElementChild; if (r.height < 44 || r.width < 44) out.push(`${n.textContent}: too small for a finger`); if (n.scrollHeight > n.clientHeight + 3) out.push(`${n.textContent}: its name is cut`) }
              if (document.querySelectorAll('.rp-item').length !== 15) out.push(`${document.querySelectorAll('.rp-item').length} cards, 15 expected`)
              for (const i of document.querySelectorAll('.rp-item image')) if (!i.getAttribute('href').split('?')[0].endsWith('/looks/room/dune.webp')) out.push('a card is not cut out of the room that is worn')
              return out }))
          }
          await item.click({ timeout: 5000 }).catch(() => bad.push(`${k}: cannot be pressed`)); await p.locator('.room-panel').waitFor({ state: 'detached', timeout: 5000 }).catch(() => bad.push(`${k}: the panel stays open`))
          await ball.click(); const now = await p.locator('.rp-item[aria-current]').evaluateAll(l => l.map(e => e.dataset.door)); if (now.join() !== k) bad.push(`pressed ${k}, arrived at ${now.join() || 'nothing'}`); await p.keyboard.press('Escape'); await p.locator('.room-panel').waitFor({ state: 'detached' })
        }
        if (!await ball.evaluate(e => e === document.activeElement)) bad.push('closed with Esc, the bubble has not got the focus back')
        await p.evaluate(() => { document.cookie = 'home_look=wuxia; path=/'; dispatchEvent(new Event('focus')) }); await p.waitForFunction(() => document.documentElement.dataset.theme === 'wuxia')
        await p.waitForFunction(() => { const i = document.querySelector('.room-bubble img'); return i?.getAttribute('src').includes('/wuxia.webp') && i.complete && i.naturalWidth > 0 }, null, { timeout: 5000 }).catch(() => {}); const face = await ball.locator('img').evaluate(i => [i.getAttribute('src'), i.complete && i.naturalWidth > 0]); if (!face[0].includes('/wuxia.webp?v=') || !face[1]) bad.push(`the look changed, the face is ${face}`)
        await go(p, '/'); await p.locator('.room-spot').first().waitFor(); if (await ball.count()) bad.push('a bubble on Trang chủ')
        return bad.map(b => at + b)
      }))
      const drag = [small, DESKTOP].map(device => withPage('/video', { device, bug, wait: 'main' }, async p => {
        const bad = [], at = `${device.viewport.width} px, dragged: `, ball = p.locator('.room-bubble'), W = device.viewport.width; if (!await ball.isVisible()) return [at + 'no bubble']
        const box = async () => { const b = await ball.boundingBox(), n = await ball.evaluate(e => e.offsetWidth); return { x: b.x + (b.width - n) / 2, y: b.y + (b.height - n) / 2 } }   // it is a little larger under the mouse
        const pull = async (x, y) => { const b = await ball.boundingBox(); await p.mouse.move(b.x + 30, b.y + 30); await p.mouse.down(); await p.mouse.move(x, y, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(450); return box() }
        const own = await box(), left = own.x < W / 2, there = await pull(left ? W * .7 : W * .3, 300)
        if (await p.locator('.room-panel').count()) bad.push('letting go opened the panel')
        if (left ? there.x < W - 100 : there.x > 100) bad.push(`not at the nearer side (${JSON.stringify(there)})`); if (Math.abs(there.y - 270) > 12) bad.push(`let go at 270, it stands at ${there.y}`)
        await p.reload(); await ball.waitFor(); const again = await box(); if (Math.abs(again.x - there.x) + Math.abs(again.y - there.y) > 4) bad.push('opened again, it has forgotten its place')
        const out = await pull(W / 2 + 20, 2); if (out.y < 0 || out.y > 120) bad.push(`pulled over the top it stands at ${out.y}`)
        const back = await pull(own.x + 34, own.y + 40); if (Math.abs(back.x - own.x) + Math.abs(back.y - own.y) > 4) bad.push(`put back, it stands at ${JSON.stringify(back)}, not ${JSON.stringify(own)}`)
        return bad.map(b => at + b)
      }))
      // in its own place no button of the page or of the bars is under it, once the page is scrolled to its end
      const clear = [PHONE, DESKTOP].flatMap(device => [false, true].map(player => withPage(player ? '/music/tracks' : '/notes', { device, player, bug, wait: 'main' }, async p => {
        const bad = []; for (const to of ['/ai', '/notes', '/video', '/read/books', '/explore/news', '/notes/forms', '/system/tools', '/music']) {
          await go(p, to); await p.waitForTimeout(700)
          bad.push(...(await p.evaluate(() => { const m = document.querySelector('.app-main'); m.scrollTop = m.scrollHeight; const b = document.querySelector('.room-bubble').getBoundingClientRect()
            return [...document.querySelectorAll('.app-main :is(a, button, input, textarea), .mini :is(a, button), .pbar :is(a, button), .app-tabs a')].filter(e => { const r = e.getBoundingClientRect(), x = Math.min(r.right, b.right) - Math.max(r.left, b.left), y = Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top); return e.checkVisibility({ visibilityProperty: true }) && !e.closest('[inert], .mu-scrub') && r.width && x > 0 && y > 0 && x * y > .25 * r.width * r.height }).map(e => `lies over "${(e.getAttribute('aria-label') || e.textContent).trim().slice(0, 30)}"`) })).map(x => `${device.viewport.width} px ${to}${player ? ' with a song' : ''}: ${x}`))
        }
        return bad
      })))
      // in every look, on the narrowest phone, the names are whole words that fit
      const all = [...LOOKS, ...GALLERY], names = [0, 1, 2].map(n => all.filter((_, i) => i % 3 === n)).map(looks => withPage('/notes', { device: { ...PHONE, viewport: { width: 375, height: 667 } }, theme: looks[0], bug, wait: 'main' }, async p => {
        const bad = []; if (!await p.locator('.room-bubble').isVisible()) return ['375 px: no bubble']; await p.locator('.room-bubble').click(); await p.locator('.rp-item').first().waitFor()
        for (const look of looks) {
          await p.evaluate(t => { document.cookie = `home_look=${t}; path=/`; dispatchEvent(new Event('focus')) }, look); await p.waitForFunction(t => (document.documentElement.dataset.theme ?? 'tron') === t, look, { timeout: 9000 }).catch(() => bad.push(`${look}: not put on`))
          bad.push(...(await p.evaluate(async () => { await document.fonts.ready; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
            return [...document.querySelectorAll('.rp-item > span:last-child')].flatMap(n => { const r = document.createRange(), t = n.firstChild; let at = 0; const split = t.data.split(' ').some(w => { r.setStart(t, at); r.setEnd(t, at + w.length); at += w.length + 1; return r.getClientRects().length > 1 }); return n.scrollHeight > n.clientHeight + 3 || split ? [`"${t.data}" is cut or broken in a word`] : [] }) })).map(x => `375 px ${look}: ${x}`))
        }
        return bad
      }))
      return (await Promise.all([...walk, ...drag, ...clear, ...names])).flat()
    },
  },
  // 26/12/2026, "hiện thị tên bài đang phát ở đây thay vì chỉ là Cozyroom"
  'FE-A38 the tab says the song and its artist while it plays, on every page, and Cozyroom again when it stops': {
    bug: { js: "Object.defineProperty(document, 'title', { get: () => 'Cozyroom', set() {} })" },
    run: async bug => (await Promise.all([PHONE, DESKTOP].map(device => withPage('/music/tracks', { device, bug, player: true }, async p => {
      const bad = [], at = `${device.viewport.width} px: `, says = (want, what) => p.waitForFunction(w => document.title === w, want, { timeout: 4000 }).catch(async () => bad.push(`${what}: the tab says "${await p.title()}", not "${want}"`)), pp = p.locator('.mini-pp, .pbar-pp').filter({ visible: true }).first()
      const song = await p.evaluate(() => { const { track: t } = JSON.parse(localStorage.getItem('hs-player')); return [t.title, t.artist_name].filter(Boolean).join(' · ') })
      if (await p.title() !== 'Cozyroom') bad.push(`nothing plays, the tab says "${await p.title()}"`)
      await pp.click(); await says(song, 'a song plays')
      await p.evaluate(() => { history.pushState({ key: 'x' }, '', '/notes'); dispatchEvent(new PopStateEvent('popstate', { state: { key: 'x' } })) }); await p.waitForTimeout(400); await says(song, 'another room')
      await pp.click(); await says('Cozyroom', 'paused'); return bad.map(b => at + b)
    })))).flat(),
  },
  // 26/12/2026, "mấy cái noise này … cũng có ý tưởng cho hoạt ảnh … hiệu ứng ngoài cửa sổ … củi đốt trong màn hình chiếu … rè ti vi"
  'FE-A39 the background sound is seen in the room while it is heard: weather and water in the window, fire and the three noises on the screen, each its own; in steps; chosen from the player bar, the panel hides neither': {
    bug: { css: '.moods{display:none}' },
    run: async bug => {
      const WINDOW = ['night', 'ocean', 'rain', 'stream'], CLOTH = ['fire', 'balanced-noise', 'bright-noise', 'dark-noise'], sounds = [...WINDOW, ...CLOTH]
      const heard = active => ({ 'bg-sounds': JSON.stringify({ active, volume: 0 }) })
      const views = await inTurn(sounds.map(s => ({ s })), ({ s }) => withPage('/', { device: DESKTOP, theme: 'dune', bug, store: heard(s), wait: '.room-spot' }, async p => {
        const bad = [], m = p.locator('.moods'); if (!await m.isVisible()) return { bad: [`${s}: nothing to be seen`] }
        if (await m.getAttribute('data-mood') !== s) bad.push(`${s}: the room shows ${await m.getAttribute('data-mood')}`)
        await p.waitForTimeout(900)
        // 26/12/2026, "dùng asset khác lạc quẻ": the view is drawn with the room, in the look that is worn, and nothing is painted over it
        bad.push(...(await p.evaluate(s => { const m = document.querySelector('.moods'); return [...[...m.querySelectorAll('image')].some(i => i.getAttribute('href').includes(`/looks/moods/${document.documentElement.dataset.theme ?? 'tron'}/${s}.webp`)) ? [] : ['not a view of the room that is worn'], ...m.querySelector('path, rect, circle, ellipse, line, polygon, polyline, canvas') ? ['a shape is drawn over the room'] : []] }, s)).map(x => `${s}: ${x}`))
        bad.push(...(await p.evaluate(() => { const l = document.querySelector('.moods').getAnimations({ subtree: true }).filter(a => a.effect.getTiming().iterations === Infinity), out = []
          if (!l.length) out.push('it does not move'); const smooth = l.filter(a => ![a.effect.getTiming().easing, ...a.effect.getKeyframes().map(k => k.easing)].some(e => e?.includes('steps'))); if (smooth.length) out.push(`${smooth.length} movements without steps`); return out })).map(x => `${s}: ${x}`))
        // the picture itself: the place of this sound is another one than without it, the other place is untouched
        const r = await p.locator('.room-pic').boundingBox(), cut = async ([x, y, w, h]) => (await p.screenshot({ clip: { x: r.x + r.width * x, y: r.y + r.height * y, width: r.width * w, height: r.height * h } })).toString('base64')
        const view = [await cut([.668, .29, .03, .08]), await cut([.205, .375, .04, .05])]
        await p.addStyleTag({ content: '.moods{display:none!important}' }); const bare = [await cut([.668, .29, .03, .08]), await cut([.205, .375, .04, .05])], own = WINDOW.includes(s) ? 0 : 1
        if (view[own] === bare[own]) bad.push(`${s}: ${own ? 'the screen' : 'the window'} shows nothing of it`); if (view[1 - own] !== bare[1 - own]) bad.push(`${s}: it is seen in the wrong place`)
        return { bad, pic: view[own] }
      }), 4)
      const bad = views.flatMap(v => v.bad), pics = views.map(v => v.pic).filter(Boolean); if (new Set(pics).size !== pics.length) bad.push('two sounds look the same')
      await withPage('/', { device: DESKTOP, theme: 'dune', player: true, bug, wait: '.room-spot' }, async p => {
        if (await p.locator('.moods').count()) bad.push('no sound, and yet a view')
        await p.locator('.pbar-extra button').last().click(); const s = p.locator('[data-sheet]'); await s.waitFor(); await s.locator('.set-chips button').nth(1).click(); await p.locator('.moods').waitFor({ timeout: 4000 }).catch(() => bad.push('a sound was chosen, the room does not show it'))
        const b = await s.boundingBox(), r = await p.locator('.room-pic').boundingBox()
        for (const [x, y, w, h, name] of [[.62, .2, .15, .24, 'the window'], [.195, .28, .12, .165, 'the screen']]) if (b.x < r.x + r.width * (x + w) && b.x + b.width > r.x + r.width * x && b.y < r.y + r.height * (y + h) && b.y + b.height > r.y + r.height * y) bad.push(`the panel lies over ${name}`)
        if (await p.locator('.ui-scrim').evaluate(e => getComputedStyle(e).backgroundColor) !== 'rgba(0, 0, 0, 0)') bad.push('the room is dark behind the panel')
        await s.locator('.set-chips button').first().click(); await p.waitForTimeout(200); if (await p.locator('.moods').count()) bad.push('the sound is off, the view stays'); await p.keyboard.press('Escape'); await s.waitFor({ state: 'detached' }); await p.locator('.home-custom:not(.home-mute)').click(); await p.locator('.home-sheet').waitFor(); if (await p.locator('.home-sheet .set-bg').count()) bad.push('the background sounds are offered twice, in the bar and under Tùy chỉnh')
      })
      return bad
    },
  },
  // Navy Line: thin letters, square corners, one line of teal that comes with the mouse. The look is only these few things, so each is held here.
  'FE-A40 Navy Line: no letter heavier than 500, titles in thin capitals, square corners, no stripe on one edge, one white sheet: the bars at the top and at the foot are the page itself, no line between; the mouse brings a teal frame up and to the right and the card stands still; every word readable, every button as large as a thumb': {
    bug: { css: '.room-bar{box-shadow:0 1px 0 #e6e9ee!important}' },
    run: async bug => {
      const TEAL = 'rgb(95, 209, 193)', theme = 'navyline'
      const pages = ['/', '/?goc=nook', '/?goc=window', '/?goc=desk', '/?goc=cabinet', '/music', '/music/tracks', '/music/albums', '/music/artists', '/music/search?q=bai', '/music/playlists', '/music/albums/al1', '/explore/news', '/explore/trending', '/explore/arxiv', '/video', '/read/books', '/read/comics', '/notes', '/notes/forms', '/f/navyline', '/ai', '/ai/stats', '/system/tools', '/system/trace']
      const look = () => {   // the whole page as it stands
        const out = new Set, name = e => `.${String(e.className?.baseVal ?? e.className).split(' ').filter(Boolean).slice(0, 2).join('.') || e.tagName.toLowerCase()}`
        const rgb = v => { const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); c.fillStyle = v; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255] }
        const lum = c => { const [r, g, b] = c.map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b }
        // round because the thing itself is round: a record, the bubble with the house in it, the mark of "choose one", a status dot
        const ROUND = '.room-bubble, .room-bubble *, .np-vinyl, .ui-cover-grooves, .e-mark:not(.sq), .f-opt i, .p-opt i:not(.sq), .p-grid i:not(.sq), [class*="dot"], .as-dots i'
        for (const e of document.querySelectorAll('body *')) {
          if (!e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) || e.closest('svg')?.contains(e) && e.tagName !== 'text') continue
          const s = getComputedStyle(e), q = e.getBoundingClientRect(); if (q.width < 2 || q.height < 2) continue
          if (!e.matches(ROUND)) for (const [at, x] of [['', s], ['::before', getComputedStyle(e, '::before')], ['::after', getComputedStyle(e, '::after')]]) if ((!at || x.content !== 'none') && ['TopLeft', 'TopRight', 'BottomLeft', 'BottomRight'].some(k => parseFloat(x[`border${k}Radius`]) > 0)) out.add(`${name(e)}${at} has a round corner (${x.borderRadius})`)
          const w = ['Left', 'Right', 'Top', 'Bottom'].map(k => s[`border${k}Style`] === 'none' ? 0 : parseFloat(s[`border${k}Width`]))
          if (w[0] >= 2 && w[1] < 2 || /inset/.test(s.boxShadow) && s.boxShadow.split(/,(?![^(]*\))/).some(x => /inset/.test(x) && Math.abs(parseFloat(x.match(/-?[\d.]+px/)?.[0])) >= 2)) out.add(`${name(e)} has a stripe on one edge`)
          const own = e.matches('input, textarea, select') || [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()); if (!own) continue
          if (+s.fontWeight > 500) out.add(`${name(e)} "${(e.value ?? e.textContent).trim().slice(0, 18)}" is ${s.fontWeight} heavy`)
          if (parseFloat(s.fontSize) < 12) out.add(`${name(e)} is written at ${s.fontSize}`)
          // on a plain ground only: words on a cover or a photo are read by FE-A01 and FE-A16
          let ground = null; for (let a = e; a; a = a.parentElement) { const x = getComputedStyle(a), c = rgb(x.backgroundColor); if (x.backgroundImage !== 'none' || a.matches('.npo, .ui-cover--fb, .ui-tone')) break; if (c[3] > .99) { ground = c; break } if (c[3] > .02) break }
          if (!ground || e.closest(':disabled, [aria-disabled="true"], .ui-cover')) continue
          const f = rgb(e.tagName === 'text' ? s.fill : s.color), [x, y] = [lum(f.slice(0, 3).map((v, i) => v * f[3] + ground[i] * (1 - f[3]))), lum(ground.slice(0, 3))], k = (Math.max(x, y) + .05) / (Math.min(x, y) + .05)
          if (k < 4.5) out.add(`${name(e)} "${(e.value ?? e.textContent).trim().slice(0, 18)}" is ${k.toFixed(2)}:1`)
        }
        for (const e of document.querySelectorAll('.home-top h1, .ui-ph-title, .room-name, .place-name, .hub:not(.x) .home-tile:not(.hub-paper) .hub-name')) if (e.checkVisibility()) {
          const s = getComputedStyle(e); if (s.fontWeight !== '400' || s.textTransform !== 'uppercase' || !/^"?Be Vietnam Pro/.test(s.fontFamily)) out.add(`the title ${name(e)} is ${s.fontFamily.split(',')[0]} ${s.fontWeight} ${s.textTransform}`)
        }
        for (const w of [400, 500]) if (!document.fonts.check(`${w} 16px "Be Vietnam Pro"`, 'Ệa') || ![...document.fonts].some(f => /Be Vietnam/.test(f.family) && f.status === 'loaded')) out.add(`its letters at ${w} did not load`)
        if (innerWidth < 900) for (const e of document.querySelectorAll('.room-tab, .app-tab, .ui-chip, .ui-btn, .ui-icon-btn, .home-tile, .room-spot, .recent a, .mini-open, .ui-seg-btn, .home-top button')) { const q = e.getBoundingClientRect(); if (e.checkVisibility() && q.width && (q.height < 43.5 || q.width < 43.5)) out.add(`${name(e)} is ${Math.round(q.width)}x${Math.round(q.height)} for a thumb`) }
        // one sheet: a bar is the page's own white, and nothing is drawn between them
        for (const e of document.querySelectorAll('.room-bar, .home-top, .app-tabs, .pbar')) if (e.checkVisibility()) {
          const s = getComputedStyle(e), a = getComputedStyle(e, '::after'), ground = getComputedStyle(document.querySelector('.app-shell'), '::before').backgroundColor
          if (s.backgroundColor !== 'rgb(255, 255, 255)' || ground !== s.backgroundColor) out.add(`${name(e)} is ${s.backgroundColor} on a page of ${ground}`)
          if (s.boxShadow !== 'none' || [s.borderTopWidth, s.borderBottomWidth].some(w => parseFloat(w)) || a.content !== 'none' && a.display !== 'none') out.add(`a line cuts ${name(e)} off the page`)
        }
        return [...out]
      }
      const still = pages.flatMap(route => [PHONE, DESKTOP].map(device => [route, device])).map(([route, device]) => withPage(route, { theme, device, bug, player: true, wait: 'h1, h2, .room-spot, .v-page .f-list' }, async p => (await p.evaluate(async f => { await document.fonts.ready; return (0, eval)(`(${f})`)() }, look.toString())).map(x => `${route} ${devName(device)}: ${x}`)))
      const playing = [PHONE, DESKTOP].map(device => withPage('/music/tracks', { theme, device, bug: STILL(bug), player: true, wait: OPENER[devName(device)] }, async p => { await openNpo(p, device); return (await p.evaluate(`(${look})()`)).map(x => `playing, ${devName(device)}: ${x}`) }))
      // the mouse: the same box before and after, and a line of teal that goes right and up
      const over = async (p, what, box, mark = box) => {
        const see = () => p.evaluate(([a, b]) => { const q = document.querySelector(a).getBoundingClientRect(); return { at: [q.x, q.y, q.width, q.height].map(v => Math.round(v * 10) / 10).join(' '), line: getComputedStyle(document.querySelector(b)).boxShadow } }, [box, mark])
        const teal = l => l.split(/,(?![^(]*\))/).some(x => { const v = (x.replace(/\w+\([^)]*\)/, '').match(/-?[\d.]+px/g) ?? []).map(parseFloat); return x.includes(TEAL) && !/inset/.test(x) && v[0] > 0 && v[1] < 0 && !v[2] })
        const was = await see(); await p.locator(box).first().hover(); await p.waitForTimeout(500); let now = await see()
        for (let i = 0; i < 14 && !teal(now.line); i++) { await p.waitForTimeout(250); now = await see() }   // 27/12/2026: read after half a second beside 23 other pages, the frame was still on its way
        return [...was.at !== now.at ? [`${what} moves under the mouse: ${was.at} became ${now.at}`] : [], ...teal(was.line) ? [`${what} has its teal frame before the mouse comes`] : [], ...teal(now.line) ? [] : [`${what}: no teal frame up and to the right under the mouse (${now.line})`]]
      }
      const mouse = [
        withPage('/?goc=nook', { theme, device: DESKTOP, bug, wait: '.corner-sheet .home-tile' }, async p => { await p.waitForTimeout(400); return over(p, 'a card', '.corner-sheet .home-tile') }),
        withPage('/music/albums', { theme, device: DESKTOP, bug, wait: '.mu-alb' }, p => over(p, 'an album', '.mu-alb .ui-cover')),
        withPage('/', { theme, device: DESKTOP, bug, wait: '.room-spot' }, async p => { await p.locator('[data-place="nook"]').hover({ position: { x: 20, y: 20 } }); await p.locator('.petal').first().waitFor(); await p.waitForTimeout(900); return over(p, 'a card around the mouse', '.petal .home-tile') }),
      ]
      return (await Promise.all([...still, ...playing, ...mouse])).flat()
    },
  },
  // 26/12/2026, "theme bị lỗi mất ở góc 12 giờ kìa": a bar painted white by its look lay over the top corner of the house
  'FE-A42 the house is whole: in every look, on every shape of screen, with and without the player, nothing that has paint of its own lies over its outline or over the name of a corner, and no edge of the page cuts its top or its foot': {
    bug: { css: ':root .home-top{z-index:1}:root[data-theme="navyline"] .home-top{background:#fff}' },
    run: async bug => {
      const all = [...LOOKS, ...GALLERY], size = (width, height) => ({ viewport: { width, height } })
      const sizes = [size(1985, 1080), size(1440, 900), size(1366, 768), size(1080, 1830), size(820, 1180), PHONE].flatMap(device => [true, false].map(player => ({ device, player })))
      const jobs = sizes.flatMap(x => [0, 1].map(n => ({ ...x, looks: all.filter((_, i) => i % 2 === n) })))
      return [...new Set((await inTurn(jobs, ({ device, player, looks }) => withPage('/', { device, player, theme: looks[0], bug: STILL({ ...bug, css: '*,*::before,*::after{pointer-events:auto!important}' + (bug.css ?? '') }), wait: '.room-spot' }, async p => {
        const bad = [], at = `${device.viewport.width}x${device.viewport.height}${player ? ' playing' : ''}`
        // the outline, read once from the picture itself: every house is seen by the same camera
        const line = await p.evaluate(async () => {
          const i = document.querySelector('.room-pic img'); await i.decode(); const n = i.naturalWidth, c = Object.assign(document.createElement('canvas'), { width: n, height: n }), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0, n, n)
          const d = g.getImageData(0, 0, n, n).data, on = (x, y) => d[(y * n + x) * 4 + 3] > 128, out = []
          for (let x = 24; x < n - 24; x += Math.abs(x - n / 2) < 16 ? 2 : 16) { let a = 0, b = n - 1; while (a < n && !on(x, a)) a++; while (b > a && !on(x, b)) b--; if (b - a > 8) out.push([(x + .5) / n, (a + 1) / n, 'roof'], [(x + .5) / n, b / n, 'foot']) }   // the very edge: the bar of Navy Line took 3 px of the corner
          return out
        })
        if (line.length < 150) return [`${at}: the outline of the house was not read`]
        for (const look of looks) {
          await p.evaluate(t => { document.cookie = `home_look=${t}; path=/`; dispatchEvent(new Event('focus')) }, look)
          await p.waitForFunction(t => (document.documentElement.dataset.theme ?? 'tron') === t, look, { timeout: 9000 }).catch(() => bad.push(`${at} ${look}: not put on`))
          bad.push(...(await p.evaluate(async line => {
            await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
            const pic = document.querySelector('.room-pic'), q = pic.querySelector('img').getBoundingClientRect(), over = {}
            const paint = e => [undefined, '::before', '::after'].some(at => { const s = getComputedStyle(e, at); if (at && (s.content === 'none' || s.display === 'none')) return false; const a = s.backgroundColor.match(/[\d.]+/g) ?? []; return +s.opacity > .05 && (a.length > 3 ? +a[3] > .04 : a.length === 3) || s.backgroundImage !== 'none' })
            for (const e of pic.querySelectorAll('.room-sign')) {   // nor over the name of a corner
              const r = e.getBoundingClientRect()
              for (const [x, y] of [[.5, .5], [.08, .2], [.92, .2], [.08, .8], [.92, .8]]) { const l = document.elementsFromPoint(r.left + x * r.width, r.top + y * r.height), n = l.findIndex(a => e.contains(a)), what = l.slice(0, Math.max(n, 0)).filter(a => !pic.contains(a) && paint(a))[0]; if (what) over[`.${String(what.className).split(' ')[0]} lies over the sign of ${e.closest('.room-spot').dataset.place}`] = 1 }
            }
            for (const [x, y, part] of line) {
              const X = q.left + x * q.width, Y = q.top + y * q.height
              if (X < 1 || X > innerWidth - 1) continue   // a phone shows the middle of the house, that is meant
              const l = Y < 0 || Y > innerHeight ? [] : document.elementsFromPoint(X, Y), n = l.findIndex(e => pic.contains(e) && !e.closest('.room-spot'))
              const what = n < 0 ? 'the edge of the page' : l.slice(0, n).filter(e => !pic.contains(e) && !e.closest('.recent, .room-bubble') && paint(e)).map(e => `.${String(e.className?.baseVal ?? e.className).split(' ')[0] || e.tagName}`)[0]
              if (what) over[`${what} lies over the ${part}`] = (over[`${what} lies over the ${part}`] ?? 0) + 1
            }
            return Object.entries(over).map(([k, n]) => `${k} (${n} points)`)
          }, line)).map(x => `${at} ${look}: ${x}`))
        }
        return bad
      }), 6)).flat())]
    },
  },
  // 27/12/2026: "input ảnh vào để tự bóc ra màu tương ứng và thuật toán tự chọn bộ màu phối từ luật nữa khỏi call llm"
  'FE-A46 a photo gives its colours and the combinations that hold them: it leaves the device in no request, a colour is taken off, added from the photo itself, a combination opens, and garments of several photos are cut out and put together': {
    bug: { js: "{ const url = URL.createObjectURL; URL.createObjectURL = b => { fetch('/api/v1/health', { method: 'POST', body: b }).catch(() => {}); return url(b) } }", css: '.cl-found i{opacity:.5}.cl-size{display:none}' },
    run: async bug => (await Promise.all([DESKTOP, PHONE, { viewport: { width: 768, height: 1024 } }].map(device => withPage('/notes/colors?xem=anh', { device, bug, wait: '.cl-drop' }, async p => {
      const bad = [], no = (ok, what) => { if (!ok) bad.push(`${device.viewport.width} px: ${what}`) }, sent = [], rows = p.locator('.cl-found li button'), sets = p.locator('.cl-match li button'), first = () => sets.first().innerText()
      p.on('request', r => { if (r.method() !== 'GET') sent.push(`${r.method()} ${new URL(r.url()).pathname}`) })
      // a blue shirt over camel trousers and a small red tie, on a pale wall
      const cloth = png(300, 400, (x, y) => x > 140 && x < 162 && y > 90 && y < 170 ? [160, 48, 44] : x > 80 && x < 220 && y > 70 && y < 210 ? [38, 60, 104] : x > 95 && x < 205 && y >= 210 && y < 370 ? [185, 138, 85] : [238, 234, 228])
      await p.locator('.cl-drop input').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') }); await p.waitForTimeout(300); no(await p.locator('.cl-drop').count() === 1, 'a broken picture is taken')
      await p.locator('.cl-drop input').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: cloth }); await rows.first().waitFor(); await sets.first().waitFor(); await p.waitForTimeout(200)
      const seen = await p.locator('.cl-found li button > i').evaluateAll(l => l.map(e => [getComputedStyle(e).backgroundColor.match(/\d+/g).map(Number), +getComputedStyle(e).opacity])), near = c => seen.some(([q]) => q.every((v, i) => Math.abs(v - c[i]) < 14))
      no(near([38, 60, 104]) && near([185, 138, 85]), `the shirt and the trousers are not found: ${JSON.stringify(seen)}`); no(!near([238, 234, 228]), 'the wall is taken for a colour'); no(seen.every(([, o]) => o === 1), 'a colour is shown paler than it is')
      no(await sets.count() >= 6, `${await sets.count()} combinations`)
      const was = await first(); await rows.first().click(); await p.waitForTimeout(150); no(await first() !== was, 'without one of the colours the answer stays the same'); await rows.first().click(); await p.waitForTimeout(150); no(await first() === was, 'the same colours give another answer')
      const n = await rows.count(), img = p.locator('.cl-photo img'), q = await img.boundingBox(); await img.click({ position: { x: q.width * .07, y: q.height * .07 } }); await p.waitForTimeout(150); no(await rows.count() === n + 1, 'a press on the photo takes no colour')
      for (const x of await p.evaluate(() => { SETTLE(); const o = []; for (const e of document.querySelectorAll('.cl-photo button')) { const r = e.getBoundingClientRect(); if (r.height < 43.5 || r.width < 43.5) o.push(`"${e.textContent}" is ${Math.round(r.width)}x${Math.round(r.height)}`); if (e.scrollWidth > e.clientWidth + 1) o.push(`"${e.textContent}" is cut`) } if (document.documentElement.scrollWidth > innerWidth) o.push('the page can be pushed sideways'); return o.slice(0, 5) })) no(false, x)
      if (device === DESKTOP) no(await p.locator('.cl-one').count() === 1, 'the best combination is not shown beside the photo')
      await sets.nth(2).click(); await p.locator('.cl-one').waitFor(); no(/bo=\d+/.test(p.url()), 'the combination has no address of its own'); if (device !== DESKTOP) { await p.keyboard.press('Escape'); await p.locator('.cl-one').waitFor({ state: 'detached' }) }
      await p.locator('.cl-bar .ui-seg-btn').first().click(); await p.locator('.cl-find').waitFor(); await p.locator('.cl-bar .ui-seg-btn').nth(2).click(); no(await rows.count() === n + 1, 'the photo is forgotten when one looks at the book')
      no(!sent.length, `something was sent: ${sent[0]}`)
      return bad
    })))).flat(),
  },
  // 27/12/2026: "cho tui edit ngay trên đây luôn được ko"
  'FE-A47 the rules of the diagrams are written where they stand: only the owner, what is typed is seen at once and kept, somebody else\'s newer words are not lost, and the first words can come back': {
    bug: { js: "{ const f = window.fetch; window.fetch = (u, o) => f(u, o?.method === 'PUT' ? { ...o, body: o.body.replace(/\"at\":\"[^\"]*\"/, '\"at\":\"2\"') } : o) }", css: '.dg-edit textarea{height:20px!important;min-height:0!important}' },
    run: async bug => (await Promise.all([DESKTOP, PHONE].map(device => withPage('/system/diagrams', { device, bug, wait: '.dg-box' }, async p => {
      const bad = [], no = (ok, what) => { if (!ok) bad.push(`${device.viewport.width} px: ${what}`) }; let kept = { text: '', at: '' }, puts = 0
      await p.route(/\/api\/v1\/(forms\/texts\/|owner\/check)/, r => { const q = r.request(), say = (status, x) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify(x) })
        if (q.url().includes('/owner/check')) return r.fulfill({ status: 401 }); if (q.method() === 'GET') return say(200, kept); if (q.headers()['x-owner-password'] !== 'x') return say(401, { error: 'owner' })
        const b = q.postDataJSON(); puts++; if (b.at !== kept.at) return say(409, { error: 'rev' }); kept = { text: b.text, at: String(puts) }; say(200, kept) })
      await p.reload(); await p.locator('.dg-box').first().waitFor(); const tab = n => p.locator('.dg-tabs button').nth(n).click(), page = p.locator('.dg-rules'), act = p.locator('.dg-act button'), field = p.locator('.dg-edit textarea')
      await tab(4); await page.waitFor(); const own = await page.innerText(); await act.first().click(); await p.locator('.mu-pw').waitFor(); no(!await field.count(), 'a stranger is given the field'); await p.keyboard.press('Escape'); await p.locator('.mu-pw').waitFor({ state: 'detached' })
      await p.evaluate(() => sessionStorage.setItem('cozyroom_owner_password', 'x')); await act.first().click(); await field.waitFor(); await field.fill('## Thử\n\n- một luật mới'); no((await page.innerText()).includes('một luật mới'), 'what is typed is not seen')
      for (const x of await p.evaluate(() => { SETTLE(); const o = [], f = document.querySelector('.dg-edit textarea').getBoundingClientRect(); if (f.height < 200 || f.width < 300) o.push(`the field is ${Math.round(f.width)}x${Math.round(f.height)}`); for (const e of document.querySelectorAll('.dg-act button')) if (e.getBoundingClientRect().height < 43.5) o.push(`"${e.textContent}" is too low`); if (document.documentElement.scrollWidth > innerWidth) o.push('the page can be pushed sideways'); return o })) no(false, x)
      await tab(0); await tab(4); no(await field.inputValue() === '## Thử\n\n- một luật mới', 'the words are gone after a look at a picture')
      await p.locator('.dg-act [type=submit]').click(); await field.waitFor({ state: 'detached', timeout: 4000 }).catch(() => no(false, 'saving does not end')); no(kept.text.includes('một luật mới'), 'the words are not kept'); if (bad.length) return bad
      // somebody else wrote in the meantime: refused, and mine are still in the field
      await act.first().click(); await field.fill('## Của tôi'); kept = { text: '## Của người khác', at: '99' }; await p.locator('.dg-act [type=submit]').click(); await p.waitForTimeout(500); no(kept.text === '## Của người khác', 'newer words are written over'); no(await field.count() === 1 && await field.inputValue() === '## Của tôi', 'my words are lost')
      await p.locator('.dg-act [type=button]').click(); await p.locator('[role=alertdialog] button, [role=dialog] button').last().click(); await field.waitFor({ state: 'detached' }); no((await page.innerText()).includes('Của người khác'), 'the newer words are not shown')
      await act.nth(1).click(); await p.locator('[role=alertdialog] button, [role=dialog] button').last().click(); await p.waitForTimeout(500); no(await page.innerText() === own, 'the first words do not come back')
      return bad
    })))).flat(),
  },
  'FE-A45 the colour dictionary: all of it is there, it is found by number, family and code, a press copies the code that is chosen, and no word of it is cut': {
    bug: { css: '.cl-one .ui-seg{width:120px}.cl-one .ui-seg-btn{flex:1 1 0!important;min-width:0!important}.cl-one .ui-seg-btn span{overflow:hidden!important}.cl-grid li:nth-child(n+300){display:none}' },
    run: async bug => (await Promise.all([DESKTOP, PHONE].map(device => withPage('/notes/colors?bo=264', { device, bug, wait: '.cl-one' }, async p => {
      const bad = [], no = (ok, what) => { if (!ok) bad.push(`${device.viewport.width} px: ${what}`) }, n = () => p.locator('.cl-grid:not(.cl-grid--few) li:visible').count()
      await p.evaluate(() => { window.took = ''; Object.defineProperty(navigator, 'clipboard', { value: { writeText: async s => { window.took = s } }, configurable: true }) })
      await p.locator('.cl-one .ui-seg-btn').nth(2).click(); await p.locator('.cl-rows button').first().click(); await p.waitForTimeout(80)
      no(await p.evaluate(() => window.took) === 'C0 M35 Y15 K0', `the code of the first colour was copied as "${await p.evaluate(() => window.took)}"`)
      for (const x of await p.evaluate(() => { const o = []; for (const e of document.querySelectorAll('.cl-one .ui-seg-btn span, .cl-bar .ui-seg-btn span, .cl-rows b, .cl-grid span')) if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth) o.push(`"${e.textContent}" is cut`); for (const e of document.querySelectorAll('.cl-one button:not(.cl-grid button)')) { const r = e.getBoundingClientRect(); if (r.height < 43.5) o.push(`"${e.textContent}" is ${r.height} px high`) } if (document.documentElement.scrollWidth > innerWidth) o.push('the page can be pushed sideways'); return o.slice(0, 5) })) no(false, x)
      if (device === PHONE) { await p.keyboard.press('Escape'); await p.locator('.cl-one').waitFor({ state: 'detached' }) }
      no(await n() === 348, `${await n()} combinations, 348 expected`)
      const field = p.locator('.cl-find input[type=search]'); await field.fill('264'); await p.waitForTimeout(150); no(await n() === 1, 'a combination is not found by its number')
      await field.fill(''); await p.locator('.cl-chips .ui-chip').nth(0).click(); await p.locator('.cl-chips .ui-chip', { has: p.locator('[data-f=blue]') }).click(); await p.locator('.cl-chips .ui-chip', { has: p.locator('[data-f=brown]') }).click(); await p.waitForTimeout(150); const two = await n(); no(two > 0 && two < 60, `${two} pairs of blue and brown`)
      await p.locator('.cl-bar .ui-seg-btn').nth(1).click(); await p.locator('.cl-chips [aria-pressed=true]').first().click(); for (const e of await p.locator('.cl-chips [aria-pressed=true]').all()) await e.click(); await p.waitForTimeout(150); no(await n() === 159, `${await n()} colours, 159 expected`)
      await field.fill('#e31f26'); await p.waitForTimeout(150); no(await p.locator('.cl-grid li span').first().innerText() === 'Spectrum Red', 'the nearest colour does not come first')
      return bad
    })))).flat(),
  },
  // 27/12/2026: "diagram vẫn khó nhìn": twenty lines, all as strong, each with its words, in a little more than half of the screen
  'FE-A48 Agents: a stranger finds the music assistant and one quiet button, and no name of a session is even asked for; behind the password of AGs the sessions that wait stand first, an answer and a message reach the agent, and its command line stands free of the bubble': {
    bug: { css: '.ag-tabs .ui-seg-btn{width:64px}.ag-keys{position:fixed;bottom:8px;left:0;right:0}' },
    run: async bug => (await Promise.all([DESKTOP, PHONE, { viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true }].map(device => withPage('/ai', { device, bug, wait: '.as-input' }, async p => {
      const W = device.viewport.width, bad = [], no = (ok, what) => { if (!ok) bad.push(`${W} px: ${what}`) }, got = await agsDoor(p), press = n => p.getByRole('button', { name: n, exact: true }).last().click(), up = got.set
      const free = where => p.evaluate(where => { SETTLE(); const o = [], b = document.querySelector('.room-bubble')?.getBoundingClientRect(), touch = matchMedia('(pointer: coarse)').matches
        for (const e of document.querySelectorAll('.ag-list button, .ag-tabs button, .ag-acts button, .ag-keys button, .ag-screen, .as-send')) { const r = e.getBoundingClientRect(), n = e.textContent.slice(0, 24) || e.className; if (!r.width) continue
          if (touch && !e.matches('.ag-screen') && r.height < 43.5) o.push(`${where}: "${n}" is ${Math.round(r.height)} px high`)
          if (r.left < -1 || r.right > innerWidth + 1) o.push(`${where}: "${n}" runs off the screen`)
          if (b && !e.closest('.ag-list') && r.top < innerHeight && r.left < b.right - 4 && b.left + 4 < r.right && r.top < b.bottom - 4 && b.top + 4 < r.bottom) o.push(`${where}: the bubble lies over "${n}"`)
          for (const x of e.querySelectorAll('span')) if (x.scrollWidth > x.clientWidth + 1 && !x.matches('.as-hist-meta, .as-hist-title')) o.push(`${where}: "${n}" is cut`) }
        if (document.documentElement.scrollWidth > innerWidth) o.push(`${where}: the page can be pushed sideways`); return [...new Set(o)] }, where).then(l => l.forEach(x => no(false, x)))
      // AGs is off: nothing offers what cannot be; then a stranger
      up({ up: false }); await p.reload(); await p.locator('.as-input').waitFor(); await p.waitForTimeout(400); no(!await p.locator('.ag-door').count(), 'AGs is off and its button is still there')
      up({ up: true }); await p.reload(); await p.locator('.ag-door').waitFor(); if (bug?.css) await p.addStyleTag({ content: bug.css }); no(!got.asked.some(x => /machines|sessions|names/.test(x)), 'a stranger makes the page ask for sessions'); no(!/Sửa máy giặt/.test(await p.locator('body').innerText()), 'a stranger reads the name of a session')
      await p.locator('.ag-door').click(); await p.locator('.mu-pw input').fill('nope'); await p.keyboard.press('Enter'); await p.locator('.mu-pw-err').waitFor(); no(!await p.locator('.ag-list').count(), 'a wrong password opens the list')
      await p.locator('.mu-pw input').fill('x'); await p.keyboard.press('Enter'); const rows = p.locator('.ag-list .as-hist-item'); await rows.nth(3).waitFor(); await p.waitForTimeout(300); await free('the list')
      const names = await p.locator('.ag-list .as-hist-title').allInnerTexts(); no(names[1] === 'Sửa máy giặt', `the session that waits is not first: ${names.join(' | ')}`); no(names.includes('Khối: Kho dữ liệu') && !names.some(x => /đã đóng từ lâu/.test(x)), 'a command line is missing, or a closed session is still in the list')
      await rows.nth(1).click(); await p.locator('.ag-ask').waitFor(); await p.waitForTimeout(500); no(/rm -r giat/.test(await p.locator('.ag-ask').innerText()), 'it is not said what the agent wants to do'); await free('the question')
      await press('Cho phép'); await p.locator('.ag-ask').waitFor({ state: 'detached', timeout: 4000 }).catch(() => no(false, 'the question stays after its answer')); const a = got.sent.find(x => x.do === 'runner.answer'); no(a?.id === 'q1' && a.decision === 'allow' && a.session === 's1', `the answer did not reach the agent: ${JSON.stringify(a)}`)
      await p.locator('.as-input').fill('cảm ơn nhé'); await p.keyboard.press('Enter'); await p.locator('.as-bubble', { hasText: 'cảm ơn nhé' }).waitFor({ timeout: 3000 }).catch(() => no(false, 'a message that was sent is not seen')); await p.waitForTimeout(200); no(got.sent.some(x => x.do === 'runner.send' && x.text === 'cảm ơn nhé'), 'the message did not reach the agent')
      await press('Dòng lệnh'); await p.locator('.ag-screen[data-state=on]').waitFor({ timeout: 8000 }).catch(() => no(false, 'the command line does not come')); await p.waitForTimeout(400); no(got.sent.some(x => x.do === 'runner.to_term'), 'the talk is not handed to its command line'); await free('the command line')
      no(await p.locator('.ag-screen').evaluate(e => e.getBoundingClientRect().height > innerHeight * .45), 'the command line is a small box'); no(/nha-bep\$/.test(await p.locator('.xterm-rows').innerText().catch(() => '')), 'what the machine writes is not shown')
      if (await p.locator('.ag-keys').isVisible()) { await p.locator('.ag-keys button').nth(2).click(); await p.waitForTimeout(150); no(got.typed.includes('\x03'), 'the key Ctrl C types nothing') } else { await p.keyboard.type('ls'); await p.waitForTimeout(150); no(got.typed.join('').includes('ls'), 'typing does not reach the machine') }
      return bad
    })))).flat(),
  },
  // 27/12/2026: "Làm ba phần đó trước" = the way pages change, the answer to a press, the charts
  'FE-A50 pages, covers, tabs and panels move from where they were to where they go, once, and leave nothing behind; with less motion asked for nothing flies': {
    bug: { js: "{ const a = Element.prototype.animate; Element.prototype.animate = function (...x) { const r = a.apply(this, x); if (/fx-/.test(this.className)) r.pause(); return r } }" },
    run: async bug => (await Promise.all([DESKTOP, PHONE, { ...DESKTOP, reducedMotion: 'reduce' }].map(device => withPage('/music/albums', { device, bug, wait: '[data-album-tile]' }, async p => {
      const calm = !!device.reducedMotion, bad = [], no = (ok, what) => { if (!ok) bad.push(`${device.viewport.width} px${calm ? ', less motion' : ''}: ${what}`) }
      await p.evaluate(() => { window.met = []; new MutationObserver(l => { for (const m of l) for (const n of m.addedNodes) if (/fx-/.test(n.className)) window.met.push(n.className) }).observe(document.body, { childList: true, subtree: true }) })
      const met = async (what, cls) => { await p.waitForTimeout(750); const { got, left } = await p.evaluate(() => { const got = window.met.join(' '); window.met = []; return { got, left: [...document.querySelectorAll('[class*=fx-], [data-gliding]')].map(e => e.className) } }); no(got.includes(cls) === !calm, `${what}: ${calm ? 'it moves all the same' : 'nothing moves'}`); no(!left.length, `${what}: "${left[0]}" stays on the page`) }
      const seen = sel => p.locator(sel).first().evaluate(e => getComputedStyle(e).visibility === 'visible' && e.getBoundingClientRect().width > 40)
      const tile = p.locator('[data-album-tile]').nth(2), href = await tile.getAttribute('href'); await tile.click(); await p.locator('.mu-hero-title').waitFor()
      await met('into an album', 'fx-fly'); no(await seen('.mu-hero-cover'), 'the cover of the album is not there after its flight')
      await p.goBack(); await p.locator('[data-album-tile]').first().waitFor(); await met('back to the list', 'fx-fly'); no(await seen(`a[href="${href}"] .ui-cover`), 'the card has lost its cover')
      const row = device === PHONE ? '.app-tabs' : '.room-tabs', on = device === PHONE ? '[aria-current=page] .app-tab-ic' : '[aria-current=page]'; await p.locator(device === PHONE ? '[data-tab=tracks]' : '.room-tab[href="/music/tracks"]').click(); await p.locator('[data-track-row]').first().waitFor()
      await met('to another tab', 'fx-mark'); no(await p.locator(`${row} ${on}`).evaluate(e => { const c = getComputedStyle(e); return !/, 0\)$/.test(c.backgroundColor) || c.backgroundImage !== 'none' }), 'the chosen tab is not painted after the slide')
      await p.locator('[data-row-more]').first().click(); await p.locator('[data-sheet]').waitFor(); await p.keyboard.press('Escape'); await p.waitForTimeout(30); no(!await p.locator('[data-sheet]').count(), 'a closed menu is still open while it leaves'); await met('a menu that closes', 'fx-gone')
      no(!await p.evaluate(() => document.querySelector('.app-main').scrollLeft || document.documentElement.scrollWidth > innerWidth), 'the page is pushed sideways')
      return bad
    })))).flat(),
  },
  'FE-A51 a press is felt: what is pressed dips and springs back; the heart bursts only when the song is really liked; a song of the queue is dragged or moved by keys and the one playing plays on; a sideways swipe over the mini player changes the song': {
    bug: { css: '.npq-grip{pointer-events:none!important}' },
    run: async bug => (await Promise.all([DESKTOP, PHONE].map(device => withPage('/music/tracks', { device, bug, player: true, feel: true }, async p => {
      const bad = [], no = (ok, what) => { if (!ok) bad.push(`${device.viewport.width} px: ${what}`) }, touch = device === PHONE, cdp = await p.context().newCDPSession(p)
      const size = sel => p.locator(sel).first().evaluate(e => +(getComputedStyle(e).scale.replace('none', '1')))
      const pp = touch ? '.mini-pp' : '.pbar-pp', at = await p.locator(pp).boundingBox(), x = at.x + at.width / 2, y = at.y + at.height / 2, finger = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] })
      if (touch) await finger('touchStart', x, y); else { await p.mouse.move(x, y); await p.mouse.down() } let deep = 1; for (let i = 0; i < 40 && (deep = await size(pp)) >= .97; i++) await p.waitForTimeout(80); await p.waitForTimeout(120); deep = await size(pp); no(deep < .97 && deep > .8, `play does not dip under the finger (${deep})`)   // held as long as a busy machine needs
      if (touch) await finger('touchEnd'); else await p.mouse.up(); let rest; for (let i = 0; i < 40 && (rest = await size(pp)) !== 1; i++) await p.waitForTimeout(100); no(rest === 1, `play stays small after the press (${rest})`); if (touch) await p.locator(pp).tap()   // the song of the test is 10 s long: it must not end in the middle
      // the heart: first with the family's own list, which asks for a password; then one of this device
      await p.evaluate(() => { window.drops = 0; new MutationObserver(l => { for (const m of l) for (const n of m.addedNodes) if (n.className === 'fx-burst') window.drops++ }).observe(document.body, { childList: true }) })
      if (touch) { await p.locator('.mini-open').tap(); await p.locator('.npo').waitFor(); await p.waitForTimeout(700) } const heart = p.locator(touch ? '.npo-fav' : '.fav-star')
      await heart.click(); await p.waitForTimeout(200); no(await p.evaluate(() => window.drops) === 1, 'a song is liked and the heart does not burst'); await p.waitForTimeout(700); no(!await p.locator('.fx-burst').count(), 'the drops stay on the page')
      await heart.click(); await p.waitForTimeout(200); no(await p.evaluate(() => window.drops) === 1, 'the heart bursts for a song that is taken off')
      if (!touch) { await p.route(/\/api\/v1\/playlists$/, r => r.fulfill({ contentType: 'application/json', body: JSON.stringify([{ id: 'fv', name: 'Favorites', track_ids: [] }]) })); await p.evaluate(() => { for (const k of Object.keys(localStorage)) if (/playlist/i.test(k)) localStorage.removeItem(k) }); await p.reload(); await heart.waitFor(); await p.waitForTimeout(600); await p.evaluate(() => { window.drops = 0; new MutationObserver(l => { for (const m of l) for (const n of m.addedNodes) if (n.className === 'fx-burst') window.drops++ }).observe(document.body, { childList: true }) })
        await heart.click(); await p.locator('.mu-pw input, [data-dialog] input').first().waitFor(); no(!await p.evaluate(() => window.drops), 'the heart bursts while the password is still asked for'); await p.keyboard.press('Escape'); await p.waitForTimeout(300); await p.locator('.pbar-open').click(); await p.locator('.npo').waitFor(); await p.waitForTimeout(700) }
      // the queue
      if (touch) { await p.locator('.npo-seg .ui-seg-btn').nth(2).tap(); await p.waitForTimeout(400) }
      const rows = () => p.locator('.npq-item .ui-row-title').allInnerTexts(), was = await rows(), now = await p.locator('.npo-t').innerText(), g = await p.locator('.npq-grip').first().boundingBox(), gx = g.x + 22, gy = g.y + 22; no(g.width >= 43.5 && g.height >= 43.5, 'the handle is smaller than 44 px')
      if (touch) { await finger('touchStart', gx, gy); for (let i = 1; i < 9; i++) await finger('touchMove', gx, gy + i * 16); await finger('touchEnd') } else { await p.mouse.move(gx, gy); await p.mouse.down(); await p.mouse.move(gx, gy + 128, { steps: 8 }); await p.mouse.up() } const first = not => p.waitForFunction(x => { const e = document.querySelector('.npq-item:nth-child(2) .ui-row-title'); return !document.querySelector('[data-held]') && e && e.textContent !== x }, not, { timeout: 5000 }).catch(() => {}); await first(was[1])
      const after = await rows(); no(after[2] === was[0] && after[0] === was[1] && after.length === was.length, `dragged two places down, the queue is ${after.join(' | ')}`); no(await p.locator('.npo-t').innerText() === now, 'dragging a song changes the one that plays')
      no(await p.evaluate(() => [...document.querySelectorAll('.npq-item')].every(e => !e.style.transform && !e.hasAttribute('data-held'))), 'a row stays lifted'); await p.locator('.npq-grip').first().focus(); await p.keyboard.press('ArrowDown'); await first(after[1]); no((await rows())[1] === after[0], 'the arrow keys do not move a song')
      // the song ends while a finger holds another: nothing is moved, nothing stays lifted, and the next drag works
      if (!touch) { const r0 = await rows(), G = async (k, dy, up) => { const b = await p.locator('.npq-grip').nth(k).boundingBox(); await p.mouse.move(b.x + 22, b.y + 22); await p.mouse.down(); await p.mouse.move(b.x + 22, b.y + 22 + dy, { steps: 5 }); if (up) await p.mouse.up() }
        await G(0, 60); await p.locator('.npo [aria-label="Tiếp"]').first().evaluate(e => e.click()); await p.waitForFunction(n => document.querySelectorAll('.npq-item').length === n, r0.length - 1, { timeout: 5000 }).catch(() => no(false, 'the next song does not come')); await p.waitForTimeout(100); await p.mouse.up()
        no(!await p.locator('[data-held]').count() && (await rows()).join() === r0.slice(1).join(), `the song ended under a drag: ${(await rows()).join(' | ')}`); await G(0, 64, true); await first(r0[2]); no((await rows())[1] === r0[1], 'after that no song can be dragged any more') }
      if (touch) { const next = (await rows())[0]; await p.locator('.npo-close').tap(); await p.locator('.npo').waitFor({ state: 'detached' }); await p.waitForTimeout(300); const m = await p.locator('.mini-open').boundingBox(), my = m.y + 24, mx = m.x + m.width - 20, swipe = async far => { await finger('touchStart', mx, my); for (let i = 1; i < 9; i++) await finger('touchMove', mx - far * i / 8, my); await finger('touchEnd'); await p.waitForTimeout(500) }
        await swipe(24); no(await p.locator('.mini-title').innerText() === now, 'a small slip of the finger changes the song'); await swipe(150); await p.waitForFunction(x => document.querySelector('.mini-title')?.textContent === x, next, { timeout: 4000 }).catch(() => {}); no(await p.locator('.mini-title').innerText() === next, `a swipe does not bring the next song but "${await p.locator('.mini-title').innerText()}"`); no(!await p.locator('.npo').count(), 'a swipe opens Now Playing') }
      return bad
    })))).flat(),
  },
  'FE-A53 a way through the diagram is told leg by leg: the light goes to one block after the other, a block and its words wake up when it arrives, it runs once and leaves the whole way lit; with less motion asked for all of it is there at once': {
    bug: { css: '.dg [data-hop], .dg-run, .dg-told li, .dg-steps *{animation-delay:0s!important}' },
    run: async bug => (await Promise.all([[DESKTOP, false], [PHONE, false], [DESKTOP, true]].map(([device, calm]) => withPage('/system/diagrams', { device, bug, wait: '.dg-box' }, async p => {
      const bad = [], no = (ok, what) => { if (!ok) bad.push(`${device.viewport.width} px${calm ? ', less motion' : ''}: ${what}`) }
      if (calm) await p.emulateMedia({ reducedMotion: 'reduce' })
      // the clock of the animations is ours, so a slow machine changes nothing: what is seen at a moment is asked at that moment
      const at = ms => p.evaluate(ms => { const l = document.getAnimations().filter(a => a.effect.target?.closest?.('.dg') && /^dg-/.test(a.animationName ?? '')); for (const a of l) { a.pause(); a.currentTime = ms } const o = e => +getComputedStyle(e).opacity
        return { runs: l.length, endless: l.filter(a => a.effect.getComputedTiming().iterations === Infinity).length, lights: [...document.querySelectorAll('.dg-run[data-is="head"]')].filter(e => o(e) > .5).length, stubs: [...document.querySelectorAll('.dg-run')].filter(e => o(e) > .02).length, awake: [...document.querySelectorAll('.dg-box:not([data-far])')].filter(e => o(e) > .9).length, words: [...document.querySelectorAll('.dg-word')].filter(e => o(e) > .9).length, told: [...document.querySelectorAll('.dg-told li')].filter(e => o(e) > .9).length, steps: [...document.querySelectorAll('.dg-steps .tr-step')].filter(e => o(e) > .9).length } }, ms)
      await p.locator('.dg-works[data-all] button').filter({ hasText: 'Phim' }).click(); await p.locator('.dg-map path[data-on]').first().waitFor({ state: 'attached' })
      if (calm) { const x = await at(0); no(!x.runs && x.awake === 7 && x.told === 7, `something still moves: ${JSON.stringify(x)}`); return bad }
      const a = await at(310), b = await at(2000), c = await at(20000)
      no(a.lights === 1 && b.lights === 1 && a.stubs === 2 && b.stubs === 2 && !c.stubs, `${a.lights}, then ${b.lights} lights are on their way, expected one; pieces of light that can be seen: ${a.stubs}, ${b.stubs}, ${c.stubs}, expected 2, 2, 0`); no(a.awake === 1 && a.told === 1, `the light has not arrived anywhere yet, and ${a.awake} blocks are awake, ${a.told} are told`); no(b.awake > a.awake && b.awake < 7 && b.told < 7, `half way ${b.awake} blocks are awake and ${b.told} told`)
      no(!c.lights && c.awake === 7 && c.told === 7 && !c.endless && (device === PHONE || c.words === 6), `at the end: ${JSON.stringify(c)}`)
      await p.locator('.dg-tabs button').nth(1).click(); await p.locator('.dg-steps').waitFor(); const n = await p.locator('.dg-steps .tr-step').count(), d = await at(1100), e = await at(20000); no(d.steps > 0 && d.steps < n / 2 && e.steps === n && !e.endless, `the sequence shows ${d.steps} of ${n} steps at first, ${e.steps} at the end`)
      return bad
    })))).flat(),
  },
  'FE-A52 a chart draws itself when it comes into sight, points out one thing at a time, says that today is not over, and its headline number is one number': {
    bug: { css: '.recharts-bar-rectangle{opacity:1!important}.viz-fig .u-sr{display:none!important}' },
    run: async bug => (await Promise.all([DESKTOP, PHONE].map(device => withPage('/', { device, bug, wait: '.app-main' }, async p => {
      const bad = [], no = (ok, what) => { if (!ok) bad.push(`${device.viewport.width} px: ${what}`) }, day = k => { const d = new Date(Date.now() - k * 864e5); return `${d.getFullYear()}-${pad(d.getMonth() + 1).slice(-2)}-${pad(d.getDate()).slice(-2)}` }
      const daily = Array.from({ length: 30 }, (_, i) => ({ date: day(29 - i), plays: i === 20 ? 1240 : 20 + i * 3 }))
      await p.route(/\/stats\/plays/, r => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ top: TRACKS.slice(0, 10).map((x, i) => ({ id: x.id, title: x.title, artist_name: x.artist_name, album_title: x.album_title, cover_url: '', plays: 90 - i * 7 })), daily }) }))
      await p.goto(BASE + '/music/stats'); if (bug?.css) await p.addStyleTag({ content: bug.css }); await p.locator('.viz-bar').first().waitFor(); await p.waitForTimeout(300)
      const chart = p.locator('.viz-card .recharts-surface'); if (device === PHONE) { no(!await chart.count(), 'the chart below was drawn before anybody could see it'); await p.locator('#ms-daily').scrollIntoViewIfNeeded(); await p.evaluate(() => document.querySelector('.app-main').scrollBy(0, 400)) } await chart.first().waitFor(); await p.waitForTimeout(1300)
      const bars = await p.evaluate(() => [...document.querySelectorAll('.recharts-bar-rectangle path')].map(e => ({ h: Math.round(e.getBoundingClientRect().height), fill: e.getAttribute('fill') }))); no(bars.length === 30 && bars.every(b => b.h > 0), `${bars.filter(b => b.h > 0).length} of 30 days are drawn`)
      no(/^url/.test(bars.at(-1)?.fill) && !/^url/.test(bars[3]?.fill), 'today looks like a day that is over'); no(/chưa hết ngày/.test(await p.locator('.viz-card', { has: p.locator('#ms-daily') }).innerText()), 'nothing says what the striped bar is')
      const said = (await p.locator('.recharts-label-list text').allTextContents()).filter(Boolean); no(said.length === 1 && said[0] === '1.240', `the numbers over the bars: ${said.join(', ')}`)
      const total = new Intl.NumberFormat('vi').format(daily.reduce((n, d) => n + d.plays, 0)); no(await p.locator('.ms-hero-n .u-sr').evaluate(e => getComputedStyle(e).display === 'none' ? '' : e.textContent) === total, 'the headline number is not read out as one number')
      const r = await chart.first().boundingBox(); if (device === PHONE) await p.touchscreen.tap(r.x + r.width * .5, r.y + r.height * .6); else await p.mouse.move(r.x + r.width * .5, r.y + r.height * .6); await p.waitForTimeout(500)
      const { dim, lit } = await p.evaluate(() => ({ dim: [...document.querySelectorAll('.recharts-bar-rectangle')].filter(e => +getComputedStyle(e).opacity < .6 && !e.querySelector('.recharts-active-bar')).length, lit: [...document.querySelectorAll('.recharts-active-bar')].filter(e => { let o = 1; for (let x = e; x; x = x.parentElement) o *= +getComputedStyle(x).opacity; return o > .9 }).length })); no(dim >= 29 && lit === 1, `one day is pointed at: ${lit} stand out, ${dim} step back`)
      return bad
    })))).flat(),
  },
  'FE-A49 a block of the diagrams is examined and entered: looking takes the owner password and only reads, never says well when it could not look; the shell takes the password of AGs; a person and the world outside have neither': {
    bug: { js: "{ const f = window.fetch; window.fetch = (u, o) => f(u, o).then(async r => /trace.health/.test(u) && r.ok ? new Response(JSON.stringify({ ...await r.json(), ok: true }), { headers: { 'content-type': 'application/json' } }) : r) }" },
    run: async bug => (await Promise.all([DESKTOP, PHONE].map(device => withPage('/system/diagrams', { device, bug, wait: '.dg-box' }, async p => {
      const bad = [], no = (ok, what) => { if (!ok) bad.push(`${device.viewport.width} px: ${what}`) }, got = await agsDoor(p), box = n => p.locator('.dg-box', { hasText: n }).first().click(), told = p.locator('.dg-now'), act = p.locator('.dg-do button'), looks = []
      const H = { web: { ok: true, now: Date.now(), want: 3, ready: 3, since: Date.now() - 9e6, restarts: 0, mem: 3e7, bad: 0, lines: [{ t: Date.now(), text: 'GET /api/ebooks, 200, 4 ms' }] }, store: { ok: false, why: 'down', what: 'postgres', now: Date.now(), want: 1, ready: 0, restarts: 4, bad: 2, lines: [] }, disk: { ok: false, why: 'unread', now: Date.now(), ready: 0, restarts: 0, bad: 0, lines: [] } }
      await p.route(/\/api\/v1\/(trace\/health|owner\/check)/, r => { const q = r.request(), u = q.url(); if (u.includes('/owner/check')) return r.fulfill({ status: q.headers()['x-owner-password'] === 'x' ? 204 : 401 }); looks.push(q.method()); const h = H[u.split('/').pop()]
        return q.headers()['x-owner-password'] !== 'x' ? r.fulfill({ status: 401 }) : h ? r.fulfill({ contentType: 'application/json', body: JSON.stringify(h) }) : r.fulfill({ status: 502 }) })
      await p.waitForTimeout(100); for (const n of ['Bạn', 'Trang bên ngoài']) { await p.locator('.dg-box').filter({ hasText: n === 'Bạn' ? /^Bạn$/ : /bên ngoài/ }).click(); no(!await act.count(), `"${n}" can be examined`) }
      await box('Trang cozyroom'); await act.first().click(); await p.locator('.mu-pw input').waitFor(); no(!looks.length, 'somebody without the password makes it look'); await p.locator('.mu-pw input').fill('x'); await p.keyboard.press('Enter'); await told.waitFor()
      no(/Đang khoẻ/.test(await told.innerText()) && /3\/3/.test(await p.locator('.dg-health').innerText()), 'a block that is well does not say so')
      await box('Kho dữ liệu'); await told.waitFor(); no(/Kho dữ liệu không chạy/.test(await told.innerText()), `a block that is down says "${await told.innerText()}"`)
      await box('Ổ đĩa nhà'); await told.waitFor(); no(!/khoẻ/i.test(await told.innerText()), 'a disk that could not be read is called well')
      await box('Theo dấu'); await p.locator('.dg-health [role=alert]').waitFor({ timeout: 4000 }).catch(() => no(false, 'nobody answered, and nothing says so')); no(!await told.count(), 'no answer came, and a sentence stands there'); no(looks.every(m => m === 'GET'), 'looking does more than read')
      await p.evaluate(() => SETTLE()); for (const e of await act.all()) { const r = await e.boundingBox(); no(r.height >= 43.5, `"${await e.innerText()}" is ${r.height} px high`) } no(!await p.evaluate(() => document.documentElement.scrollWidth > innerWidth), 'the page can be pushed sideways')
      await act.nth(1).click(); await p.locator('.mu-pw input').waitFor(); no(!got.sent.some(x => x.do === 'block' && x.ok), 'a shell opened without the password'); await p.locator('.mu-pw input').fill('x'); await p.keyboard.press('Enter')
      await p.waitForURL(/\/ai\?m=m1&s=s3&xem=lenh/, { timeout: 5000 }).catch(() => no(false, 'the shell of the block does not come')); no(got.sent.some(x => x.block === 'trace'), 'it is the shell of another block'); await p.locator('.ag-screen').waitFor({ timeout: 5000 }).catch(() => no(false, 'no command line is shown'))
      return bad
    })))).flat(),
  },
  'FE-A44 the diagrams, one at a time over the whole width: the way in is strong, the other lines say their words when a block is asked; a block stays lit from picture to picture and tells whom it calls; no name is cut, no box or word over another; the rules are a text in their own tab': {
    bug: { css: '.dg-parts button[aria-pressed="true"]{background:none!important}.dg-box{width:40px!important}.dg-about{max-height:none!important}' },
    run: async bug => (await Promise.all([DESKTOP, { viewport: { width: 1994, height: 1083 } }, PHONE, { viewport: { width: 375, height: 667 }, isMobile: true, hasTouch: true }, { viewport: { width: 768, height: 1024 } }].map(device => withPage('/system/diagrams', { device, bug, wait: '.dg-box' }, async p => {
      const W = device.viewport.width, bad = [], tab = async n => { await p.locator('.dg-tabs button').nth(n).click(); await p.waitForTimeout(250) }
      const over = () => p.evaluate(() => { const o = [], box = [...document.querySelectorAll('.dg-box')], hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1
        const flat = [...box, ...document.querySelectorAll('.dg-word')].map(e => [e.textContent, e.getBoundingClientRect()]); flat.forEach(([n, a], i) => flat.slice(i + 1).forEach(([m, b]) => { if (hit(a, b)) o.push(`${n} lies over ${m}`) }))
        for (const e of box) { const r = e.getBoundingClientRect(); if (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1) o.push(`${e.textContent}: its name is cut`); if (Math.min(r.width, r.height) < 44) o.push(`${e.textContent}: too small for a finger`) }
        const m = document.querySelector('.dg-map').getBoundingClientRect(), side = innerWidth >= 1500 ? 420 : 0; if (m.width < innerWidth - side - 100) o.push(`the picture is ${Math.round(m.width)} px wide on a screen of ${innerWidth}`)
        return o })
      bad.push(...await over()); const quiet = await p.locator('.dg-word').count(); if (quiet > 8) bad.push(`${quiet} lines speak before anything is asked`)
      for (let i = 0, n = await p.locator('.dg-box').count(); i < n; i++) { await p.locator('.dg-box').nth(i).click(); bad.push(...await over()); if (!await p.locator('.dg-map path[data-on]').count() || !await p.locator('.dg-calls button').count()) bad.push(`block ${i}: nothing lights up, or nothing is told`) }
      // what the house can do: a press lights its way and nothing else, tells the blocks, and the picture is in sight
      if (await p.locator('.dg-box[aria-pressed="true"]').count()) await p.locator('.dg-box[aria-pressed="true"]').click()
      const works = p.locator('.dg-works[data-all] button'); if (await works.count() < 28) bad.push(`${await works.count()} functions are listed`); else { await works.filter({ hasText: 'Phim' }).click(); await p.waitForTimeout(250); const lit = await p.locator('.dg-map path[data-on]').count(), near = await p.locator('.dg-box:not([data-far])').count(); if (lit !== 6 || near !== 7) bad.push(`films light ${lit} lines and ${near} blocks, expected 6 and 7`); if (!await p.evaluate(() => document.querySelector('.dg-map').getBoundingClientRect().bottom > 120)) bad.push('the way of a function lights up out of sight'); bad.push(...(await over()).map(x => `a function: ${x}`)); await p.locator('.dg-about .ui-btn--ghost').click(); if (await works.count() < 28) bad.push('there is no way back to the functions') }
      if (W >= 1500) {   // the words beside the picture scroll by themselves: the page and the picture stay, and they begin beside the title
        const at = () => p.evaluate(() => [document.querySelector('.dg-map').getBoundingClientRect().top, document.querySelector('.dg-about').scrollTop, document.querySelector('.dg-about').getBoundingClientRect().top - document.querySelector('.dg h1').getBoundingClientRect().top].map(Math.round)), a = await at()
        await works.first().hover(); await p.mouse.wheel(0, 300); await p.waitForTimeout(250); const b = await at(); if (b[0] !== a[0] || b[1] <= a[1]) bad.push(`a turn of the wheel over the words moved the picture ${a[0] - b[0]} px and the words ${b[1] - a[1]} px`); if (a[2] > 24) bad.push(`the words begin ${a[2]} px under the title`)
      }
      // which machine: written on the blocks. Two at a time: side by side, a step that is pointed at lights its one line; a phone keeps to one
      const chips = p.locator('.dg-bar .ui-chip'); await chips.last().click(); await p.waitForTimeout(150); if (await p.locator('.dg-box small').count() !== await p.locator('.dg-box').count()) bad.push('a block does not say its machine'); bad.push(...(await over()).map(x => `with machines: ${x}`))
      if (W >= 900) {
        await p.locator('.dg-with .ui-chip').first().click(); await p.waitForTimeout(400); if (await p.locator('.dg-box[aria-pressed="true"]').count()) await p.locator('.dg-box[aria-pressed="true"]').click()
        bad.push(...(await over()).filter(x => !x.startsWith('the picture is')).map(x => `beside: ${x}`)); const R = await p.locator('.dg-sheet').evaluateAll(l => l.map(e => { const r = e.getBoundingClientRect(); return [r.left, r.right, r.width] })); if (R.length !== 2 || R[0][1] > R[1][0] || Math.abs(R[0][2] - R[1][2]) > 1) bad.push('the two pictures do not stand side by side')
        if (new Set(await p.locator('.tr-heads small').allTextContents()).size < 2) bad.push('the sequence does not say the machines')
        await p.locator('.tr-step').nth(3).hover(); await p.waitForTimeout(150); const n = await p.locator('.dg-map path[data-on]').count(); if (n !== 1) bad.push(`a step that is pointed at lights ${n} lines, expected 1`)
        await p.mouse.move(5, 5); await p.waitForTimeout(100); await p.locator('.dg-with .ui-chip').first().click()
      } else if (await p.locator('.dg-with').isVisible()) bad.push('a narrow screen offers two pictures')
      await chips.last().click()
      if (await p.locator('.dg-box[aria-pressed="true"]').count()) await p.locator('.dg-box[aria-pressed="true"]').click()
      await p.locator('.dg-box').nth(3).click(); await p.waitForTimeout(200)
      const lit = (on, off) => p.evaluate(([on, off]) => { const bg = s => { const e = document.querySelector(s); return e && getComputedStyle(e).backgroundColor }; return !!bg(on) && bg(on) !== bg(off) }, [on, off]), wide = () => p.evaluate(() => document.documentElement.scrollWidth > innerWidth || [...document.querySelectorAll('.dg-tabs')].some(e => e.getBoundingClientRect().right > innerWidth))
      if (!await lit('.dg-box[aria-pressed="true"]', '.dg-box[aria-pressed="false"]')) bad.push('the pressed block is not lit'); if (await wide()) bad.push('the page can be pushed sideways')
      await tab(1); if (!await lit('.tr-heads [aria-pressed="true"]', '.tr-heads [aria-pressed="false"]') || !await p.locator('.dg-calls').count()) bad.push('the sequence forgets the pressed block'); if (await wide()) bad.push('the sequence can be pushed sideways')
      await tab(2); if (!await lit('.dg-parts [aria-pressed="true"]', '.dg-parts [aria-pressed="false"]')) bad.push('the machines forget the pressed block'); if (await wide()) bad.push('the machines can be pushed sideways')
      await tab(3); bad.push(...await p.evaluate(async () => { const o = [], v = document.querySelector('.dg-film'); for (const u of [v.querySelector('source').src, v.querySelector('track').src, v.poster]) { const r = await fetch(u, { method: 'HEAD' }); if (!r.ok || /html/.test(r.headers.get('content-type') ?? '')) o.push(`${new URL(u).pathname} is not there`) } if (document.querySelector('.dg-rules')) o.push('rules stand beside the film'); return o }))
      await tab(4); if (await p.locator('.dg-rules li').count() < 15) bad.push('rules are missing from their tab'); if (await wide()) bad.push('the rules can be pushed sideways')
      return [...new Set(bad)].map(x => `${W} px: ${x}`)
    })))).flat(),
  },
  'FE-A41 adding a song to a playlist: a cover, the name on one line and one mark; what is on this device says so; one field finds a list or names a new one, and the new one has the song in it': {
    bug: { css: '.plp-t b{white-space:normal!important}' },
    run: async bug => (await Promise.all([DESKTOP, PHONE].map(device => withPage('/music/tracks', { device, bug, player: true, wait: '.ui-row' }, async p => {
      const bad = [], at = `${devName(device)}: `, no = (ok, what) => { if (!ok) bad.push(at + what) }
      const lists = () => p.evaluate(() => JSON.parse(localStorage.getItem('cozyroom_local_playlists') || '[]'))
      await p.evaluate(() => localStorage.setItem('cozyroom_local_playlists', JSON.stringify([{ id: 'l1', name: 'Một cái tên rất dài để xem nó có xuống dòng hay bị cắt mất hay không', track_ids: ['x', 'y'] }])))
      await p.evaluate(() => dispatchEvent(new StorageEvent('storage', { key: 'cozyroom_local_playlists' })))
      if (device === DESKTOP) { await p.locator('.fav-arrow').waitFor(); await p.locator('.fav-arrow').click() } else { await p.locator('.ui-row-more').first().click(); await p.locator('.ui-menu-item').nth(2).click() }
      await p.locator('.plp-row').nth(2).waitFor(); await p.waitForTimeout(300)
      for (const x of await p.evaluate(() => { const out = [], box = document.querySelector('[data-sheet]').getBoundingClientRect()
        if (box.left < 0 || box.right > innerWidth + 1 || box.top < 0 || box.bottom > innerHeight + 1) out.push('the picker runs off the screen')
        for (const r of document.querySelectorAll('.plp-row')) { const n = r.querySelector('b'), q = r.getBoundingClientRect(); if (n.offsetHeight > parseFloat(getComputedStyle(n).lineHeight) * 1.4) out.push(`"${n.textContent.slice(0, 20)}" takes more than one line`); if (q.height < 44) out.push(`a row is ${q.height} px high`); if (!r.title) out.push('a cut name cannot be read in full') }
        return out })) bad.push(at + x)
      const row = p.locator('.plp-row', { hasText: 'Một cái tên' }); no(/2 .*·/.test(await row.locator('.plp-t span').innerText()), 'a list of this device does not say so')
      await row.click(); no(await row.getAttribute('aria-checked') === 'true' && (await lists())[0].track_ids.length === 3, 'a tap does not put the song in'); await row.click(); no((await lists())[0].track_ids.length === 2, 'a second tap does not take it out')
      await p.locator('.plp-find input').fill('nau'); no(await p.locator('.plp-row[role="menuitemcheckbox"]').count() === 1, 'typing without accents does not find "Nấu ăn"')
      await p.locator('.plp-find input').fill('Mưa khuya'); await p.locator('.plp-row[role="menuitem"]').last().click(); await p.waitForTimeout(200)
      const made = (await lists()).find(l => l.name === 'Mưa khuya'); no(made?.track_ids.length === 1, 'the new list is empty'); no(await p.locator('.plp-find input').inputValue() === '', 'the field keeps the name')
      return bad
    })))).flat(),
  },
  // 26/12/2026: "vẫn chưa bọc selected hết kìa": the line was mended and live, his tab was still the version of the afternoon
  'FE-M04 a room left open takes the new version by itself, but not while a song plays': {
    bug: { js: 'ServiceWorkerRegistration.prototype.update = async () => {}' },
    run: async bug => {
      const ctx = await browser.newContext(DESKTOP), bad = []
      try {
        await ctx.addInitScript(() => localStorage.setItem('cozyroom-theme', 'tron')); if (bug?.js) await ctx.addInitScript(bug.js)
        const p = await ctx.newPage(); await p.goto(BASE + '/'); await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15_000 }); await p.locator('.room-spot').first().waitFor()
        const back = plays => p.evaluate(on => { window.old = 1; sessionStorage.setItem('hs-on', on ? '1' : '0'); document.dispatchEvent(new Event('visibilitychange')) }, plays)
        release++; await back(true); await p.waitForTimeout(2500)
        if (!await p.evaluate(() => window.old)) bad.push('the page reloaded while a song played')
        await back(false); await p.waitForFunction(() => !window.old && document.querySelector('.room-spot'), null, { timeout: 10_000 }).catch(() => bad.push('a new version is out, the open room still shows the old one'))
      } finally { await ctx.close() }
      return bad
    },
  },
  // 26/12/2026: "giờ tui cần 1 hệ thống tracing mọi thứ và visualize trong 1 tab"
  'FE-A43 Theo dấu: one sentence says how the house is and never says well when it cannot see; one press shows the step that broke, with a sign and words; a still dot in the room; nothing in the app waits for it': {
    bug: { css: '.tr-step[data-cause] :is(b,.tr-took){display:none!important}' },
    run: async bug => {
      const quiet = traceNow().places.map(x => ({ ...x, now: 'ok', bad: 0 })), OWN = "sessionStorage.setItem('cozyroom_owner_password', 'x')"
      const on = (p, re, f) => p.route(u => re.test(u.pathname), f)
      const see = (device, theme, more, status = 200) => withPage('/system/tools', { device, theme, bug, wait: '.mcp-search' }, async p => {
        await on(p, /\/trace\/now$/, r => status === 200 ? r.fulfill({ json: traceNow(more) }) : r.fulfill({ status, contentType: 'text/html', body: 'x' }))
        await p.evaluate(OWN); await p.goto(BASE + '/system/trace'); await p.locator('.tr-top h1, .tr .ui-empty-title').first().waitFor(); if (bug?.css) await p.addStyleTag({ content: bug.css })
        const bad = [], at = `${devName(device)} ${theme}: `, no = (ok, what) => { if (!ok) bad.push(at + what) }, text = await p.locator('.tr').innerText()
        if (status !== 200) { no(!/đang tốt/i.test(text) && /chưa trả lời/.test(text), 'the service is down and the tab does not say so'); return bad }
        const say = await p.locator('.tr-top h1').innerText()
        if (more?.sight === 'lost') { no(/^Mất dấu/i.test(say) && !(await p.locator('.tr-places').innerText()).includes('tốt'), `it sees nothing and says "${say}"`); return bad }
        if (more) { no(/đang tốt/i.test(say), `a quiet house is called "${say}"`); return bad }
        no(/Kho dữ liệu đang hỏng/i.test(say), `the store is broken, the page says "${say}"`)
        // 27/12/2026: "có theme debug mode để bắt trace xem chính xác trình duyệt phát ra gì … ấn toggle mới bật mode theo dõi và gửi về server"
        const sw = p.locator('.tr-listen [role="switch"]'), until = () => p.evaluate(() => Number(localStorage.getItem('cozyroom_listen')) - Date.now())
        no(!await sw.isChecked(), 'the watch over the music is on by itself'); await sw.click(); const left = await until(); no(await sw.isChecked() && left > 3e6 && left <= 3.6e6, `the watch was switched on for ${Math.round(left / 60000)} minutes`); await sw.click(); no(!await sw.isChecked() && await until() < 0, 'the watch does not go off')
        const times = p.locator('.tr-listen .tr-row > button'); await times.first().waitFor(); no(/ngắt 2 lần/.test(await times.nth(0).innerText()) && /không ngắt/.test(await times.nth(1).innerText()) && /không ra tiếng/.test(await times.nth(2).innerText()), `the times of listening say: ${(await times.allInnerTexts()).join(' / ')}`)
        await times.first().click(); await p.locator('.tr-wave').waitFor(); no(await p.locator('.tr-wave [data-cut]').count() === 2 && /mạng đưa tới không kịp, trong "Đêm mưa" ở 1:04/.test(await p.locator('.tr-sound ol').innerText()), 'the breaks are not shown with their cause and place'); await times.first().click()
        await p.locator('section[aria-labelledby="tr-bad"] .tr-row button').first().click(); await p.locator('.tr-step').first().waitFor()
        const cause = p.locator('.tr-step[data-cause]'); no(await cause.count() === 1, 'the broken step has no mark of its own')
        no(await cause.locator('.ui-icon[aria-label]').isVisible() && await cause.locator('b').isVisible() && /chờ quá lâu/.test(await cause.innerText()), 'the broken step is told by its colour alone')
        // 27/12/2026: "ấn vào 1 dòng và thấy được sơ đồ nó được gọi từ đâu … phải chờ các lệnh nào và cuối cùng kết thúc ở đâu khi về với end user dạng block và sequence diagram"
        const way = () => p.locator('.tr-way').first().evaluate(e => { const x = i => i.getBoundingClientRect(), mid = q => q.left + q.width / 2, lanes = [...e.querySelectorAll('.tr-lanes i')].map(i => Math.round(x(i).left)); return { asks: e.querySelectorAll('.tr-asks li').length, boxes: [...e.querySelectorAll('.tr-box')].map(b => b.dataset.at).join('>'), heads: [...e.querySelectorAll('.tr-heads span')].every((s, i) => Math.abs(mid(x(s)) - lanes[i]) < 4), said: [...e.querySelectorAll('.tr-talk .tr-say b')].map(b => b.textContent.trim()), off: [...e.querySelectorAll('.tr-arrows i:not(.tr-self)')].filter(i => ![x(i).left, x(i).right].every(v => lanes.some(l => Math.abs(l - v) < 3))).length } })
        const one = await way(); no(one.asks > 1 && one.boxes === 'me>door>music>store', `the way of the broken command: ${one.asks} commands, ${one.boxes}`); no(one.heads && !one.off, 'the arrows do not go from place to place'); no(one.said.length === 5 && /500/.test(one.said[4]), `it does not end on the device: ${one.said.join(' / ')}`)
        await p.locator('.tr-asks button', { hasText: '/api/playlists' }).first().click(); const two = await way()
        no(two.boxes === 'me>door>music>store>out' && two.said.some(s => /30 lần/.test(s)) && /Về tới máy bạn/.test(two.said.at(-1)) && !two.off, `another command was pressed: ${two.boxes}, ${two.said.join(' / ')}`)
        await p.locator('.tr-hours summary').click(); no(await p.locator('.tr-hours table tbody tr').count() === 24, 'the day has no table')
        for (const x of await p.evaluate(phone => { const out = []
          if (document.documentElement.scrollWidth > innerWidth) out.push('the page is wider than the screen')
          for (const e of document.querySelectorAll('.tr button, .tr summary')) { const q = e.getBoundingClientRect(); if (phone && q.width && q.height < 43.5) out.push(`"${e.textContent.slice(0, 20)}" is ${Math.round(q.height)} px high`) }
          for (const e of document.querySelectorAll('.tr :not(.tr-hear)')) if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth && getComputedStyle(e).overflowX === 'hidden') out.push(`${e.className || e.tagName} is cut`)
          if (document.getAnimations().some(a => a.effect?.target?.closest?.('.tr') && a.effect.getComputedTiming().iterations === Infinity)) out.push('something never stops moving')
          return out }, device === PHONE)) bad.push(at + x)
        return bad
      })
      const room = (key, answer, want) => withPage('/', { device: DESKTOP, wait: '.room-spot' }, async p => {
        let asked = 0
        await on(p, /\/trace\/dot$/, r => { asked++; return answer(r) }); await p.evaluate(k => k && localStorage.setItem('cozyroom_trace_key', k), key)
        const t = Date.now(); await p.goto(BASE + '/?goc=cabinet'); await p.locator('.door-system').first().waitFor(); const took = Date.now() - t; await p.waitForTimeout(900)
        const dots = await p.locator('.door-system .hub-new:visible').count()
        return [...(dots !== want ? [`the System card has ${dots} dots, expected ${want}`] : []), ...(!key && asked ? ['a device that never opened the tab asks for it'] : []), ...(took > 6000 ? [`the room waited ${took} ms for the trace`] : [])]
      })
      // a person's browser: the app tells what happened, every question carries the id of its tap, and a dead service leaves no trace in the app
      const tell = withPage('/system/tools', { wait: '.mcp-search' }, async p => {
        const sent = [], ids = [], errs = []; p.on('pageerror', e => errs.push(e.message))
        await p.context().addInitScript(() => Object.defineProperty(Navigator.prototype, 'webdriver', { get: () => false }))
        await on(p, /^\/api\/trace$/, r => { sent.push(r.request().postData() ?? ''); return r.fulfill({ status: 503 }) }); p.on('request', r => { if (/^\/api\/v1\/(stats|ebooks|videos)/.test(new URL(r.url()).pathname)) ids.push(r.headers().traceparent ?? '') })
        await p.goto(BASE + '/'); await p.locator('.room-spot').first().waitFor(); await p.waitForTimeout(6000)
        return [...(sent.some(x => /"do":"page"/.test(x)) ? [] : ['an opened page is not told']), ...(ids.length && ids.every(x => /^00-[0-9a-f]{32}-0{15}1-01$/.test(x)) ? [] : ['questions without the id of their tap']), ...(new Set(ids).size > 1 ? ['one opening has several ids'] : []), ...errs.map(e => 'the app breaks with it: ' + e)]
      })
      return (await Promise.all([...[PHONE, DESKTOP].flatMap(d => ['tron', 'victoria', 'navyline'].map(t => see(d, t))), see(PHONE, 'tron', { places: quiet, issues: [] }), see(DESKTOP, 'tron', { places: quiet, issues: [], sight: 'lost' }), see(DESKTOP, 'tron', {}, 502),
        room('k', r => r.fulfill({ json: { new: 2 } }), 1), room('k', r => r.fulfill({ json: { new: 0 } }), 0), room('k', () => {}, 0), room('', r => r.fulfill({ json: { new: 2 } }), 0), tell])).flat()
    },
  },
  'FE-A25 every look of the gallery: its scene loads, no name on a door is cut or on two lines, all four corners are on the screen (small iPhone, laptop, upright screen)': {
    bug: { css: ':root .corner-sheet .home-tile.home-tile.home-tile.home-tile .hub-name{letter-spacing:1.6em!important}' },
    run: async bug => {
      const sizes = [{ ...PHONE, viewport: { width: 375, height: 812 } }, { viewport: { width: 1366, height: 768 } }, { viewport: { width: 1080, height: 1830 } }], part = Math.ceil(GALLERY.length / 4)
      return (await inTurn(sizes.flatMap(device => [0, 1, 2, 3].map(i => ({ device, looks: GALLERY.slice(i * part, (i + 1) * part) }))), ({ device, looks }) => withPage('/', { device, theme: looks[0], bug: STILL(bug), wait: '.room-spot' }, p => p.evaluate(async looks => {
        const out = [], root = document.documentElement
        for (const t of looks) {
          document.querySelectorAll('link[href*="/looks/"]').forEach(l => l.remove())
          let l; const bring = () => new Promise(r => { l = document.createElement('link'); l.rel = 'stylesheet'; l.href = `/looks/${t}.css`; l.onload = () => r([...l.sheet?.cssRules ?? []].some(x => x.selectorText?.includes(t))); l.onerror = () => { l.remove(); r(0) }; document.head.append(l) })
          const ok = await bring() || await bring(), at = `${innerWidth} px ${t}: `
          if (!ok) { out.push(at + 'no css'); continue }   // a file that is not there comes back as the start page, which is no css either
          root.dataset.theme = t; await document.fonts.ready; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
          const css = [...l.sheet.cssRules].map(r => r.cssText).join(' '), scene = css.match(/url\("?([^")]+\.webp)/)?.[1]
          if (scene && !await new Promise(r => { const i = new Image(); i.onload = () => r(1); i.onerror = () => r(0); i.src = scene })) out.push(at + `${scene} does not load`)
          for (const e of document.querySelectorAll('.home-top h1')) if (e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().height > parseFloat(getComputedStyle(e).lineHeight) * 1.6) out.push(at + `"${e.textContent}" is cut or on two lines`)
          await PICTURE(); out.push(...[...ROOM(), ...await CORNERS(CARDS)].map(x => at + x))   // a day look after a night look: another picture
        }
        return out
      }, looks)), 6)).flat()
    },
  },
  // 25/12/2026: "sao có mỗi theme gouache là nhà nhìn theo theme luôn, mấy cái khác thì chả thấy khác gì"
  'FE-A30 the room follows the look: choosing another look changes the picture, and no two looks share a room': {
    bug: { js: "const open = HTMLImageElement.prototype.setAttribute, S = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src'), one = v => String(v).replace(/looks\\/room\\/[\\w-]+/, 'looks/room/noir'); HTMLImageElement.prototype.setAttribute = function (k, v) { return open.call(this, k, k === 'src' ? one(v) : v) }; Object.defineProperty(HTMLImageElement.prototype, 'src', { get: S.get, set(v) { S.set.call(this, one(v)) } })" },
    run: async bug => (await Promise.all([
      ...[PHONE, DESKTOP].map(device => withPage('/', { device, bug, wait: '.room-spot' }, async p => {
        const bad = [], src = () => p.locator('.room-pic img').evaluate(e => e.currentSrc.split('?')[0].split('/').pop())
        await p.locator('.home-custom:not(.home-mute)').click(); await p.locator('.set-themes button').first().waitFor()
        for (const i of [1, 2]) { await p.locator('.set-themes button').nth(i).click(); await p.waitForTimeout(700); const [look, now] = [await p.evaluate(() => document.documentElement.dataset.theme ?? 'tron'), await src()]; if (now !== look + '.webp') bad.push(`${devName(device)}: ${look} is worn, the room is ${now}`) }
        return bad
      })),
      withPage('/', { bug, wait: '.room-spot' }, p => p.evaluate(async looks => {
        const seen = []; for (let at = 0; at < looks.length; at += 8) seen.push(...await Promise.all(looks.slice(at, at + 8).map(async k => {   // a few at a time: each is 1280 px square once unpacked
          const i = new Image(); i.src = `/looks/room/${k}.webp`; try { await i.decode() } catch { return { k } }
          const c = document.createElement('canvas'); c.width = c.height = 24; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 24, 24); return { k, w: i.naturalWidth, h: i.naturalHeight, d: x.getImageData(0, 0, 24, 24).data }
        })))
        const bad = seen.filter(s => !s.d).map(s => `${s.k}: its room does not load`), ok = seen.filter(s => s.d)
        for (const s of ok) if (s.w !== s.h || s.w < 1200) bad.push(`${s.k}: its room is ${s.w}x${s.h}, wanted a square of 1200 or more`)
        // the outline is the same for all: the signs stand on it
        for (const s of ok) { let n = 0; for (let j = 3; j < s.d.length; j += 4) if ((s.d[j] > 128) !== (ok[0].d[j] > 128)) n++; if (n > 12) bad.push(`${s.k}: its room stands elsewhere than the others`) }
        for (let a = 0; a < ok.length; a++) for (let b = a + 1; b < ok.length; b++) { let t = 0, n = 0; for (let j = 0; j < ok[a].d.length; j += 4) if (ok[a].d[j + 3] > 200) { n++; for (let q = 0; q < 3; q++) t += Math.abs(ok[a].d[j + q] - ok[b].d[j + q]) } if (t / n / 3 < 4) bad.push(`${ok[a].k} and ${ok[b].k} have the same room`) }
        return bad
      }, [...LOOKS, ...GALLERY])),
    ])).flat(),
  },
  // 25/12/2026: "khi tui đổi theme nhà không chuyển style cùng lúc với bg"
  'FE-A31 a look changes in one go: on a slow line, in the first frame of the new look its background, its frames and its house are all there': {
    bug: { js: "HTMLImageElement.prototype.decode = () => Promise.resolve()" },   // the look no longer waits for its pictures
    run: async bug => (await Promise.all([PHONE, DESKTOP].flatMap(device => [['tron', 'gothic'], ['tron', 'miami'], ['victoria', 'gouache'], ['gothic', 'g-fuji']].map(async ([from, to]) => { const once = () => withPage('/', { device, theme: from, bug, wait: '.room-spot' }, async p => {
      await p.evaluate(() => window.PICTURE())
      // the server is slow, not a route: with a route the browser keeps no picture at all, and asks for each one again
      await p.context().unrouteAll(); await p.setExtraHTTPHeaders({ 'x-slow-pictures': '1' })
      await p.locator('.home-custom:not(.home-mute)').click(); await p.locator('.set-all').click(); await p.locator(`.theme-sheet [data-look="${to}"]`).first().waitFor({ state: 'attached' })
      return p.evaluate(([to, at]) => new Promise(done => {
        const html = document.documentElement, end = performance.now() + 9000, asked = performance.now(), card = document.querySelector(`.theme-sheet [data-look="${to}"]`); let marked = false
        // everything the screen is made of: css pictures of what is in sight, and the house
        const shown = () => { const l = new Set(); for (const e of document.querySelectorAll('html, body, body *')) { if (e.closest('.theme-sheet') || !e.checkVisibility()) continue; const r = e.getBoundingClientRect(); if (!r.width || !r.height || r.bottom < 0 || r.top > innerHeight) continue; for (const s of ['', '::before', '::after']) { const c = getComputedStyle(e, s || null); if (s && c.content === 'none') continue; for (const v of [c.backgroundImage, c.borderImageSource, c.maskImage]) for (const [, u] of v.matchAll(/url\("?([^")]+)/g)) if (!/^(data:|#)/.test(u)) l.add(u) } } return [...l] }
        const look = () => {
          marked ||= card.getAttribute('aria-busy') === 'true' || card.getAttribute('aria-pressed') === 'true'
          if (html.dataset.theme !== to) return performance.now() > end ? done([`${at} ${to}: was never put on`]) : requestAnimationFrame(look)
          const now = performance.now(), img = document.querySelector('.room-pic img'), late = []; if (!img.currentSrc.includes(`/${to}.webp?v=`) || !img.complete || !img.naturalWidth) late.push('the house')
          const took = Math.round(now - asked)
          // a picture that is asked for only now, or once more, was not there in that frame
          setTimeout(() => { for (const u of shown()) { const l = performance.getEntriesByName(new URL(u, location.href).href); if (!l.some(e => e.responseEnd > 0 && e.responseEnd <= now) || l.some(e => e.startTime >= now - 1)) late.push(u.split('/').pop()) } done([...(late.length ? [`${at} ${to}: the look is on, still missing after ${took} ms: ${late.slice(0, 4).join(', ')}`] : []), ...(marked ? [] : [`${at} ${to}: the tapped card was not marked while the look was on its way (${took} ms)`])]) }, 1100)
        }
        card.click(); requestAnimationFrame(look)
      }), [to, devName(device)])
    })
      // after 4 s a look is put on with what is there: a machine too busy to load it by then says nothing about the app, twice more it may try
      let bad = []; for (let n = 0; n < 3; n++) { bad = await once(); if (!bad.length || !(Number(bad[0].match(/after (\d+) ms/)?.[1]) >= 3990)) break }
      return bad
    })))).flat(),
  },
  // 24/12/2026: in Windows Aero the round "Chat" stood in a square of its own cut-off light
  'FE-S07 the light around a button is not cut off by the row or column it stands in, in every look': {
    bug: { css: '.room-tabs{margin:0!important;padding:0!important}' },
    run: async bug => (await Promise.all(['/ai', '/ai/stats', '/music/search?q=bai', '/explore/trending', '/notes', '/notes/forms/f0', '/system/tools', '/system/trace', '/system/diagrams', '/notes/colors', '/notes/colors?xem=mau&mau=17'].flatMap(route => [PHONE, DESKTOP].map(device => withPage(route, { device, bug: STILL(bug), wait: 'main, .app-main' }, p => p.evaluate(async ([looks, route]) => {
      const out = new Set
      for (const t of looks) {
        document.documentElement.dataset.theme = t; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
        for (const e of document.querySelectorAll('button, a, [aria-current], [aria-pressed]')) {
          const s = getComputedStyle(e).boxShadow; if (s === 'none' || !e.checkVisibility()) continue
          const q = e.getBoundingClientRect(), g = [0, 0, 0, 0]; if (!q.width) continue
          for (const x of s.split(/,(?![^(]*\))/)) {
            if (/inset/.test(x)) continue
            const c = x.match(/rgba?\(([^)]*)\)/)?.[1].split(/[ ,/]+/); if (c?.length > 3 && +c[3] < .25) continue
            const [dx, dy, blur = 0, spread = 0] = (x.replace(/\w+\([^)]*\)/, '').match(/-?[\d.]+px/g) ?? []).map(parseFloat), k = blur * .6 + spread   // beyond that nobody sees it
            ;[k - dx, k - dy, k + dx, k + dy].forEach((v, i) => { g[i] = Math.max(g[i], v) })
          }
          if (Math.max(...g) < 2) continue
          for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
            const c = getComputedStyle(a); if (c.overflowX === 'visible' && c.overflowY === 'visible') continue
            const z = a.getBoundingClientRect(), room = [q.left - z.left, q.top - z.top, z.right - q.right, z.bottom - q.bottom], edge = [z.left > 1, z.top > 1, z.right < innerWidth - 1, z.bottom < innerHeight - 1]
            if (room.some((v, i) => edge[i] && v >= 0 && v < g[i] - 1.5)) out.add(`${innerWidth} px ${route} ${t}: the light around "${e.textContent.trim().slice(0, 20)}" is cut by .${String(a.className).split(' ')[0]}`)
          }
        }
      }
      return [...out]
    }, [LOOKS, route])))))).flat(),
  },
  'FE-I03 <html lang> follows the language chosen in Tùy chỉnh': {
    bug: { js: "Object.defineProperty(HTMLElement.prototype, 'lang', { configurable: true, get() { return this.getAttribute('lang') ?? '' }, set() {} })" },
    run: async bug => {
      const bad = []
      const p = await open('/', { bug, wait: '.room-spot' })
      const lang = () => p.evaluate(() => document.documentElement.lang)
      if (await lang() !== 'vi') bad.push(`Vietnamese UI, but <html lang="${await lang()}">`)
      await p.locator('.home-custom').click()
      for (const [name, want] of [['English', 'en'], ['Tiếng Việt', 'vi']]) {
        await p.locator('.home-set [role=group] button', { hasText: name }).click()
        await p.waitForTimeout(150)
        if (await lang() !== want) bad.push(`chose ${name}, but <html lang="${await lang()}">`)
      }
      await p.context().close()
      // a saved English choice is applied at load
      const q = await open('/', { bug, wait: '.room-spot', store: { 'app-language': 'en' } })
      const l = await q.evaluate(() => document.documentElement.lang)
      if (l !== 'en') bad.push(`English saved, but the page loads with <html lang="${l}">`)
      await q.context().close(); return bad
    },
  },
  // 24/12/2026: on an iPhone six themes with wide capitals ended the title in "Xu hướng trên…", and the stars of GTA 5 lay under the button
  'FE-M02 every theme on the narrowest iPhone (375 px): no title of a page is cut, nothing runs off the side, nothing lies under "Tùy chỉnh"': {
    bug: { css: '.ui-ph-title{display:block!important;white-space:nowrap!important;overflow:hidden!important}' },
    run: async bug => (await Promise.all(LOOKS.flatMap(theme => ['/', '/explore/trending'].map(route => withPage(route, { device: { ...PHONE, viewport: { width: 375, height: 667 } }, theme, bug, wait: route === '/' ? '.room-spot' : '.ui-ph-title' }, p => p.evaluate(at => {
      const bad = [], h = document.querySelector('.ui-ph-title, .home-top h1'), m = document.querySelector('.app-main'), b = document.querySelector('.home-custom')
      if (getComputedStyle(h).overflowX !== 'visible' && (h.scrollWidth > h.clientWidth + 1 || h.scrollHeight > h.clientHeight + 6)) bad.push(`${at}: the title "${h.textContent}" is cut`)
      if (Math.max(document.documentElement.scrollWidth - innerWidth, /hidden|clip/.test(getComputedStyle(m).overflowX) ? 0 : m.scrollWidth - m.clientWidth) > 1) bad.push(`${at}: the page runs off the side`)
      if (b) { const s = getComputedStyle(h, '::after'), r = h.getBoundingClientRect(), q = b.getBoundingClientRect(); if (s.content !== 'none' && s.position === 'absolute' && r.left + parseFloat(s.left) + parseFloat(s.width) > q.left && parseFloat(s.top) + r.top < q.bottom && parseFloat(s.top) + parseFloat(s.height) + r.top > q.top) bad.push(`${at}: the ornament of the greeting lies under "Tùy chỉnh"`) }
      return bad
    }, `${theme} ${route}`)))))).flat(),
  },
  // 24/12/2026: index.html had no viewport-fit=cover, so iOS answered 0 for every env(safe-area-inset-*) and the installed app reserved nothing
  'FE-M03 iPhone notch and home line: with their real sizes nothing to press or read lies under them, upright and on its side, and the clock has its strip': {
    bug: { css: '.app-shell,.app-main,.npo,.app-dock-row,.app-tabs{padding:0!important}' },
    run: async bug => {
      const bad = /name="viewport"[^>]*viewport-fit=cover/.test(fs.readFileSync(path.join(DIST, 'index.html'), 'utf8')) ? [] : ['index.html: no viewport-fit=cover, iOS reserves nothing']
      const SIT = [[393, 852, 59, 0, 34, 0], [852, 393, 0, 59, 21, 59], [932, 430, 0, 59, 21, 59]]   // width, height, top, right, bottom, left
      const under = ([w, h, t, r, b, l]) => {
        const out = [], shown = e => { for (let q = e; q; q = q.parentElement) { const c = getComputedStyle(q); if (c.visibility === 'hidden' || c.opacity === '0' || q.inert || q.getAttribute('aria-hidden') === 'true') return false } return true }
        // page content may run under the home line while it scrolls; what is pinned there may not
        const pinned = e => { for (let q = e; q && q !== document.body; q = q.parentElement) { const c = getComputedStyle(q); if (/auto|scroll/.test(c.overflowY) && q.scrollHeight > q.clientHeight + 1) return false; if (c.position === 'fixed') return true } return false }
        const sideways = e => { for (let q = e.parentElement; q && !q.matches('.app-main'); q = q.parentElement) if (/auto|scroll/.test(getComputedStyle(q).overflowX) && q.scrollWidth > q.clientWidth + 1) return true; return false }
        const box = (e, q, what) => {
          if (q.width < 2 || q.height < 2 || q.bottom <= 0 || q.top >= h || q.right <= 0 || q.left >= w || !shown(e)) return
          const at = document.elementFromPoint(Math.min(w - 1, Math.max(0, q.left + q.width / 2)), Math.min(h - 1, Math.max(0, q.top + q.height / 2)))
          if (!at || !(e.contains(at) || at.contains(e))) return
          const side = q.top < t - 1 ? 'the clock' : !sideways(e) && (q.left < l - 1 || q.right > w - r + 1) ? 'the notch side' : pinned(e) && q.bottom > h - b + 1 ? 'the home line' : ''
          if (side) out.push(`${side} covers "${what.trim().slice(0, 30)}"`)
        }
        for (const e of document.querySelectorAll('button,a[href],input:not([type=hidden]),select')) box(e, e.getBoundingClientRect(), e.getAttribute('aria-label') || e.textContent || e.className)
        const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
        while (tw.nextNode()) { const n = tw.currentNode; if (!n.textContent.trim() || !n.parentElement) continue; const g = document.createRange(); g.selectNodeContents(n); const a = g.getBoundingClientRect(), c = n.parentElement.getBoundingClientRect(), cut = getComputedStyle(n.parentElement).overflowX !== 'visible'; box(n.parentElement, cut ? { left: Math.max(a.left, c.left), right: Math.min(a.right, c.right), top: a.top, bottom: a.bottom, width: Math.min(a.width, c.width), height: a.height } : a, n.textContent) }
        const strip = getComputedStyle(document.body, '::after'); if (t && (strip.position !== 'fixed' || parseFloat(strip.height) < t)) out.push('no dark strip behind the clock')
        return [...new Set(out)]
      }
      await Promise.all(SIT.flatMap(sit => {
        const [width, height, t, r, b, l] = sit, device = { ...PHONE, viewport: { width, height } }, css = `:root{--safe-t:${t}px!important;--safe-r:${r}px!important;--safe-b:${b}px!important;--safe-l:${l}px!important}${bug.css ?? ''}`
        const at = async (p, where) => { await p.evaluate(() => document.querySelector('.app-main')?.scrollTo({ top: 0, behavior: 'instant' })); if (SHOTS) await p.screenshot({ path: path.join(SHOTS, `m03-${width}-${where.replace(/\W+/g, '_')}.png`) }); for (const x of (await p.evaluate(under, sit)).slice(0, 4)) bad.push(`${width}x${height} ${where}: ${x}`) }
        return [
          ...['/', '/music', '/music/tracks', '/music/albums/al1', '/music/search?q=bai', '/video', '/read/books', '/read/comics', '/notes', '/ai', '/explore/news', '/explore/trending', '/explore/arxiv', '/system/tools', '/notes/forms', '/notes/forms/f0'].map(route => withPage(route, { device, player: true, bug: { css }, wait: '.app-main' }, p => at(p, route))),
          withPage('/', { device, player: true, bug: STILL({ css }), wait: '.room-spot' }, async p => { await p.locator('.home-custom').click(); await p.waitForTimeout(500); await at(p, 'Tùy chỉnh') }),
          withPage('/', { device, player: true, bug: STILL({ css }), wait: '.room-spot' }, async p => { await p.locator('.mini-open, .pbar-open').filter({ visible: true }).first().click(); await p.locator('.npo').waitFor(); await p.waitForTimeout(800); await at(p, 'Đang phát') }),
        ]
      }))
      return bad
    },
  },
  // ── Biểu mẫu (24/12/2026). The owner chose all three editing styles: they must stay three views of one form ──
  'FE-B01 Biểu mẫu: Tờ giấy, Bàn làm việc and Từng câu show the same questions in the same order; what is changed in one is changed in the others; on phone and laptop, nothing off the side, every button a finger wide on the phone': {
    bug: { css: '.w-row:nth-of-type(4){display:none!important}' },
    run: async bug => (await Promise.all([PHONE, { ...PHONE, viewport: { width: 375, height: 667 } }, DESKTOP, { viewport: { width: 1024, height: 768 } }].map(device => withPage('/notes/forms/f0', { device, bug, wait: '.s-item' }, async p => {
      const bad = [], w = device.viewport.width, want = FORM_ITEMS.map(x => x.title), seg = n => p.locator('.ui-seg-btn', { hasText: n }).click()
      const seen = sel => p.locator(sel).evaluateAll(l => l.filter(e => e.offsetHeight).map(e => e.querySelector('textarea')?.value || (e.matches('.c-th') ? e.querySelector('strong') : e.querySelector('.f-title, h2, .f-text')).textContent.replace(/\s*\*$/, '').trim()))
      const fits = async at => {
        for (const x of await p.evaluate(([at, phone]) => {
          SETTLE(); const out = [], m = document.querySelector('.app-main')
          if (m.scrollWidth > m.clientWidth + 1) out.push(`${at}: the page runs off the side`)
          if (phone) for (const e of document.querySelectorAll('.fb button:not(.s-open, [inert] *), .fb select:not([inert] *), .fb .f-in:not([inert] *)')) { const r = e.getBoundingClientRect(); if (r.width && r.height && (r.height < 43.5 || r.width < 35.5)) out.push(`${at}: "${(e.getAttribute('aria-label') || e.textContent || e.className).trim().slice(0, 30)}" is ${Math.round(r.width)} x ${Math.round(r.height)} px`) }
          return [...new Set(out)].slice(0, 3)
        }, [`${w} ${at}`, w < 900])) bad.push(x)
      }
      const same = async (at, sel, list = want) => { const got = await seen(sel); if (got.join('|') !== list.join('|')) bad.push(`${w} ${at}: shows ${got.length} questions of ${list.length}, first difference: ${got.find((x, i) => x !== list[i]) ?? list[got.length]}`) }
      await same('Tờ giấy', '.s-item'); await fits('Tờ giấy')
      await p.locator('.s-item .s-open').nth(1).click(); await p.locator('.s-item.on textarea').first().fill('Bạn tên gì?')
      const now = want.map((x, i) => i === 1 ? 'Bạn tên gì?' : x)
      await fits('Tờ giấy, một câu đang mở')
      await seg('Bàn làm việc'); await p.locator('.w-row').first().waitFor(); await same('Bàn làm việc', '.w-row', now); await fits('Bàn làm việc')
      await seg('Từng câu'); await p.locator('.c-th').first().waitFor(); await same('Từng câu', '.c-th', now); await fits('Từng câu')
      for (const x of p.errors) bad.push(`${w}: ${x}`)
      return bad
    })))).flat(),
  },
  'FE-B02 the page of whoever has the link wears the look of the form, shows no part of the house, fits the phone and leaves their own look alone; on the forms pages the app takes its own look back': {
    bug: { js: "setInterval(() => { if (document.documentElement.dataset.theme) document.documentElement.dataset.theme = 'dune' }, 30)" },
    run: async bug => [...await Promise.all(['victoria', 'noir', 'g_rune', 'neobrutalism', 'liquidglass'].flatMap(code => [{ ...PHONE, viewport: { width: 375, height: 667 } }, DESKTOP].map(device => withPage('/f/' + code, { device, theme: 'dune', bug, wait: '.v-page .f-list' }, p => p.evaluate(([look, w]) => {
      const bad = [], root = document.documentElement, v = document.querySelector('.v-page'), at = `${look} ${w}`
      if (root.dataset.theme !== look) bad.push(`${at}: the page wears "${root.dataset.theme}"`)
      if (localStorage.getItem('cozyroom-theme') !== 'dune') bad.push(`${at}: the look the visitor chose for themselves was changed`)
      if (document.querySelector('.room-bar, .app-dock, .mini, .pbar, .app-main')) bad.push(`${at}: a part of the house is on the page`)
      if (v.scrollWidth > v.clientWidth + 1) bad.push(`${at}: runs off the side by ${v.scrollWidth - v.clientWidth} px`)
      // text against what is painted under it, for every plain colour
      const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true }), rgb = c => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); return cv.getImageData(0, 0, 1, 1).data }
      const lum = d => [0, 1, 2].map(i => { const x = d[i] / 255; return x <= .03928 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4 }).reduce((s, x, i) => s + x * [.2126, .7152, .0722][i], 0)
      const under = e => { for (; e; e = e.parentElement) { const b = rgb(getComputedStyle(e).backgroundColor); if (b[3] > 250) return b } return null }
      for (const e of document.querySelectorAll('.f-title, .f-help, .f-text, .f-section h2, .f-section p, .f-opt span, .f-step b, .f-scale p, .f-in, .f-file span, .f-grid th, .f-table th')) {
        const b = under(e), c = rgb(getComputedStyle(e).color); if (!b || !e.offsetHeight) continue
        const [hi, lo] = [lum(b), lum(c)].sort((x, y) => y - x), k = (hi + .05) / (lo + .05); if (k < 4.5) bad.push(`${at}: ${e.className || e.tagName} reads ${k.toFixed(1)}:1`)
      }
      return [...new Set(bad)]
    }, [code.replace('_', '-'), device.viewport.width]))))), await withPage('/notes/forms/f0', { device: DESKTOP, theme: 'dune', wait: '.s-item' }, async p => {
      const look = () => p.evaluate(() => document.documentElement.dataset.theme), a = await look(); await p.locator('.b-name button').first().click(); await p.locator('.fl-row').first().waitFor(); await p.waitForFunction(() => document.documentElement.dataset.theme === 'dune', null, { timeout: 2000 }).catch(() => {})   // its picture of the room comes first (FE-A31)
      return [...(a === 'victoria' ? [] : [`the form is written in the look "${a}", not its own`]), ...(await look() === 'dune' ? [] : ['back on the list the app does not take its own look back'])]
    })].flat(),
  },
  'FE-B03 on paper no question is cut or lost: every sheet is A4, every question lies whole inside its frame, in both ways to print and in different looks': {
    bug: { css: '.p-page .p-part{margin-bottom:60px!important}' },
    run: async bug => (await Promise.all(['victoria', 'tron', 'noir', 'g_rune', 'neobrutalism'].flatMap(look => ['ink', 'color'].map(mode => withPage(`/f/print/${look}__${mode}`, { device: { viewport: { width: 900, height: 1300 } }, bug, wait: '.p-page' }, p => p.evaluate(([at, n, ink]) => {
      const bad = [], pages = [...document.querySelectorAll('.p-page')]
      for (const [i, g] of pages.entries()) {
        const r = g.getBoundingClientRect(), b = g.querySelector('.p-body').getBoundingClientRect(), s = g.querySelector('.p-sheet').getBoundingClientRect()
        if (Math.abs(r.width - 793.7) > 1 || Math.abs(r.height - 1122.5) > 1) bad.push(`${at}: sheet ${i + 1} is ${Math.round(r.width)} x ${Math.round(r.height)}`)
        if (s.left < r.left || s.right > r.right + .5 || s.bottom > r.bottom + .5) bad.push(`${at}: the frame of sheet ${i + 1} leaves the paper`)
        for (const q of g.querySelectorAll('.p-part')) { const x = q.getBoundingClientRect(); if (x.bottom > b.bottom + 1 || x.right > b.right + 1) bad.push(`${at}: "${q.textContent.slice(0, 24)}" is cut on sheet ${i + 1}`) }
        if (ink && getComputedStyle(g).backgroundColor !== 'rgb(255, 255, 255)') bad.push(`${at}: the paper is not white`)
      }
      const shown = pages.reduce((s, g) => s + g.querySelectorAll('.p-part').length, 0); if (shown !== n) bad.push(`${at}: ${shown} of ${n} questions are on paper`)
      return bad
    }, [`${look} ${mode}`, FORM_ITEMS.length, mode === 'ink'])))))).flat(),
  },
  // ── The empty band at the bottom of the installed iPhone app (owner's screenshot, 24/12/2026) ──
  // Chromium has no such band, so the iPhone's numbers are put in: the window starts 59 px short of the 852 px screen.
  'FE-M05 opened from the iPhone home screen the page asks for the whole screen, so iOS leaves no empty band at the bottom; in a browser tab it does not': {
    bug: { css: 'html,body{height:auto!important}' },
    run: async bug => {
      const bad = [], css = `:root{--safe-t:59px!important;--safe-b:34px!important}${bug.css ?? ''}`
      await Promise.all([[true, 852], [undefined, 793]].map(([app, want]) => withPage('/', { device: { ...PHONE, viewport: { width: 393, height: 852 } }, player: true, wait: '.room-spot', bug: { css, js: app ? "Object.defineProperty(Navigator.prototype, 'standalone', { value: true })" : '' } }, async p => {
        const got = await p.evaluate(() => {
          const short = rules => { for (const r of rules) { if (r.cssRules?.length) short(r.cssRules); if (r.style?.cssText.includes('100dvh')) r.style.cssText = r.style.cssText.replaceAll('100dvh', '793px') } }
          for (const s of document.styleSheets) try { short(s.cssRules) } catch { /* another site's sheet */ }
          return [document.documentElement, document.body].map(e => Math.round(e.getBoundingClientRect().height))
        })
        if (got.some(h => h !== want)) bad.push(`${app ? 'home-screen app' : 'browser tab'}: html/body are ${got.join('/')} px tall, not ${want}`)
      })))
      return bad
    },
  },
  // ── Deploys (FE-M04): lazy route chunks of an old build are gone after a new deploy ──
  'FE-M04 a lazy page whose chunk is gone after a deploy: the app reloads once and opens it, never a white page': {
    // the bug: the recovery never reloads (here: its loop guard believes it just did)
    bug: { js: "sessionStorage.setItem('cz-chunk-reload', String(Date.now()))" },
    run: bug => staleChunk(bug, false),
  },
  'FE-M04 a lazy page whose chunk is missing even after the reload: one reload, then a readable message, no reload loop': {
    // the bug: no loop guard (the reload time is never remembered)
    bug: { js: "{ const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (this === sessionStorage && k === 'cz-chunk-reload') return; return set.call(this, k, v) } }" },
    run: bug => staleChunk(bug, true),
  },
}

// ── Run ──
const [PART, PARTS] = (/^\d+\/\d+$/.exec(process.argv[process.argv.indexOf('--part') + 1])?.[0] ?? '1/1').split('/').map(Number)
const t0 = Date.now()
const named = (name, list) => list.split('|').some(t => name.includes(t))   // 'FE-P13|FE-A33' names two
for (const text of [ONLY, SKIP].flatMap(l => l ? l.split('|') : [])) if (!Object.keys(CHECKS).some(n => n.includes(text))) die(`no check is called "${text}"`)
const todo = Object.entries(CHECKS).filter(([name]) => (!ONLY || named(name, ONLY)) && !(SKIP && named(name, SKIP)))
// --part 2/3: the second of three runs beside each other, each with a browser of its own. One browser alone uses a third of the machine (27/12/2026)
  .filter((_, i) => i % PARTS === PART - 1)
// Saved PASSes. Only a PASS is saved, never a failure, and never for longer than a day.
const KEEP = process.env.FE_UI_KEEP || path.join(os.homedir(), '.cache/cozyroom-fe-ui')
const hash = crypto.createHash('sha256').update(fs.readFileSync(fileURLToPath(import.meta.url))).update(chromium.executablePath())
for (const f of fs.readdirSync(DIST, { recursive: true, withFileTypes: true }).filter(f => f.isFile()).map(f => path.join(f.parentPath, f.name)).sort()) hash.update('\0' + path.relative(DIST, f) + '\0').update(fs.readFileSync(f))
fs.mkdirSync(KEEP, { recursive: true })
for (const f of fs.readdirSync(KEEP)) if (/^[0-9a-f]{16}-(run|self)\.jsonl$/.test(f) && Date.now() - (fs.statSync(path.join(KEEP, f), { throwIfNoEntry: false })?.mtimeMs ?? Infinity) > 864e5) fs.rmSync(path.join(KEEP, f), { force: true })   // a run beside this one may have cleaned it away already
const saved = path.join(KEEP, `${hash.digest('hex').slice(0, 16)}-${SELF ? 'self' : 'run'}.jsonl`)
const kept = new Map()
if (!process.argv.includes('--fresh') && fs.existsSync(saved)) for (const l of fs.readFileSync(saved, 'utf8').split('\n')) try { const [name, line, at] = JSON.parse(l); if (Date.now() - at < 864e5) kept.set(name, line) } catch { /* a line cut in half by the stop: that check runs again */ }
let failed = 0, passed = 0, stopping = false
for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(sig, () => {
  stopping = true   // from here on a closed page is the stop, not a fault of the app
  console.log(`\nfe-ui-check${SELF ? ' --self-test' : ''}: STOPPED by ${sig}, ${passed} of ${todo.length} passed and saved, no verdict yet. The same command goes on from here.`)
  browser.close().catch(() => {}).finally(() => process.exit(2))
})
await Promise.all(todo.map(async ([name, c]) => {
  if (SELF && !c.bug) return console.log(`SKIP  ${name} (proved against an old build)`)
  if (kept.has(name)) { passed++; return console.log(`${kept.get(name)}  [kept: already passed on this same build]`) }
  let bad, broken = false
  try { bad = await c.run(SELF ? c.bug : {}) } catch (e) { bad = [`could not run: ${e.message.split('\n')[0]}`]; broken = true }
  if (stopping) return
  const ok = SELF ? bad.length > 0 && !broken : !bad.length
  const line = `${ok ? 'PASS ' : 'FAIL '} ${name}${SELF ? (ok ? '  -> caught: ' + bad[0] : '  -> the bug was put back and NOT caught ' + bad.join('; ')) : bad.map(b => '\n        ' + b).join('')}`
  if (ok) { passed++; fs.appendFileSync(saved, '\n' + JSON.stringify([name, line, Date.now()]) + '\n') } else failed++
  console.log(line)
}))
if (stopping) await new Promise(() => {})
await browser.close(); server.close()
console.log(`\nfe-ui-check${SELF ? ' --self-test' : ''}: ${failed ? failed + ' failed' : 'PASS'} in ${((Date.now() - t0) / 1000).toFixed(0)}s${kept.size ? `, ${todo.filter(([n]) => kept.has(n)).length} kept from the run before` : ''}`)
process.exit(failed ? 1 : 0)
