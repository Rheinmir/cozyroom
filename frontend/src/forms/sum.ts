import type { Answer, Item, Vals } from './model'

export type Bar = { key: string; n: number }
const list = (v: unknown): string[] => Array.isArray(v) ? v as string[] : v == null || v === '' ? [] : [String(v)]
export const answered = (x: Item, all: Answer[]) => all.filter(a => a.vals[x.id] != null && (!Array.isArray(a.vals[x.id]) || (a.vals[x.id] as unknown[]).length) || a.vals[`${x.id}.other`])

/** How often each choice was taken, in the order of the form. '' stands for "Khác"; a choice since removed from the form is kept at the end. */
export function bars(x: Item, all: Answer[]): Bar[] {
  const keys = x.type === 'yesno' ? ['yes', 'no'] : x.type === 'stars' ? ['5', '4', '3', '2', '1'] : x.type === 'scale' ? Array.from({ length: x.max || 5 }, (_, i) => String(i + 1)) : [...new Set(x.opts)]
  const n = new Map(keys.map(k => [k, 0]))
  let other = 0
  for (const a of all) { for (const v of list(a.vals[x.id])) n.set(v, (n.get(v) ?? 0) + 1); if (a.vals[`${x.id}.other`]) other++ }
  return [...[...n].map(([key, c]) => ({ key, n: c })), ...(x.other || other ? [{ key: '', n: other }] : [])]
}
/** For a number, a scale or stars. */
export function numbers(x: Item, all: Answer[]) {
  const v = all.map(a => a.vals[x.id]).filter((n): n is number => typeof n === 'number')
  const sum = v.reduce((a, b) => a + b, 0)
  return v.length ? { n: v.length, sum, mean: sum / v.length, min: Math.min(...v), max: Math.max(...v) } : null
}
/** Counts per row and column of a grid. */
export function cells(x: Item, all: Answer[]): number[][] {
  return x.rows!.map((_, i) => x.cols!.map(c => all.filter(a => { const r = (a.vals[x.id] as (string | string[])[] | undefined)?.[i]; return Array.isArray(r) ? r.includes(c) : r === c }).length))
}

/** One cell of a table to fill in: its date is written the way the form's language writes it. */
export const cell = (x: Item, col: number, v: string | undefined, lang: string) => x.kinds?.[col] === 'date' && /^\d{4}-\d\d-\d\d$/.test(v ?? '') ? new Date(`${v}T00:00`).toLocaleDateString(lang === 'en' ? 'en-GB' : 'vi') : v

/** An answer in plain words, one per line. */
export function words(x: Item, vals: Vals, t: (k: string, o?: Record<string, unknown>) => string, lang: string): string[] {
  const v = vals[x.id], other = vals[`${x.id}.other`]
  const day = (s: string) => new Date(`${s}T00:00`).toLocaleDateString(lang === 'en' ? 'en-GB' : 'vi', { weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric' })
  if (x.type === 'one' || x.type === 'many') return [...list(v), ...(other ? [`${t('forms.other')}: ${other}`] : [])]
  if (v == null || v === '') return []
  switch (x.type) {
    case 'yesno': return [t(`forms.${v}`)]
    case 'date': return [day(v as string)]
    case 'datetime': { const [d, h] = (v as string).split('T'); return [`${h}, ${day(d)}`] }
    case 'scale': return [t('forms.of', { n: v, all: x.max || 5 })]
    case 'stars': return [t('forms.star_n', { n: v })]
    case 'grid1': case 'gridn': return (v as (string | string[])[]).flatMap((c, i) => c?.length && x.rows![i] != null ? [`${x.rows![i]}: ${Array.isArray(c) ? c.join(', ') : c}`] : [])
    case 'long': return String(v).split('\n')
  }
  return [String(v)]
}
