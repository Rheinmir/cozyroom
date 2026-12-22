import { fold, isJunkTitle } from './text'

// A–Z sections for the long lists (Tracks, Artists, Albums) and the buckets of the right-edge scrubber.
// Vietnamese letters fold to their base letter (Đ → D, Ấ → A); Chinese and Japanese names get their own
// sections at the end (no pinyin in the API), then "#" for digits, symbols and junk ids.

export const ORDER = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ', '中', '日', '#']
const RANK = new Map(ORDER.map((s, i) => [s, i]))
export const rankOf = (sec: string) => RANK.get(sec) ?? ORDER.length

export function sectionOf(raw?: string | null): string {
  const s = (raw || '').trim()
  if (!s || isJunkTitle(s)) return '#'
  if (/[\u3040-\u30ff]/.test(s)) return '日'
  const c = [...fold(s).replace(/^[^\p{L}\p{N}]+/u, '')][0] || '#'
  if (/[\u4e00-\u9fff]/.test(c)) return '中'
  if (/[a-z]/.test(c)) return c.toUpperCase()
  return '#'
}

/** 11 scrubber buckets of ≥ 44 px each (26 letters at 44 px would not fit a phone). */
export const BUCKETS: { label: string; secs: string[] }[] = [
  ['A–C', 'ABC'], ['D–F', 'DEF'], ['G–I', 'GHI'], ['J–L', 'JKL'], ['M–O', 'MNO'], ['P–R', 'PQR'], ['S–U', 'STU'], ['V–Z', 'VWXYZ'],
  ['中', '中'], ['日', '日'], ['#', '#'],
].map(([label, secs]) => ({ label, secs: [...secs] }))

// leading quotes, #, brackets do not decide the order
const LEAD = /^[^\p{L}\p{N}]+/u
const collator = new Intl.Collator('vi', { sensitivity: 'base', numeric: true })

/**
 * Groups items into A–Z sections in ORDER and sorts inside each section by the folded key.
 * Returns the flat list with a header before each section (`{ sec }`) and the sections present.
 */
export function sectioned<T>(items: T[], keyOf: (x: T) => string, tieOf?: (x: T) => string) {
  const keyed = items.map(x => { const k = (keyOf(x) || '').trim(); return { x, k: fold(k).replace(LEAD, ''), sec: sectionOf(k), tie: tieOf ? fold((tieOf(x) || '').trim()) : '' } })
  keyed.sort((a, b) => rankOf(a.sec) - rankOf(b.sec) || collator.compare(a.k, b.k) || collator.compare(a.tie, b.tie))
  const rows: ({ sec: string } | { item: T; i: number })[] = []
  const secs: string[] = []
  let last = ''
  keyed.forEach(({ x, sec }, i) => {
    if (sec !== last) { rows.push({ sec }); secs.push(sec); last = sec }
    rows.push({ item: x, i })
  })
  return { rows, secs, ordered: keyed.map(k => k.x) }
}
