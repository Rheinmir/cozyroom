import type { Video } from '../api'

// Film titles come from file names ("Xem Phim Arcane- Liên Minh Huyền Thoại Vietsub - Arcane - Ep1").
const EP_RE = /(?:^|[\s\-_.[(])(?:ep(?:isode)?|t[ậa]p|e)\s*\.?\s*(\d{1,4})\s*[\])]?\s*$/i

/** Episode number at the end of the title, and the rest of the title without it (and without a trailing series name). */
export function episodeOf(v: Pick<Video, 'title' | 'group_name'>): { n?: number; rest?: string } {
  const m = v.title.match(EP_RE)
  if (!m) return {}
  const parts = v.title.slice(0, m.index).split(/\s+-\s+/).map(s => s.trim()).filter(Boolean)
  const g = (v.group_name || '').trim().toLowerCase()
  if (parts.length > 1 && parts[parts.length - 1].toLowerCase() === g) parts.pop()
  return { n: +m[1], rest: parts.join(' - ').replace(/[\s\-–:]+$/, '') || undefined }
}

const byTitle = new Intl.Collator('vi', { numeric: true, sensitivity: 'base' })

/** [series name, its videos in episode order]; videos without a series come last under ''. */
export function videoGroups(list: Video[]): [string, Video[]][] {
  const m = new Map<string, Video[]>()
  for (const v of list) {
    const k = (v.group_name || '').trim()
    const a = m.get(k)
    if (a) a.push(v); else m.set(k, [v])
  }
  for (const a of m.values()) a.sort((x, y) => {
    const ex = episodeOf(x).n, ey = episodeOf(y).n
    return ex != null && ey != null && ex !== ey ? ex - ey : byTitle.compare(x.title, y.title)
  })
  return [...m.entries()].sort((a, b) => (a[0] ? 0 : 1) - (b[0] ? 0 : 1))
}

/** 493 MB · 1,2 GB */
export function fmtSize(bytes: number, lang: string) {
  if (!bytes) return ''
  const u = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.min(u.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))
  const v = bytes / 1024 ** i
  return `${new Intl.NumberFormat(lang === 'en' ? 'en' : 'vi', { maximumFractionDigits: v < 10 && i > 0 ? 1 : 0 }).format(v)} ${u[i]}`
}
