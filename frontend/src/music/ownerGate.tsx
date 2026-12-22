import { useCallback, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Sheet } from '../ui'
import { checkOwner, clearOwnerPw, getOwnerPw, setOwnerPw } from '../ownerAuth'
import './ownerGate.css'

/** The server answered "not the owner" (wrong or missing password). */
export const isAuthError = (e: unknown) => /412|401|unauthori[sz]ed/i.test(String((e as Error)?.message ?? e))

/**
 * Owner-password flow for changes to shared (server) playlists. `withOwner(fn)` runs `fn(password)` with
 * the password typed earlier in this tab; if there is none, or the server refuses it, it asks in a sheet
 * (checked by GET /api/owner/check before use) and tries again. Render `sheet` once in the component.
 */
export function useOwnerGate() {
  const [asking, setAsking] = useState(false)
  const resolver = useRef<((pw: string | null) => void) | null>(null)

  const ask = useCallback(() => new Promise<string | null>(res => { resolver.current = res; setAsking(true) }), [])
  const done = useCallback((pw: string | null) => { setAsking(false); resolver.current?.(pw); resolver.current = null }, [])

  const withOwner = useCallback(async <T,>(fn: (pw: string) => Promise<T>): Promise<T | undefined> => {
    let pw = getOwnerPw()
    for (let tries = 0; tries < 3; tries++) {
      if (!pw) { pw = (await ask()) ?? ''; if (!pw) return undefined }
      try { return await fn(pw) } catch (e) {
        if (!isAuthError(e)) throw e
        clearOwnerPw(); pw = ''
      }
    }
    return undefined
  }, [ask])

  return { withOwner, sheet: <PasswordSheet open={asking} onDone={done} /> }
}

function PasswordSheet({ open, onDone }: { open: boolean; onDone: (pw: string | null) => void }) {
  const { t } = useTranslation()
  const [pw, setPw] = useState('')
  const [err, setErr] = useState(false)
  const [busy, setBusy] = useState(false)
  const close = () => { setPw(''); setErr(false); onDone(null) }
  const submit = async () => {
    const v = pw.trim()
    if (!v || busy) return
    setBusy(true)
    const ok = await checkOwner(v)
    setBusy(false)
    if (!ok) { setErr(true); return }
    setOwnerPw(v); setPw(''); setErr(false); onDone(v)
  }
  return (
    <Sheet open={open} onClose={close} label={t('playlist.password_required')}>
      <form className="mu-pw" onSubmit={e => { e.preventDefault(); submit() }}>
        <h2 className="mu-pw-title">{t('playlist.password_required')}</h2>
        <p className="mu-pw-desc">{t('playlist.password_desc')}</p>
        <input
          className="mu-field" type="password" autoComplete="current-password" autoFocus value={pw}
          aria-label={t('music.password')} placeholder={t('music.password')} aria-invalid={err || undefined}
          onChange={e => { setPw(e.target.value); setErr(false) }}
        />
        {err && <p className="mu-pw-err" role="alert">{t('music.password_wrong')}</p>}
        <div className="mu-pw-act">
          <Button variant="soft" onClick={close}>{t('playlist.cancel')}</Button>
          <Button variant="solid" type="submit" disabled={!pw.trim() || busy}>{t('playlist.confirm')}</Button>
        </div>
      </form>
    </Sheet>
  )
}
