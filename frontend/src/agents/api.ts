// Talks to the narrow door to AGs (agents/, /api/agents). The login is a cookie the page cannot read; it ends after 12 hours.
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { API } from '../endpoints'

export type Me = { up: boolean; in: boolean; until: number }
export type Session = { id: string; agent: string; alive: boolean; ask: boolean; busy: boolean; conv: string; cwd: string; name: string; title: string; created: number; structured: boolean; rmode: string }
export type Machine = { id: string; name: string; online: boolean }
export type Group = Machine & { sessions: Session[]; names: Record<string, string> }
export type Item = { id?: string; t: string; text?: string; ts?: string; name?: string; input?: string; brief?: string; tool_id?: string; err?: boolean }
export type Ask = { id: string; kind: 'perm' | 'question' | 'plan'; tool?: string; input: { command?: string; description?: string; file_path?: string; plan?: string; questions?: Question[] } & Record<string, unknown> }
export type Question = { question: string; header?: string; multiSelect?: boolean; options?: { label: string; description?: string }[] }
export type State = { alive?: boolean; busy: boolean; pending?: Ask[]; stall?: string; err?: string; session?: Session }
export type Page = { items: Item[]; next: number; first: number; more: boolean }

export class AgentsError extends Error {
  status: number
  constructor(status: number, why = '') { super(why || String(status)); this.status = status }
}

async function ask<T>(path: string, body?: unknown): Promise<T> {
  let r: Response
  try { r = await fetch(`${API}/agents${path}`, body === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Cozyroom': '1' }, body: JSON.stringify(body) }) } catch { throw new AgentsError(0) }
  if (r.status === 204) return undefined as T
  const json = r.headers.get('content-type')?.includes('json')
  if (!r.ok) throw new AgentsError(r.status, json ? (await r.json().catch(() => ({}))).error : '')
  if (!json) throw new AgentsError(0)   // a page instead of an answer: the door is not there
  return r.json()
}

export const login = (password: string) => ask<Me>('/login', { password })
export const logout = () => ask<void>('/logout', {})
export const call = <T,>(m: string, name: string, body: unknown) => ask<T>(`/m/${m}/call/${name}`, body)
export const typeInto = (m: string, s: string, text: string) => ask<void>(`/m/${m}/sessions/${s}/input`, { text })
export const close = (m: string, s: string) => ask<void>(`/m/${m}/sessions/${s}/kill`, {})
export const open = (m: string, b: { agent: string; cwd: string; trusted?: boolean }) => ask<Session>(`/m/${m}/sessions`, b)
export const projects = (m: string) => ask<{ name: string; path: string; last: number }[]>(`/m/${m}/projects`)
export const enter = (block: string, label: string) => ask<{ machine: string; session: string }>(`/block/${block}`, { label })
export const lineTo = (path: string) => new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${API}/agents${path}`)

const OFF: Me = { up: false, in: false, until: 0 }
export const meKey = ['agents', 'me'], listKey = ['agents', 'list']
export const useMe = () => useQuery({ queryKey: meKey, queryFn: () => ask<Me>('/me').catch(() => OFF), staleTime: 60_000 })

async function everything(): Promise<Group[]> {
  const [ms, all] = await Promise.all([ask<Machine[]>('/machines'), ask<{ machine_id: string; sessions: Session[] }[]>('/sessions')])
  return Promise.all(ms.map(async m => {
    const sessions = all.find(x => x.machine_id === m.id)?.sessions ?? []
    // the names are a kindness: without them a session goes by its folder
    return { ...m, sessions, names: m.online && sessions.some(s => s.conv) ? await ask<Record<string, string>>(`/m/${m.id}/names`).catch(() => ({})) : {} }
  }))
}

type Event = { type: string; mid?: string; session?: unknown; ev?: { type: string; state?: State; text?: string; reset?: boolean } }
const heard = new Set<(e: Event) => void>()
/** Hears what happens in one session while the page is open. */
export function useHear(m: string, s: string, f: (ev: NonNullable<Event['ev']>) => void) {
  useEffect(() => {
    const on = (e: Event) => { if (e.type === 'resync') f({ type: 'changed' }); else if (e.type === 'runner' && e.mid === m && e.session === s && e.ev) f(e.ev) }
    heard.add(on); return () => { heard.delete(on) }
  }, [m, s, f])
}

/** Every session on every machine, kept fresh by one live line. */
export function useSessions(on: boolean) {
  const qc = useQueryClient()
  const q = useQuery({ queryKey: listKey, queryFn: everything, enabled: on, refetchInterval: 60_000, retry: (n, e) => n < 1 && (e as AgentsError).status !== 401 })
  const out = (q.error as AgentsError | null)?.status === 401
  useEffect(() => { if (out) qc.invalidateQueries({ queryKey: meKey }) }, [out, qc])
  useEffect(() => {
    if (!on) return
    let ws: WebSocket | null = null, again = 0, soon = 0, dead = false, wait = 1000
    const look = () => { clearTimeout(soon); soon = window.setTimeout(() => qc.invalidateQueries({ queryKey: listKey }), 250) }
    const go = () => {
      ws = lineTo('/events')
      ws.onopen = () => { wait = 1000; look() }
      ws.onmessage = m => {
        let e: Event; try { e = JSON.parse(m.data) } catch { return }
        if (e.type === 'resync' || e.type === 'session' || e.ev && ['state', 'turn', 'ask', 'mode'].includes(e.ev.type)) look()
        heard.forEach(f => f(e))
      }
      ws.onclose = () => { if (!dead) { again = window.setTimeout(go, wait); wait = Math.min(wait * 2, 30_000) } }
    }
    go()
    return () => { dead = true; clearTimeout(again); clearTimeout(soon); ws?.close() }
  }, [on, qc])
  return q
}

export const folder = (cwd: string) => cwd.replace(/\/+$/, '').split('/').pop() || cwd
/** What a session is called, most telling first. */
export const nameOf = (s: Session, names: Record<string, string>) => names[s.conv] || s.title || folder(s.cwd)
export type Standing = 'ask' | 'busy' | 'idle' | 'gone'
export const standing = (s: Session): Standing => !s.alive ? 'gone' : s.ask ? 'ask' : s.busy ? 'busy' : 'idle'
