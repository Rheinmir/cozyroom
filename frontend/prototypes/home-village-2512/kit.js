// Shared by the three variants: the doors (same as src/shell/rooms.ts), the three looks, and what a card is made of.
const LOOKS = { tron: ['Tron', '', 'night'], european: ['Châu Âu', 'european', 'day'], dune: ['Dune', 'dune', 'dune'] }
const asked = new URLSearchParams(location.search).get('theme')
let look = { dark: 'tron', light: 'european', warm: 'dune' }[asked] ?? (LOOKS[asked] ? asked : 'european')
const HUB = '../../src/pages/hub/'
// box: where the building stands in the picture; sign: where its name hangs (shares of the picture)
const PLACES = [
  { key: 'nook', name: 'Nook', has: 'Nhạc, phim, sách, truyện', hint: 'Góc thư giãn', box: [.12, .075, .42, .44], sign: [.335, .20], doors: [['music', 'Nhạc', '/music', 'hub-music'], ['films', 'Phim', '/video', 'hub-films'], ['books', 'Sách', '/read/books', 'hub-books'], ['comics', 'Truyện', '/read/comics', 'hub-comics']] },
  { key: 'window', name: 'Window', has: 'Báo, GitHub, arXiv', hint: 'Cửa sổ nhìn ra ngoài', box: [.535, .10, .37, .41], sign: [.735, .315], doors: [['news', 'Nhật Báo', '/explore/news', 'hub-paper'], ['github', 'GitHub', '/explore/trending', 'hub-films'], ['arxiv', 'arXiv', '/explore/arxiv', 'hub-books'], ['top', 'Top 10', '/explore/top', 'hub-comics']] },
  { key: 'desk', name: 'Desk', has: 'Ghi chú, form, AI', hint: 'Bàn làm việc', box: [.11, .50, .28, .30], sign: [.245, .545], doors: [['notes', 'Ghi chú', '/notes', 'hub-notes'], ['forms', 'Form', '/notes/forms', 'hub-books'], ['ai', 'Trợ lý AI', '/ai', 'hub-ai']] },
  { key: 'cabinet', name: 'Cabinet', has: 'Hệ thống', hint: 'Tủ kỹ thuật', box: [.64, .46, .28, .30], sign: [.80, .50], doors: [['system', 'Hệ thống', '/system/tools', 'hub-system']] },
]
const el = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild }
const COVERS = [['#274c77', '#f2c078'], ['#8c2f39', '#f4d6cc'], ['#2f5d50', '#e0d3b8'], ['#533a71', '#f0a6ca']]
const art = k => k === 'music' ? `<span class="hub-covers" data-n="4">${COVERS.map(([c, d]) => `<i style="--c:${c};--d:${d}"></i>`).join('')}</span>`
  : k === 'books' ? `<span class="hub-shelf">${'<i></i>'.repeat(11)}</span>`
  : k === 'films' ? `<img class="hub-pic" src="img/films.svg" alt="Màn chiếu phim">`
  : `<img class="hub-pic" src="${HUB}${k === 'news' ? 'paper' : k}.svg" alt="Tranh minh họa">`
const card = (p, [k, name, to, wears], i) => `<a class="home-tile ${wears} door-${k}" href="${to}" data-ev="${p.key}" style="--i:${i}"><i class="hub-crest" aria-hidden="true"></i><span class="hub-art">${art(k)}</span><span class="hub-name">${name}</span></a>`
const cards = p => `<div class="cards" data-n="${p.doors.length}">${p.doors.map((d, i) => card(p, d, i)).join('')}</div>`
const plate = p => `<span class="plate"><b>${p.name}</b><small>${p.has}</small></span>`
const PIC = 'Ngôi làng Cozy Room nhìn từ trên cao'
/** A square of the picture around one building. `grow`: how much of what is around it comes along. */
const crop = (p, grow = 1.12) => { const [x, y, w, h] = p.box, s = Math.max(w, h) * grow, l = x + w / 2 - s / 2, t = y + h / 2 - s / 2; return `<span class="crop"><img data-pic src="img/day.webp" alt="${p.name}" style="width:${100 / s}%;left:${-l / s * 100}%;top:${-t / s * 100}%"></span>` }
const top_ = () => `<header class="top"><h1>Chào buổi sáng</h1><div class="looks" role="group" aria-label="Xem thử với giao diện">${Object.entries(LOOKS).map(([k, [n]]) => `<button type="button" data-look="${k}">${n}</button>`).join('')}</div></header>`
function wear(k) {
  look = k; const [, theme, pic] = LOOKS[k], r = document.documentElement
  if (theme) r.dataset.theme = theme; else delete r.dataset.theme
  document.querySelectorAll('[data-pic]').forEach(i => { i.src = `img/${pic}.webp` })
  document.querySelectorAll('[data-look]').forEach(b => b.setAttribute('aria-pressed', b.dataset.look === k))
}
/** Draws the page, then the looks' switch and the family's own covers when the app's server is there. */
function start(html) {
  document.body.innerHTML = `<div class="app-shell" data-home>${html}</div>`
  document.querySelectorAll('[data-look]').forEach(b => { b.onclick = () => wear(b.dataset.look) }); wear(look)
  if (location.protocol === 'file:') document.querySelectorAll('a[href^="/"]').forEach(a => a.addEventListener('click', e => e.preventDefault()))
  else fetch('/api/v1/stats/plays?days=90').then(r => r.json()).then(d => { const c = [...new Set((d.top ?? []).map(p => p.cover_url).filter(Boolean))].slice(0, 4); if (c.length === 4) document.querySelectorAll('.hub-covers').forEach(e => e.replaceChildren(...c.map(s => { const i = new Image(); i.src = s; i.alt = 'Bìa album'; const b = document.createElement('i'); b.append(i); return b }))) }).catch(() => {})
}
