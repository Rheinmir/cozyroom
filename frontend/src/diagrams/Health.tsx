import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { enter, type AgentsError } from '../agents/api'
import { useAgsGate } from '../agents/gate'
import { usePw } from '../forms/owner'
import { useOwnerGate } from '../music/ownerGate'
import { examine, type TraceError } from '../trace/api'
import { Button } from '../ui'

/** A person, the world outside and an app of its own have nothing of ours to look at or to enter. */
export const canExamine = (id: string) => !['user', 'out', 'ags'].includes(id)

/** How one block is doing, looked at now, and the way into it. Looking takes the owner password and only reads (trace/health.go);
 *  a shell can do everything there, so it takes the password of AGs (agents/block.go). */
export function Health({ id, name }: { id: string; name: string }) {
  const { t, i18n } = useTranslation(), d = (k: string, o: Record<string, unknown> = {}) => t(`dia.h_${k}`, o), qc = useQueryClient(), go = useNavigate(), lang = i18n.language === 'en' ? 'en-GB' : 'vi-VN'
  const { withOwner, sheet } = useOwnerGate(), { withAgs, sheet: agsSheet } = useAgsGate(), [pw, again] = usePw(), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const key = ['health', id], { data: v, error, isFetching } = useQuery({ queryKey: key, queryFn: () => examine(pw, id), enabled: !!pw, staleTime: 15_000, retry: false })
  const part = (k = '') => { const w = `trace.part_${k.replace(/-/g, '_')}`; return i18n.exists(w) ? t(w) : k }, when = (ms: number) => new Date(ms).toLocaleString(lang, { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'numeric' })
  const down = error && (error as TraceError).status !== 401

  const look = async () => {
    setErr('')
    try { const now = await withOwner(pw => examine(pw, id)); if (now) { qc.setQueryData(key, now); again() } } catch { setErr(d('silent')) }
  }
  const shell = async () => {
    setErr(''); setBusy(true)
    try { const at = await withAgs(() => enter(id, d('shell_name', { name }))); if (at) { go(`/ai?m=${at.machine}&s=${at.session}&xem=lenh`); return } }
    catch (e) { setErr(t((e as AgentsError).status === 503 ? 'agents.asleep' : 'agents.down')) }
    setBusy(false)
  }
  const sentence = v && (v.ok ? d('ok') : v.why === 'unread' ? d(id === 'disk' ? 'unread_disk' : v.what ? 'never' : 'unread', { name: part(v.what) }) : d(v.why!, { name: part(v.what), ready: v.ready, want: v.want }))
  const facts = v && [v.want ? d('copies', { ready: v.ready, want: v.want }) : '', v.since ? d(v.want ? 'since' : 'good', { at: when(v.since) }) : '', v.restarts ? d('restarts', { count: v.restarts }) : '', v.mem ? d('mem', { mb: Math.round(v.mem / 1048576).toLocaleString(lang) }) : '', v.bad ? d('bad', { count: v.bad }) : ''].filter(Boolean).join(' · ')
  return (
    <div className="dg-health" data-ok={v?.ok} aria-busy={isFetching || undefined}>
      {v && <p className="dg-now"><i aria-hidden="true" /><b>{sentence}</b></p>}
      {facts && <p><small>{facts}</small></p>}
      {(err || down) && <p className="mu-pw-err" role="alert">{err || d('silent')}</p>}
      {v && v.lines.length > 0 && <details><summary>{d('lines')}</summary><ul>{v.lines.map((l, i) => <li key={i}>{l.t ? <time>{when(l.t)}</time> : null}{part(l.text)}</li>)}</ul></details>}
      <div className="dg-do"><Button variant="soft" onClick={look} disabled={isFetching}>{d(v ? 'again' : 'look')}</Button><Button variant="ghost" onClick={shell} disabled={busy}>{d('shell')}</Button></div>
      {sheet}{agsSheet}
    </div>
  )
}
