import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useDialogs } from '../DialogContext'
import { Button, Chip, Icon, Sheet } from '../ui'
import { open, projects, type AgentsError, type Group } from './api'
import { useKind } from './Sessions'

const KEY = 'cozyroom_agents_new', KINDS = ['claude', 'codex', 'agy', 'shell']
type Last = { m?: string; agent?: string; cwd?: Record<string, string> }
const last = (): Last => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') } catch { return {} } }

/** Which machine, which folder, which agent; the choice of last time stands ready. */
export function NewSession({ shown, groups, onClose, onOpen }: { shown: boolean; groups: Group[]; onClose: () => void; onOpen: (m: string, s: string) => void }) {
  const { t } = useTranslation(), kind = useKind(), dialogs = useDialogs(), was = last()
  const on = groups.filter(g => g.online), [pick, setPick] = useState(was.m), [agent, setAgent] = useState(was.agent ?? 'claude'), [typed, setTyped] = useState<Record<string, string>>({}), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const m = on.find(g => g.id === pick) ?? on[0]
  const { data: list = [] } = useQuery({ queryKey: ['agents', 'projects', m?.id], queryFn: () => projects(m!.id), enabled: shown && !!m, staleTime: 60_000 })
  const dirs = [...list].sort((a, b) => b.last - a.last), kept = m && was.cwd?.[m.id]
  const cwd = m ? typed[m.id] ?? (kept || dirs[0]?.path || '') : '', known = dirs.some(d => d.path === cwd)
  const begin = async () => {
    if (!m || !cwd.trim() || busy) return
    setBusy(true); setErr('')
    const b = { agent, cwd: cwd.trim() }
    try {
      const s = await open(m.id, b).catch(async (e: AgentsError) => {
        if (!e.message.startsWith('untrusted')) throw e
        const ok = await dialogs.confirm({ title: t('agents.trust'), message: t('agents.trust_line', { dir: b.cwd }), confirmLabel: t('agents.trust_yes') })
        return ok ? open(m.id, { ...b, trusted: true }) : null
      })
      if (s) { try { localStorage.setItem(KEY, JSON.stringify({ m: m.id, agent, cwd: { ...was.cwd, [m.id]: b.cwd } })) } catch { /* private mode */ } onOpen(m.id, s.id) }
    } catch (e) { setErr((e as AgentsError).status >= 500 || !(e as AgentsError).status ? t('agents.down') : (e as Error).message) } finally { setBusy(false) }
  }
  const row = (title: string, l: [string, string][], v: string | undefined, set: (x: string) => void) => (
    <div className="ag-row" role="group" aria-label={title}><span className="as-lab" aria-hidden="true">{title}</span><div className="ag-chips">{l.map(([k, n]) => <Chip key={k} pressed={k === v} onClick={() => set(k)}>{n}</Chip>)}</div></div>
  )
  return (
    <Sheet open={shown} onClose={onClose} label={t('agents.new')}>
      <form className="ag-new" onSubmit={e => { e.preventDefault(); begin() }}>
        <h2 className="as-sheet-h">{t('agents.new')}</h2>
        {on.length > 1 && row(t('agents.machine'), on.map(g => [g.id, g.name]), m?.id, setPick)}
        {row(t('agents.agent'), KINDS.map(k => [k, kind(k)]), agent, setAgent)}
        <label className="as-lab"><span>{t('agents.dir')}</span>
          <span className="ag-sel"><select className="as-text" value={known ? cwd : ''} onChange={e => m && setTyped({ ...typed, [m.id]: e.target.value })}>
            {dirs.map(d => <option key={d.path} value={d.path}>{d.name}</option>)}<option value="">{t('agents.dir_other')}</option>
          </select><Icon name="chevron-down" /></span></label>
        {!known && <input className="as-text" value={cwd} aria-label={t('agents.dir_other')} spellCheck={false} autoCapitalize="off" onChange={e => m && setTyped({ ...typed, [m.id]: e.target.value })} />}
        {err && <p className="mu-pw-err" role="alert">{err}</p>}
        <Button variant="solid" type="submit" block disabled={busy || !m}>{t('agents.open')}</Button>
      </form>
    </Sheet>
  )
}
