// One form, whatever way it is edited, answered or printed. Same shape and same answer rules as forms/model.go:
// the page says what is wrong at the question, the service checks again.
export type Kind =
  | 'short' | 'long' | 'email' | 'phone' | 'number' | 'link' | 'one' | 'many' | 'drop' | 'yesno' | 'grid1' | 'gridn'
  | 'scale' | 'stars' | 'date' | 'time' | 'datetime' | 'file' | 'sign' | 'table' | 'section' | 'text' | 'image' | 'break'
export type CellKind = 'text' | 'number' | 'date'
export type Item = {
  id: string; type: Kind; title: string; help?: string; need?: boolean
  opts?: string[]; other?: boolean; rows?: string[]; cols?: string[]; kinds?: CellKind[]
  max?: number; lo?: string; hi?: string; min?: number; maxv?: number; image?: string; alt?: string
}
/** How it is answered: the whole sheet, part by part, or one question at a time. */
export type Way = 'paper' | 'parts' | 'steps'
export type OpenForm = { code: string; title: string; desc: string; look: string; lang: 'vi' | 'en'; way: Way; rev: number; items: Item[] }
export type Form = OpenForm & { id: string; open: boolean; until?: string; created: string; updated: string }
export type FileRef = { id: string; name: string; size: number }
/** A signature before it is sent: lines of x, y pairs, each 0…1 of the width of the box. */
export type Pen = { lines: number[][] }
export type Vals = Record<string, unknown>
export type Answer = { id: string; at: string; vals: Vals }
/** What is wrong with an answer; the sentence is t(`forms.bad_${word}`). */
export type Bad = 'need' | 'low' | 'high' | 'few' | 'many' | 'form' | 'rows' | 'cell' | 'file'

export const GROUPS: [string, Kind[]][] = [
  ['write', ['short', 'long', 'email', 'phone', 'number', 'link']],
  ['choose', ['one', 'many', 'drop', 'yesno', 'grid1', 'gridn']],
  ['rate', ['scale', 'stars', 'date', 'time', 'datetime']],
  ['more', ['table', 'file', 'sign']],
  ['layout', ['section', 'text', 'image', 'break']],
]
export const LAYOUT: ReadonlySet<Kind> = new Set<Kind>(['section', 'text', 'image', 'break'])
export const CHOICE: ReadonlySet<Kind> = new Set<Kind>(['one', 'many', 'drop'])
export const GRID: ReadonlySet<Kind> = new Set<Kind>(['grid1', 'gridn'])
const MAX_TEXT = 500, MAX_LONG = 10000

type T = (key: string, o?: Record<string, unknown>) => string
export const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(36).padStart(2, '0')).join('')
const names = (n: number, key: string, t: T) => Array.from({ length: n }, (_, i) => t(key, { n: i + 1 }))

export function make(type: Kind, t: T): Item {
  const x: Item = { id: newId(), type, title: '' }
  if (CHOICE.has(type)) x.opts = names(2, 'forms.opt_n', t)
  if (GRID.has(type)) { x.rows = names(2, 'forms.row_n', t); x.cols = names(3, 'forms.col_n', t) }
  if (type === 'table') { x.cols = names(3, 'forms.col_n', t); x.kinds = ['text', 'text', 'text']; x.max = 3 }
  if (type === 'scale') x.max = 5
  return x
}

/** Another kind of question, keeping every word already written that the new kind can use. */
export function retype(x: Item, type: Kind, t: T): Item {
  const y = make(type, t)
  return {
    ...y, id: x.id, title: x.title, help: x.help, need: LAYOUT.has(type) ? undefined : x.need,
    ...(y.opts ? { opts: x.opts ?? y.opts, other: type === 'drop' ? undefined : x.other } : {}),
    ...(y.rows ? { rows: x.rows ?? y.rows } : {}),
    ...(y.cols ? { cols: x.cols ?? y.cols } : {}),
    ...(y.kinds ? { kinds: (x.cols ?? y.cols!).map((_, i) => x.kinds?.[i] ?? 'text') } : {}),
  }
}

/** Puts the item before place `to` (counted while it is still in the list). */
export function move(items: Item[], id: string, to: number): Item[] {
  const from = items.findIndex(x => x.id === id)
  if (from < 0) return items
  const out = items.filter(x => x.id !== id)
  out.splice(to > from ? to - 1 : to, 0, items[from])
  return out
}

/** A "Tiêu đề phần" starts a new part; questions before the first one belong to the form itself. */
export function parts(items: Item[]): { title: string; items: Item[] }[] {
  const out: { title: string; items: Item[] }[] = [{ title: '', items: [] }]
  for (const x of items) {
    if (x.type === 'section') out.push({ title: x.title, items: [] })
    if (x.type !== 'break') out[out.length - 1].items.push(x)
  }
  return out.filter(p => p.items.length)
}
export const asks = (items: Item[]) => items.filter(x => !LAYOUT.has(x.type))
export const isPen = (v: unknown): v is Pen => !!v && typeof v === 'object' && Array.isArray((v as Pen).lines)

const day = (s: string) => { const d = new Date(s + 'T00:00:00Z'); return /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(+d) && d.toISOString().startsWith(s) }
const link = (s: string) => { try { const u = new URL(s); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') } catch { return false } }

/** null when the answer can be sent. */
export function check(x: Item, vals: Vals): Bad | null {
  const v = vals[x.id], other = String(vals[x.id + '.other'] ?? '').trim()
  const none = x.need ? 'need' : null
  const size = (n: number, lo: Bad = 'low', hi: Bad = 'high') => x.min != null && n < x.min ? lo : x.maxv != null && n > x.maxv ? hi : null
  if (LAYOUT.has(x.type)) return null
  switch (x.type) {
    case 'number': return v == null ? none : size(v as number)
    case 'scale': case 'stars': return v == null ? none : null
    case 'one': case 'many': {
      const n = ((v as string[]) ?? []).length + (x.other && other ? 1 : 0)
      return !n ? none : x.type === 'many' ? size(n, 'few', 'many') : null
    }
    case 'grid1': case 'gridn': {
      const n = ((v as (string | string[])[]) ?? []).filter(r => r?.length).length
      return !n ? none : x.need && n < x.rows!.length ? 'rows' : null
    }
    case 'table': {
      const rows = ((v as string[][]) ?? []).filter(r => r.some(c => c?.trim()))
      if (!rows.length) return none
      return rows.some(r => r.some((c, i) => { c = (c ?? '').trim(); return c && (x.kinds?.[i] === 'date' ? !day(c) : x.kinds?.[i] === 'number' && !/^-?(0|[1-9]\d*)(\.\d+)?$/.test(c)) })) ? 'cell' : null
    }
    case 'file': return (v as FileRef[])?.length ? null : none
    case 'sign': return (isPen(v) ? v.lines.length : (v as FileRef[])?.length) ? null : none
  }
  const s = String(v ?? '').trim()
  if (!s) return none
  if ([...s].length > (x.type === 'long' ? MAX_LONG : MAX_TEXT)) return 'high'
  if (x.type === 'short' || x.type === 'long') return size([...s].length)
  const ok = x.type === 'email' ? /^[^\s@<>"(),;:]+@[^\s@<>"(),;:]+\.[^\s@<>"(),;:.]+$/.test(s) : x.type === 'phone' ? /^\+?[0-9][0-9 .()-]{6,18}$/.test(s) : x.type === 'link' ? link(s) : true
  return ok ? null : 'form'
}

/** Longer words are cut into pieces of a few sentences, so a long text can go on to the next sheet of paper. */
export function pieces(text: string, most = 600): string[] {
  const out: string[] = []
  for (const line of text.split(/\n+/)) {
    let now = ''
    for (const s of line.match(/[^.!?…]+[.!?…]*\s*|[.!?…]+\s*/g) ?? []) for (const w of s.length > most ? s.match(new RegExp(`[\\s\\S]{1,${most}}`, 'g'))! : [s]) {
      if (now && now.length + w.length > most) { out.push(now.trim()); now = '' }
      now += w
    }
    if (now.trim()) out.push(now.trim())
  }
  return out
}
