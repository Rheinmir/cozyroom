import { useCallback, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Button, Sheet } from '../ui'
import { login, meKey, type AgentsError } from './api'
import '../music/ownerGate.css'

/** The password of AGs, asked for when something needs it. `withAgs(fn)` runs fn; when the door says "log in first" it asks, and runs it again. */
export function useAgsGate() {
  const [open, setOpen] = useState(false), done = useRef<((ok: boolean) => void) | null>(null)
  const ask = useCallback(() => new Promise<boolean>(r => { done.current = r; setOpen(true) }), [])
  const end = useCallback((ok: boolean) => { setOpen(false); done.current?.(ok); done.current = null }, [])
  const withAgs = useCallback(async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    try { return await fn() } catch (e) { if ((e as AgentsError).status !== 401) throw e }
    return await ask() ? fn() : undefined
  }, [ask])
  return { ask, withAgs, sheet: <Login open={open} onDone={end} /> }
}

function Login({ open, onDone }: { open: boolean; onDone: (ok: boolean) => void }) {
  const { t } = useTranslation(), qc = useQueryClient(), [pw, setPw] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  const leave = (ok: boolean) => { setPw(''); setErr(''); onDone(ok) }
  const enter = async () => {
    if (!pw || busy) return
    setBusy(true)
    try { qc.setQueryData(meKey, await login(pw)); leave(true) }
    catch (e) { const s = (e as AgentsError).status; setErr(t(s === 401 ? 'agents.wrong' : s === 429 ? 'agents.shut' : 'agents.down')); setPw('') }
    finally { setBusy(false) }
  }
  return (
    <Sheet open={open} onClose={() => leave(false)} label={t('agents.login')}>
      <form className="mu-pw" onSubmit={e => { e.preventDefault(); enter() }}>
        <h2 className="mu-pw-title">{t('agents.login')}</h2>
        <p className="mu-pw-desc">{t('agents.login_line')}</p>
        <input className="mu-field" type="password" autoComplete="current-password" autoFocus value={pw} aria-label={t('agents.password')} placeholder={t('agents.password')} aria-invalid={!!err || undefined} onChange={e => { setPw(e.target.value); setErr('') }} />
        {err && <p className="mu-pw-err" role="alert">{err}</p>}
        <div className="mu-pw-act">
          <Button variant="ghost" onClick={() => leave(false)}>{t('dialog.cancel')}</Button>
          <Button variant="solid" type="submit" disabled={!pw || busy}>{t('agents.enter')}</Button>
        </div>
      </form>
    </Sheet>
  )
}
