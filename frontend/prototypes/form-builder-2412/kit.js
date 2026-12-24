/* Shared by the three form mock-ups: sample form, the 23 building blocks, editing, link, print.
   A variant gives VARIANT = { edit(), view() } and its own CSS. Nothing here talks to a server. */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const icon = n => { const [d, fill] = ICONS[n] ?? ICONS.more; return `<svg class="ui-icon" viewBox="0 0 24 24" width="24" height="24" fill="${fill ? 'currentColor' : 'none'}" stroke="${fill ? 'none' : 'currentColor'}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>` }

const TYPES = {
  short: 'Chữ ngắn', long: 'Đoạn văn', email: 'Email', phone: 'Số điện thoại', number: 'Số', link: 'Link',
  one: 'Chọn một', many: 'Chọn nhiều', drop: 'Danh sách thả', yesno: 'Có hoặc không', grid1: 'Lưới chọn một', gridn: 'Lưới chọn nhiều',
  scale: 'Thang điểm', stars: 'Chấm sao', date: 'Ngày', time: 'Giờ', datetime: 'Ngày và giờ',
  file: 'Tệp đính kèm', sign: 'Chữ ký',
  section: 'Tiêu đề phần', text: 'Đoạn chữ', image: 'Ảnh', break: 'Ngắt trang',
}
const GROUPS = [['Nhập chữ và số', ['short', 'long', 'email', 'phone', 'number', 'link']], ['Lựa chọn', ['one', 'many', 'drop', 'yesno', 'grid1', 'gridn']], ['Chấm điểm và thời gian', ['scale', 'stars', 'date', 'time', 'datetime']], ['Gửi kèm', ['file', 'sign']], ['Trình bày', ['section', 'text', 'image', 'break']]]
const LAYOUT = new Set(['section', 'text', 'image', 'break']), CHOICE = new Set(['one', 'many', 'drop']), GRID = new Set(['grid1', 'gridn'])
const THEMES = ['tron', 'gothic', 'victoria', 'cyberpunk', 'dune', 'neomorphism', 'wuxia', 'gta5', 'mediterranean', 'european', 'asian', 'american', 'african', 'microsoft', 'macos', 'gnome', 'liquidglass', 'goldengate', 'miami', 'retro', 'chill', 'minimalism', 'skeuomorphism', 'glassmorphism', 'webbrutalism', 'neobrutalism', 'y2k', 'frutigeraero', 'flatdesign', 'claymorphism', 'vernacularweb', 'aqua', 'windowsaero', 'youtube', 'atlas', 'noir']
const themeName = t => ({ gta5: 'GTA 5', macos: 'macOS', gnome: 'GNOME', liquidglass: 'Liquid Glass', goldengate: 'Golden Gate' })[t] ?? t[0].toUpperCase() + t.slice(1)

let n = 0
const make = (type, p = {}) => ({ id: 'q' + ++n, type, title: '', help: '', need: false, ...(CHOICE.has(type) ? { opts: ['Lựa chọn 1', 'Lựa chọn 2'] } : {}), ...(GRID.has(type) ? { rows: ['Dòng 1', 'Dòng 2'], cols: ['Cột 1', 'Cột 2', 'Cột 3'] } : {}), ...(type === 'scale' ? { max: 5, lo: '', hi: '' } : {}), ...p })
const S = {
  title: 'Tiệc tất niên nhà mình', desc: 'Điền giúp trước ngày 10/02 để còn kịp đi chợ.',
  items: [
    make('short', { title: 'Tên của bạn', need: true }),
    make('phone', { title: 'Số điện thoại', help: 'Để gọi khi đổi giờ.' }),
    make('one', { title: 'Bạn đến được không?', need: true, opts: ['Có, chắc chắn', 'Có thể, báo lại sau', 'Lần này không đến được'] }),
    make('number', { title: 'Mấy người đi cùng?', min: 0, maxv: 10 }),
    make('section', { title: 'Ăn và chơi', help: 'Phần này không bắt buộc.' }),
    make('many', { title: 'Bạn ăn được món nào?', opts: ['Lẩu', 'Đồ nướng', 'Món chay'], other: true }),
    make('grid1', { title: 'Ăn cay tới đâu?', rows: ['Lẩu', 'Nước chấm'], cols: ['Không', 'Vừa', 'Cay'] }),
    make('scale', { title: 'Muốn hát karaoke tới mức nào?', max: 5, lo: 'Chỉ nghe', hi: 'Giữ micro' }),
    make('section', { title: 'Hẹn giờ và phụ việc', help: '' }),
    make('datetime', { title: 'Mấy giờ bạn tới?' }),
    make('file', { title: 'Ảnh cũ để chiếu trong tiệc', help: 'Ảnh hoặc PDF, tối đa 10 MB mỗi tệp.' }),
    make('long', { title: 'Lời nhắn cho chủ nhà' }),
    make('sign', { title: 'Ký nhận phần việc của bạn' }),
  ],
  sel: 'q3', mode: 'edit', sheet: null, addAt: null, ink: true, step: 0, sent: false, open: true, undo: null,
}
const q = id => S.items.find(x => x.id === id), at = id => S.items.findIndex(x => x.id === id), asks = () => S.items.filter(x => !LAYOUT.has(x.type))
const name = x => x.title || (LAYOUT.has(x.type) ? TYPES[x.type] : 'Câu chưa có tên')
/** Parts of the form: a "Tiêu đề phần" starts a new one. */
const parts = () => { const p = [{ title: S.title, items: [] }]; for (const x of S.items) { if (x.type === 'section') p.push({ title: name(x), items: [] }); p.at(-1).items.push(x) } return p.filter(x => x.items.length) }

/* ── what the person answering sees ── */
const input = (x, type, more = '') => `<input class="f-in" id="a-${x.id}" name="${x.id}" type="${type}" ${more}>`
function field(x) {
  const pick = (kind, label, i, extra = '') => `<label class="f-opt"><input type="${kind}" name="${x.id}" value="${i}"><i></i><span>${esc(label)}</span>${extra}</label>`
  switch (x.type) {
    case 'short': return input(x, 'text')
    case 'long': return `<textarea class="f-in f-area" id="a-${x.id}" name="${x.id}" rows="3"></textarea>`
    case 'email': return input(x, 'email', 'placeholder="ten@vidu.vn" autocomplete="email"')
    case 'phone': return input(x, 'tel', 'placeholder="09…" autocomplete="tel" inputmode="tel"')
    case 'link': return input(x, 'url', 'placeholder="https://"')
    case 'number': return `<div class="f-num"><button type="button" data-do="less" data-arg="${x.id}" aria-label="Bớt một">−</button>${input(x, 'number', `value="${x.min ?? 0}" min="${x.min ?? ''}" max="${x.maxv ?? ''}" inputmode="numeric"`)}<button type="button" data-do="more" data-arg="${x.id}" aria-label="Thêm một">+</button></div>`
    case 'one': case 'many': { const k = x.type === 'one' ? 'radio' : 'checkbox'; return `<div class="f-opts">${x.opts.map((o, i) => pick(k, o, i)).join('')}${x.other ? pick(k, 'Khác', 'other', `<input class="f-in f-other" aria-label="Ghi rõ câu trả lời khác" placeholder="Ghi rõ">`) : ''}</div>` }
    case 'drop': return `<div class="f-sel"><select class="f-in" id="a-${x.id}" name="${x.id}"><option value="">Chọn trong danh sách</option>${x.opts.map(o => `<option>${esc(o)}</option>`).join('')}</select>${icon('chevron-down')}</div>`
    case 'yesno': return `<div class="f-opts f-two">${pick('radio', 'Có', 1)}${pick('radio', 'Không', 0)}</div>`
    case 'grid1': case 'gridn': { const k = x.type === 'grid1' ? 'radio' : 'checkbox'; return `<table class="f-grid"><thead><tr><td></td>${x.cols.map(c => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${x.rows.map((r, i) => `<tr><th scope="row">${esc(r)}</th>${x.cols.map(c => `<td><label class="f-opt f-dot"><input type="${k}" name="${x.id}-${i}" aria-label="${esc(r)}: ${esc(c)}"><i></i></label></td>`).join('')}</tr>`).join('')}</tbody></table>` }
    case 'scale': return `<div class="f-scale"><div>${Array.from({ length: x.max }, (_, i) => `<label class="f-step"><input type="radio" name="${x.id}" value="${i + 1}"><b>${i + 1}</b></label>`).join('')}</div>${x.lo || x.hi ? `<p><span>${esc(x.lo)}</span><span>${esc(x.hi)}</span></p>` : ''}</div>`
    case 'stars': return `<div class="f-stars" role="radiogroup" aria-label="${esc(name(x))}">${[5, 4, 3, 2, 1].map(i => `<label><input type="radio" name="${x.id}" value="${i}" aria-label="${i} sao">${icon('t-stars')}</label>`).join('')}</div>`
    case 'date': return input(x, 'date'); case 'time': return input(x, 'time'); case 'datetime': return input(x, 'datetime-local')
    case 'file': return `<label class="f-file">${icon('t-file')}<span><b>Chọn tệp</b><small data-file="${x.id}">Chưa có tệp nào</small></span><input type="file" name="${x.id}"></label>`
    case 'sign': return `<div class="f-sign"><canvas data-sign="${x.id}" aria-label="Khung ký tên" role="img"></canvas><button type="button" class="ui-btn ui-btn--ghost" data-do="unsign" data-arg="${x.id}">Ký lại</button></div>`
    case 'image': return `<div class="f-img">${icon('t-image')}<span>Ảnh của bạn hiện ở đây</span></div>`
    default: return ''
  }
}
const heading = (x, tag = 'h3') => `<${tag} class="f-title" data-claim="${x.id}"><span data-bind="${x.id}">${esc(name(x))}</span>${x.need ? '<em title="Câu bắt buộc" aria-label="bắt buộc">*</em>' : ''}</${tag}>`
function block(x, tag) {
  if (x.type === 'break') return `<div class="f-break"><span>Trang mới khi in</span></div>`
  if (x.type === 'section') return `<header class="f-section" data-claim="${x.id}"><h2 class="ui-h2">${esc(name(x))}</h2>${x.help ? `<p>${esc(x.help)}</p>` : ''}</header>`
  if (x.type === 'text') return `<p class="f-text">${esc(x.title || 'Đoạn chữ giới thiệu')}</p>`
  return `<div class="f-q" id="v-${x.id}" data-q="${x.id}">${heading(x, tag)}${x.help ? `<p class="f-help">${esc(x.help)}</p>` : ''}<div data-ev="${x.id}">${field(x)}</div><p class="f-err" role="alert"></p></div>`
}
const thanks = () => `<div class="f-done"><span class="f-done-ic">${icon('check')}</span><h2 class="ui-h1">Đã nhận, cảm ơn bạn</h2><p>Câu trả lời đã tới chủ nhà. Bạn có thể đóng trang này.</p><button class="ui-btn ui-btn--soft" data-do="again">Xem lại form mẫu</button></div>`
/** Marks what is missing and goes to the first one. Returns true when all is well. */
function check(ids) {
  let first
  for (const x of S.items) { if (!ids.includes(x.id) || !x.need) continue
    const el = $(`#v-${x.id}`), f = $$('input,textarea,select', el), ok = f.some(i => /radio|checkbox/.test(i.type) ? i.checked : i.type === 'file' ? i.files.length : i.value.trim())
    el.classList.toggle('bad', !ok); $('.f-err', el).textContent = ok ? '' : CHOICE.has(x.type) ? 'Chọn một câu trả lời rồi mới gửi được.' : 'Điền câu này rồi mới gửi được.'
    if (!ok) first ??= el }
  if (first) { first.scrollIntoView({ block: 'center', behavior: 'smooth' }); $('input,textarea,select', first)?.focus({ preventScroll: true }) }
  return !first
}

/* ── editing one block: small pieces, each variant puts them where it wants ── */
const E = {
  title: x => `<label class="e-l"><span>${LAYOUT.has(x.type) ? 'Nội dung' : 'Câu hỏi'}</span><textarea class="f-in e-title" id="t-${x.id}" rows="1" data-set="title" data-id="${x.id}" placeholder="${LAYOUT.has(x.type) ? 'Viết ở đây' : 'Bạn muốn hỏi gì?'}">${esc(x.title)}</textarea></label>`,
  help: x => x.type === 'text' || x.type === 'break' ? '' : `<label class="e-l"><span>Dòng giải thích</span><input class="f-in" id="h-${x.id}" data-set="help" data-id="${x.id}" value="${esc(x.help)}" placeholder="Không bắt buộc"></label>`,
  type: x => `<button type="button" class="e-type" data-do="type" data-arg="${x.id}" aria-label="Loại câu: ${TYPES[x.type]}. Đổi loại">${icon('t-' + x.type)}<span>${TYPES[x.type]}</span>${icon('chevron-down')}</button>`,
  list: (x, key, label, one) => `<fieldset class="e-list"><legend>${label}</legend>${x[key].map((o, i) => `<div class="e-row"><i class="e-mark ${x.type === 'many' || x.type === 'gridn' ? 'sq' : ''}">${x.type === 'drop' ? i + 1 : ''}</i><input class="f-in" id="${key}${i}-${x.id}" data-list="${key}" data-i="${i}" data-id="${x.id}" value="${esc(o)}" aria-label="${one} ${i + 1}"><button type="button" class="ui-icon-btn ui-icon-btn--md ui-icon-btn--plain" data-do="opt-del" data-arg="${x.id}|${key}|${i}" aria-label="Bỏ ${esc(o)}" ${x[key].length < 2 ? 'disabled' : ''}>${icon('close')}</button></div>`).join('')}<div class="e-adds"><button type="button" class="ui-btn ui-btn--ghost" data-do="opt-add" data-arg="${x.id}|${key}|${one}">${icon('plus')}Thêm ${one.toLowerCase()}</button>${key === 'opts' && x.type !== 'drop' ? E.sw(x, 'other', 'Có ô "Khác"') : ''}</div></fieldset>`,
  body: x => CHOICE.has(x.type) ? E.list(x, 'opts', 'Các lựa chọn', 'Lựa chọn') : GRID.has(x.type) ? `<div class="e-two">${E.list(x, 'rows', 'Các dòng', 'Dòng')}${E.list(x, 'cols', 'Các cột', 'Cột')}</div>`
    : x.type === 'scale' ? `<div class="e-three"><label class="e-l"><span>Điểm cao nhất</span><input class="f-in" type="number" min="3" max="10" id="m-${x.id}" data-set="max" data-redraw data-id="${x.id}" value="${x.max}"></label><label class="e-l"><span>Chữ ở điểm 1</span><input class="f-in" id="lo-${x.id}" data-set="lo" data-id="${x.id}" value="${esc(x.lo)}"></label><label class="e-l"><span>Chữ ở điểm ${x.max}</span><input class="f-in" id="hi-${x.id}" data-set="hi" data-id="${x.id}" value="${esc(x.hi)}"></label></div>`
    : x.type === 'number' ? `<div class="e-two"><label class="e-l"><span>Nhỏ nhất</span><input class="f-in" type="number" id="mn-${x.id}" data-set="min" data-id="${x.id}" value="${x.min ?? ''}"></label><label class="e-l"><span>Lớn nhất</span><input class="f-in" type="number" id="mx-${x.id}" data-set="maxv" data-id="${x.id}" value="${x.maxv ?? ''}"></label></div>`
    : x.type === 'file' ? `<p class="e-note">Nhận ảnh, PDF và tệp văn phòng, tối đa 10 MB mỗi tệp. Chỉ chủ nhà tải về được.</p>` : '',
  sw: (x, key, label) => `<label class="e-sw"><input type="checkbox" role="switch" data-flag="${key}" data-id="${x.id}" ${x[key] ? 'checked' : ''}><i></i><span>${label}</span></label>`,
  need: x => LAYOUT.has(x.type) ? '' : E.sw(x, 'need', 'Bắt buộc'),
  acts: x => { const i = at(x.id), b = (d, ic, l, off) => `<button type="button" class="ui-icon-btn ui-icon-btn--md ui-icon-btn--plain" data-do="${d}" data-arg="${x.id}" aria-label="${l}" title="${l}" ${off ? 'disabled' : ''}>${icon(ic)}</button>`; return `<div class="e-acts">${b('up', 'chevron-up', 'Đưa lên', !i)}${b('down', 'chevron-down', 'Đưa xuống', i === S.items.length - 1)}${b('dup', 'copy', 'Nhân đôi')}${b('del', 'trash', 'Xóa')}</div>` },
}
const kinds = (act = 'add') => GROUPS.map(([g, l]) => `<section class="k-group"><h3>${g}</h3><div>${l.map(t => `<button type="button" class="k-item" data-do="${act}" data-arg="${t}" ${act === 'add' ? `draggable="true" data-new="${t}"` : ''}>${icon('t-' + t)}<span>${TYPES[t]}</span></button>`).join('')}</div></section>`).join('')

/* ── printed page: real A4 sheets, a question never cut in two ── */
function printed(x) {
  const line = k => `<div class="p-lines">${'<i></i>'.repeat(k)}</div>`, opt = (o, sq, tail = '') => `<span class="p-opt"><i class="${sq ? 'sq' : ''}"></i>${esc(o)}${tail}</span>`
  if (x.type === 'section') return `<div class="p-q p-sec"><h2 class="ui-h2">${esc(name(x))}</h2>${x.help ? `<p>${esc(x.help)}</p>` : ''}</div>`
  if (x.type === 'text') return `<p class="p-q">${esc(x.title || 'Đoạn chữ giới thiệu')}</p>`
  if (x.type === 'break') return '<div class="p-q p-break"></div>'
  const a = { short: () => line(1), link: () => line(1), email: () => line(1), phone: () => line(1), number: () => '<div class="p-lines p-half"><i></i></div>', long: () => line(4),
    one: () => `<div class="p-opts">${x.opts.map(o => opt(o)).join('')}${x.other ? opt('Khác', 0, '<u></u>') : ''}</div>`, many: () => `<div class="p-opts">${x.opts.map(o => opt(o, 1)).join('')}${x.other ? opt('Khác', 1, '<u></u>') : ''}</div>`,
    drop: () => `<div class="p-opts">${x.opts.map(o => opt(o)).join('')}</div>`, yesno: () => `<div class="p-opts">${opt('Có')}${opt('Không')}</div>`,
    scale: () => `<div class="p-opts p-scale">${x.lo ? `<span>${esc(x.lo)}</span>` : ''}${Array.from({ length: x.max }, (_, i) => `<b>${i + 1}</b>`).join('')}${x.hi ? `<span>${esc(x.hi)}</span>` : ''}</div>`,
    stars: () => `<div class="p-opts p-stars">${icon('t-stars').repeat(5)}</div>`, date: () => '<div class="p-date">Ngày <u></u> tháng <u></u> năm <u class="w"></u></div>', time: () => '<div class="p-date"><u></u> giờ <u></u> phút</div>', datetime: () => '<div class="p-date"><u></u> giờ <u></u>, ngày <u></u> tháng <u></u> năm <u class="w"></u></div>',
    file: () => '<p class="p-note">Kẹp ảnh hoặc giấy tờ vào sau tờ này.</p>', sign: () => '<div class="p-sign"></div>', image: () => `<div class="f-img">${icon('t-image')}</div>` }
  const g = GRID.has(x.type) ? `<table class="p-grid"><tr><td></td>${x.cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr>${x.rows.map(r => `<tr><th>${esc(r)}</th>${x.cols.map(() => `<td><i class="${x.type === 'gridn' ? 'sq' : ''}"></i></td>`).join('')}</tr>`).join('')}</table>` : a[x.type]()
  return `<div class="p-q"><h3>${esc(name(x))}${x.need ? ' *' : ''}</h3>${x.help ? `<p class="p-help">${esc(x.help)}</p>` : ''}${g}</div>`
}
const printView = () => `<div class="p-view"><div class="p-tools"><div class="ui-seg" role="group" aria-label="Kiểu in"><button class="ui-seg-btn" data-do="ink" data-arg="1" aria-pressed="${S.ink}"><span>Tiết kiệm mực</span></button><button class="ui-seg-btn" data-do="ink" data-arg="" aria-pressed="${!S.ink}"><span>Giữ màu</span></button></div><button class="ui-btn ui-btn--solid" data-do="pdf">${icon('download')}Tải PDF</button></div><div class="p-pages" ${S.ink ? 'data-ink' : ''}></div></div>`
function paginate() {
  const box = $('.p-pages'); if (!box) return
  box.innerHTML = ''
  const page = first => { const p = document.createElement('div'); p.className = 'p-page'; p.innerHTML = `<div class="p-sheet dlg"><b class="crest hub-crest"></b>${first ? `<header><h1 class="ui-h1">${esc(S.title)}</h1><p>${esc(S.desc)}</p></header>` : ''}<div class="p-body"></div><footer>Trang</footer></div>`; box.append(p); return $('.p-body', p) }
  let body = page(true)
  for (const x of S.items) { const t = document.createElement('div'); t.innerHTML = printed(x); const el = t.firstChild; body.append(el)
    if (body.scrollHeight > body.clientHeight + 1 || (x.type === 'break' && body.childElementCount > 1)) { el.remove()
      const last = body.lastElementChild; body = page(false); if (last?.classList.contains('p-sec')) body.append(last); if (x.type !== 'break') body.append(el) } }
  $$('.p-page', box).forEach((p, i, all) => { $('footer', p).textContent = `Trang ${i + 1} trên ${all.length}` })
  const fit = () => box.style.setProperty('--z', Math.min(1, (box.clientWidth) / 794)); fit(); onresize = fit
}

/* ── frame around every variant ── */
const seg = [['edit', 'edit', 'Soạn'], ['view', 'eye', 'Xem thử'], ['print', 'print', 'Bản in']]
const look = () => document.documentElement.dataset.theme ?? 'tron'
const top_ = () => `<header class="room-bar"><span class="room-name">Ghi chú</span><nav class="room-tabs" aria-label="Các trang của Ghi chú"><a class="room-tab" href="#">Ghi nhanh</a><a class="room-tab" href="#" aria-current="page">Biểu mẫu</a></nav></header>`
const bar = () => `<div class="b-top"><div class="b-name"><input id="form-title" class="b-title ui-h2" data-form="title" value="${esc(S.title)}" aria-label="Tên biểu mẫu"><span class="b-saved" role="status">${icon('check')}<span>Đã tự lưu</span></span></div>
  <div class="ui-seg b-seg" role="group" aria-label="Chế độ xem">${seg.map(([m, ic, l]) => `<button class="ui-seg-btn" data-do="mode" data-arg="${m}" aria-pressed="${S.mode === m}">${icon(ic)}<span>${l}</span></button>`).join('')}</div>
  <div class="b-act"><button class="b-look set-theme" data-look="${look()}" data-do="sheet" data-arg="look" aria-label="Giao diện của form: ${themeName(look())}"><i></i><span>${themeName(look())}</span></button><button class="ui-btn ui-btn--solid" data-do="sheet" data-arg="link">${icon('link')}Lấy link</button></div></div>`
const SHEETS = {
  look: () => `<div class="ui-sheet theme-sheet" role="dialog" aria-modal="true" aria-label="Giao diện của form"><h2 class="app-sheet-title">Giao diện của form</h2><div class="set-themes">${THEMES.map(t => `<button class="set-theme" data-look="${t}" data-do="look" data-arg="${t}" aria-pressed="${t === look()}"><i></i><span>${themeName(t)}</span></button>`).join('')}</div><button class="ui-sheet-cancel" data-do="close">Đóng</button></div>`,
  add: () => `<div class="ui-sheet k-sheet" role="dialog" aria-modal="true" aria-label="Thêm vào form"><h2 class="app-sheet-title">Thêm vào form</h2>${kinds()}<button class="ui-sheet-cancel" data-do="close">Đóng</button></div>`,
  type: () => `<div class="ui-sheet k-sheet" role="dialog" aria-modal="true" aria-label="Đổi loại câu"><h2 class="app-sheet-title">Đổi loại câu</h2>${kinds('retype')}<button class="ui-sheet-cancel" data-do="close">Đóng</button></div>`,
  props: () => { const x = q(S.sel); return x ? `<div class="ui-sheet e-sheet" role="dialog" aria-modal="true" aria-label="Sửa câu">${VARIANT.props(x)}<button class="ui-sheet-cancel" data-do="close">Xong</button></div>` : '' },
  link: () => `<div class="ui-sheet l-sheet" role="dialog" aria-modal="true" aria-label="Link trả lời"><h2 class="app-sheet-title">Link trả lời</h2><div class="l-box"><p class="l-url">music.giatbh.io.vn/f/<b>mẫu</b></p><button class="ui-btn ui-btn--solid" data-do="toast" data-arg="Bản mẫu: link thật có sau khi làm xong">${icon('copy')}Chép link</button></div><label class="e-sw"><input type="checkbox" role="switch" data-open ${S.open ? 'checked' : ''}><i></i><span>${S.open ? 'Đang nhận câu trả lời' : 'Đã đóng, người mở link thấy lời báo'}</span></label><label class="e-l"><span>Tự đóng vào ngày</span><input class="f-in" type="date"></label><p class="e-note">Ai có link cũng trả lời được, không cần đăng nhập. Chỉ chủ nhà xem được câu trả lời.</p><button class="ui-sheet-cancel" data-do="close">Đóng</button></div>`,
}
function render() {
  const keep = $$('[data-keep]').map(e => [e.dataset.keep, e.scrollTop, e.scrollLeft]), main = $('.app-main')?.scrollTop, f = document.activeElement?.id, caret = document.activeElement?.selectionStart
  $('#root').innerHTML = `<div class="app-shell" data-home data-mode="${S.mode}">${S.mode === 'view' && S.full ? '' : (VARIANT.top ?? top_)()}<main class="app-main"><div class="fb">${(VARIANT.bar ?? bar)()}${S.mode === 'edit' ? VARIANT.edit() : S.mode === 'print' ? printView() : S.sent ? `<div class="f-sheet dlg"><b class="crest hub-crest"></b>${thanks()}</div>` : `<form class="v-form" novalidate>${VARIANT.view()}</form>`}</div></main></div>${S.sheet ? `<div class="ui-scrim" data-do="close"></div>${SHEETS[S.sheet]()}` : ''}`
  if (main) $('.app-main').scrollTop = main
  keep.forEach(([k, t, l]) => { const e = $(`[data-keep="${k}"]`); if (e) { e.scrollTop = t; e.scrollLeft = l } })
  if (f && document.getElementById(f)) { const e = document.getElementById(f); e.focus({ preventScroll: true }); try { e.setSelectionRange(caret, caret) } catch { /* not a text field */ } }
  $$('.e-title').forEach(grow); $$('canvas[data-sign]').forEach(pen); if (S.mode === 'print') { paginate(); requestAnimationFrame(() => document.fonts.ready.then(paginate)) }   /* again once the fonts of the theme are in: their words are taller */
  VARIANT.after?.()
}
const grow = e => { e.style.height = 'auto'; e.style.height = e.scrollHeight + 'px' }
let tt
function toast(text, undo) {
  $('.toast')?.remove(); clearTimeout(tt)
  document.body.insertAdjacentHTML('beforeend', `<div class="toast" role="status"><span>${esc(text)}</span>${undo ? '<button class="ui-btn ui-btn--ghost" data-do="undo">Hoàn tác</button>' : ''}</div>`); tt = setTimeout(() => $('.toast')?.remove(), 6000)
}
function pen(c) {
  const r = c.getBoundingClientRect(); if (!r.width) return; c.width = r.width * 2; c.height = r.height * 2
  const g = c.getContext('2d'); g.scale(2, 2); g.lineWidth = 2.4; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = getComputedStyle(c).color
  const p = e => { const b = c.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top] }
  c.onpointerdown = e => { c.setPointerCapture(e.pointerId); g.beginPath(); g.moveTo(...p(e)); c.onpointermove = m => { g.lineTo(...p(m)); g.stroke() } }
  c.onpointerup = c.onpointercancel = () => { c.onpointermove = null }
}
const moveTo = (id, i) => { const from = at(id), [x] = S.items.splice(from, 1); S.items.splice(i > from ? i - 1 : i, 0, x) }
const DO = {
  mode: m => { S.mode = m; S.sent = false; S.step = 0; S.sheet = null; render(); $('.app-main').scrollTop = 0 },
  sel: id => { S.sel = id; if (VARIANT.sheetOnPhone && innerWidth < 900) S.sheet = 'props'; render(); VARIANT.shown?.(id) },
  sheet: s => { S.sheet = s; render(); $('.ui-sheet button')?.focus() }, close: () => { S.sheet = null; S.addAt = null; render() },
  look: t => { if (t === 'tron') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = t; const u = new URL(location); u.searchParams.set('look', t); history.replaceState(0, '', u); render() },
  addat: i => { S.addAt = +i; S.sheet = 'add'; render() },
  add: t => { const x = make(t), i = S.addAt ?? (S.sel && at(S.sel) >= 0 ? at(S.sel) + 1 : S.items.length); S.items.splice(i, 0, x); S.sel = x.id; S.addAt = null; S.sheet = null; render(); if (VARIANT.sheetOnPhone && innerWidth < 900) { S.sheet = 'props'; render() } $(`#t-${x.id}`)?.focus(); $(`[data-id-of="${x.id}"]`)?.scrollIntoView({ block: 'nearest' }) },
  type: id => { S.sel = id; S.sheet = 'type'; render() }, retype: t => { const x = q(S.sel), y = make(t); Object.assign(x, { ...y, id: x.id, title: x.title, help: x.help, need: x.need, opts: x.opts ?? y.opts, rows: x.rows ?? y.rows, cols: x.cols ?? y.cols }); S.sheet = VARIANT.sheetOnPhone && innerWidth < 900 ? 'props' : null; render() },
  up: id => { const i = at(id); if (i) moveTo(id, i - 1); render() }, down: id => { moveTo(id, at(id) + 2); render() },
  dup: id => { const x = q(id), y = { ...structuredClone(x), id: 'q' + ++n }; S.items.splice(at(id) + 1, 0, y); S.sel = y.id; render() },
  del: id => { const i = at(id), [x] = S.items.splice(i, 1); S.undo = [i, x]; S.sel = S.items[Math.min(i, S.items.length - 1)]?.id; S.sheet = null; render(); toast(`Đã xóa "${name(x)}"`, true) },
  undo: () => { if (S.undo) { S.items.splice(S.undo[0], 0, S.undo[1]); S.sel = S.undo[1].id; S.undo = null; render() } $('.toast')?.remove() },
  'opt-add': a => { const [id, k, one] = a.split('|'), x = q(id); x[k].push(`${one} ${x[k].length + 1}`); render(); const e = $(`#${k}${x[k].length - 1}-${id}`); e?.focus(); e?.select() },
  'opt-del': a => { const [id, k, i] = a.split('|'); q(id)[k].splice(i, 1); render() },
  ink: v => { S.ink = !!v; render() }, pdf: () => toast('Bản mẫu: bản thật sẽ tải tệp PDF về máy'), toast: t => toast(t),
  less: id => $(`#a-${id}`).stepDown(), more: id => $(`#a-${id}`).stepUp(), unsign: id => { const c = $(`canvas[data-sign="${id}"]`); c.getContext('2d').clearRect(0, 0, c.width, c.height) },
  send: () => { if (check(asks().map(x => x.id))) { S.sent = true; render(); $('.app-main').scrollTop = 0 } }, again: () => { S.sent = false; S.step = 0; render() },
}
document.addEventListener('click', e => { const b = e.target.closest('[data-do]'); if (e.target.closest('a[href="#"]')) e.preventDefault(); if (!b || b.disabled) return; e.preventDefault(); (VARIANT.do?.[b.dataset.do] ?? DO[b.dataset.do])(b.dataset.arg) })
document.addEventListener('submit', e => e.preventDefault())
document.addEventListener('keydown', e => { if (e.key === 'Escape' && S.sheet) DO.close() })
document.addEventListener('input', e => {
  const t = e.target, x = t.dataset.id && q(t.dataset.id)
  if (t.dataset.form) { S[t.dataset.form] = t.value; $$(`[data-bindform="${t.dataset.form}"]`).forEach(b => { b.textContent = t.value }) }
  if (x && t.dataset.set) { const num = t.type === 'number'; x[t.dataset.set] = num ? (t.value === '' ? undefined : +t.value) : t.value; if (t.dataset.redraw) { x.max = Math.min(10, Math.max(3, x.max || 5)); render() } if (t.dataset.set === 'title') { $$(`[data-bind="${x.id}"]`).forEach(b => { b.textContent = name(x) }); if (t.tagName === 'TEXTAREA') grow(t) } VARIANT.typed?.(x) }
  if (x && t.dataset.list) { x[t.dataset.list][t.dataset.i] = t.value; VARIANT.typed?.(x) }
  if (t.type === 'file') $(`[data-file="${t.name}"]`).textContent = t.files[0]?.name ?? 'Chưa có tệp nào'
  if (t.classList.contains('f-other')) $('input', t.closest('.f-opt')).checked = true
  const bad = t.closest('.f-q.bad'); if (bad) { bad.classList.remove('bad'); $('.f-err', bad).textContent = '' }
})
document.addEventListener('change', e => { const t = e.target; if (t.dataset.flag) { q(t.dataset.id)[t.dataset.flag] = t.checked; render() } if ('open' in t.dataset) { S.open = t.checked; render() } })
/* drag with the mouse; on a phone the arrows do it */
let drag
const clearDrop = () => $$('.drop-a,.drop-b').forEach(e => e.classList.remove('drop-a', 'drop-b'))
document.addEventListener('dragstart', e => { const h = e.target.closest?.('[data-drag],[data-new]'); if (!h) return; drag = h.dataset.new ? { type: h.dataset.new } : { id: h.dataset.drag }; e.dataTransfer.effectAllowed = 'copyMove'; e.dataTransfer.setData('text/plain', '') })
const side = (el, e) => { const r = el.getBoundingClientRect(); return el.closest('[data-flow="x"]') && innerWidth < 900 ? e.clientX > r.left + r.width / 2 : e.clientY > r.top + r.height / 2 }
document.addEventListener('dragover', e => { const o = drag && e.target.closest?.('[data-id-of]'); if (!o) return; e.preventDefault(); clearDrop(); o.classList.add(side(o, e) ? 'drop-b' : 'drop-a') })
document.addEventListener('drop', e => { const o = drag && e.target.closest?.('[data-id-of]'); clearDrop(); if (!o) return; e.preventDefault(); const i = at(o.dataset.idOf) + (side(o, e) ? 1 : 0); if (drag.type) { S.addAt = i; DO.add(drag.type) } else { moveTo(drag.id, i); S.sel = drag.id; render() } })
document.addEventListener('dragend', () => { drag = null; clearDrop() })

{ const p = new URLSearchParams(location.search), t = { dark: 'tron', light: 'victoria', warm: 'gothic' }[p.get('theme')] ?? p.get('look'); if (t && t !== 'tron' && THEMES.includes(t)) document.documentElement.dataset.theme = t; if (['view', 'print'].includes(p.get('mode'))) S.mode = p.get('mode') }
