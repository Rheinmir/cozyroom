// The cards the owner adds to a corner of Trang chủ. They live in the forms service (forms/links.go), so every device of the house has them.
import { ask, json, send } from '../forms/api'
import { API } from '../endpoints'
import type { Place } from '../shell/rooms'

export type LinkCard = { id: string; place: Place['key']; name: string; url: string; pic?: string; fit?: 'icon' | 'cover'; tone?: string }
/** `image`: base64. Left out = keep what is there, empty = no picture. */
export type LinkDraft = Omit<LinkCard, 'id' | 'pic'> & { image?: string }
/** What the service read from the page itself. */
export type PageLook = { name: string; kind?: string; data?: string }

export const linksQuery = { queryKey: ['links'], queryFn: () => ask('/links').then(json<LinkCard[]>).then(l => Array.isArray(l) ? l : []), staleTime: 60_000, retry: false }
export const saveLink = (pw: string, d: LinkDraft, id?: string) => ask(id ? `/links/${id}` : '/links', send(id ? 'PUT' : 'POST', d), pw).then(json<LinkCard>)
export const dropLink = (pw: string, id: string) => ask(`/links/${id}`, { method: 'DELETE' }, pw).then(() => {})
export const lookAt = (pw: string, url: string) => ask('/links/look', send('POST', { url }), pw).then(json<PageLook>)
export const picUrl = (pic: string) => `${API}/forms/links/pics/${pic}`

/** "agentdock.example.com" is what people type; null when it is no web address. A name or password in it would be public. */
export function webAddress(s: string): string | null {
  s = s.trim()
  if (!s || /\s/.test(s)) return null
  try {
    const u = new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(s) ? s : `https://${s}`)
    return /^https?:$/.test(u.protocol) && !u.username && !u.password && /\.|^localhost$|:/.test(u.hostname) && !/^(javascript|data|mailto|tel):/i.test(s) ? u.href : null
  } catch { return null }
}
export const hostOf = (url: string) => { try { return new URL(url).host.replace(/^www\./, '') } catch { return url } }

const PLATES = ['hub-music', 'hub-system', 'hub-comics', 'hub-films', 'hub-ai', 'hub-notes', 'hub-books']
/** The plates the added cards of a corner wear: first the ones its own cards leave free. */
export function platesFor(taken: string[], n: number): string[] {
  const free = PLATES.filter(p => !taken.includes(p)), all = [...free, ...PLATES.filter(p => taken.includes(p))]
  return Array.from({ length: n }, (_, i) => all[i % all.length])
}
