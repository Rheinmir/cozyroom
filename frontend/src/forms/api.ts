// Talks to the forms service (forms/, /api/forms). Owner calls carry the password typed in this tab; visitors send none.
import { API } from '../endpoints'
import type { Answer, Bad, FileRef, Form, OpenForm, Vals } from './model'

const BASE = `${API}/forms`

/** `why` is the one word of the service (gone, closed, over, rev, full, kind, big, slow, busy, answers …), `off` when there is no answer at all. */
export class FormsError extends Error {
  status: number; why: string; body: Record<string, unknown>
  constructor(status: number, why: string, body: Record<string, unknown> = {}) {
    super(`${status} ${why}`); this.status = status; this.why = why; this.body = body
  }
}

export async function ask(path: string, init: RequestInit = {}, pw?: string): Promise<Response> {
  let r: Response
  try { r = await fetch(BASE + path, { ...init, headers: { ...(pw ? { 'X-Owner-Password': pw } : {}), ...(typeof init.body === 'string' ? { 'Content-Type': 'application/json' } : {}) } }) } catch { throw new FormsError(0, 'off') }
  if (r.ok) return r
  const body = await r.json().catch(() => ({})) as Record<string, unknown>
  throw new FormsError(r.status, typeof body.error === 'string' ? body.error : 'off', body)   // no word of its own: the service is down, nginx answered
}
export const json = <T>(r: Response) => r.json() as Promise<T>
export const send = (method: string, body: unknown): RequestInit => ({ method, body: JSON.stringify(body) })

// ── the owner ──
export type FormRow = Form & { answers: number }
export const listForms = (pw: string) => ask('/mine', {}, pw).then(json<FormRow[]>)
export const createForm = (pw: string, f: Partial<Form>) => ask('/mine', send('POST', f), pw).then(json<Form>)
export const loadForm = (pw: string, id: string) => ask(`/mine/${id}`, {}, pw).then(json<Form>)
export const saveForm = (pw: string, f: Form) => ask(`/mine/${f.id}`, send('PUT', f), pw).then(json<Form>)
export const deleteForm = (pw: string, id: string) => ask(`/mine/${id}`, { method: 'DELETE' }, pw).then(() => {})
export const addImage = (pw: string, id: string, file: Blob) => ask(`/mine/${id}/images`, { method: 'POST', body: file }, pw).then(json<{ id: string }>)
export const loadAnswers = (pw: string, id: string) => ask(`/mine/${id}/answers`, {}, pw).then(json<Answer[]>)
export const dropAnswer = (pw: string, id: string, answer: string) => ask(`/mine/${id}/answers/${answer}`, { method: 'DELETE' }, pw).then(() => {})
/** A file only the owner may have: fetched with the password, then handed to the browser to save. */
export const ownFile = (pw: string, id: string, path: string) => ask(`/mine/${id}/${path}`, {}, pw).then(r => r.blob())
export function saveAs(blob: Blob, name: string) {
  const a = document.createElement('a'), url = URL.createObjectURL(blob)
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

// ── whoever has the link ──
export const openForm = (code: string) => ask(`/f/${code}`).then(json<OpenForm>)
export const sendAnswers = (code: string, vals: Vals) => ask(`/f/${code}`, send('POST', { vals })).then(() => {})
export const sendFile = (code: string, file: Blob, name: string) => ask(`/f/${code}/files?name=${encodeURIComponent(name)}`, { method: 'POST', body: file }).then(json<FileRef>)
export const imageUrl = (code: string, image: string) => `${BASE}/f/${code}/images/${image}`
export const blankPdf = (code: string, mode: string) => ask(`/f/${code}/pdf?mode=${mode}`).then(r => r.blob())
export const badOf = (e: unknown) => (e instanceof FormsError && e.why === 'answers' ? e.body.bad : null) as Record<string, Bad> | null

// ── the print page (Chromium of the service opens it with a ticket) ──
export type PrintJob = { form: Form; answer?: Answer; mode: 'ink' | 'color' }
export const printJob = (ticket: string) => ask(`/print/${ticket}`).then(json<PrintJob>)
export const printReady = (ticket: string) => ask(`/print/${ticket}`, { method: 'POST' }).then(() => {})
export const printFile = (ticket: string, file: string) => `${BASE}/print/${ticket}/files/${file}`
export const linkOf = (code: string) => `${location.origin}/f/${code}`
