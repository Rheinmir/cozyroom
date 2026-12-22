import { useCallback, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Sheet } from '../ui'
import { checkOwner, getOwnerPw, setOwnerPw } from '../ownerAuth'
import './shelf.css'

type Ask = { title: string; desc: string }

/**
 * Owner password for the shelves (18+ books, the E-Hentai source, marking a book 18+). Replaces
 * window.prompt with a sheet that checks the password (GET /api/owner/check, as before) and says
 * "wrong" in place. The password is kept for the tab (ownerAuth, sessionStorage) like before.
 *   ask(title, desc)    → a checked password, or null when cancelled
 *   ensure(title, desc) → the password typed earlier in this tab if the server still accepts it, else ask()
 * Render `sheet` once in the page.
 */
export function useOwnerAsk() {
  const [req, setReq] = useState<Ask | null>(null)
  const resolver = useRef<((pw: string | null) => void) | null>(null)
  const ask = useCallback((title: string, desc: string) => new Promise<string | null>(res => {
    resolver.current?.(null)
    resolver.current = res
    setReq({ title, desc })
  }), [])
  const done = useCallback((pw: string | null) => { setReq(null); resolver.current?.(pw); resolver.current = null }, [])
  const ensure = useCallback(async (title: string, desc: string) => {
    const pw = getOwnerPw()
    if (pw && await checkOwner(pw)) return pw
    return ask(title, desc)
  }, [ask])
  return { ask, ensure, sheet: <OwnerSheet req={req} onDone={done} /> }
}

function OwnerSheet({ req, onDone }: { req: Ask | null; onDone: (pw: string | null) => void }) {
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
    <Sheet open={!!req} onClose={close} label={req?.title ?? ''}>
      <form className="sh-form" onSubmit={e => { e.preventDefault(); submit() }}>
        <h2 className="sh-form-title">{req?.title}</h2>
        <p className="sh-form-desc">{req?.desc}</p>
        <input
          className="sh-field" type="password" autoComplete="current-password" autoFocus value={pw}
          aria-label={t('music.password')} placeholder={t('music.password')} aria-invalid={err || undefined}
          onChange={e => { setPw(e.target.value); setErr(false) }}
        />
        {err && <p className="sh-form-err" role="alert">{t('music.password_wrong')}</p>}
        <div className="sh-form-act">
          <Button variant="soft" onClick={close}>{t('playlist.cancel')}</Button>
          <Button variant="solid" type="submit" disabled={!pw.trim() || busy}>{t('playlist.confirm')}</Button>
        </div>
      </form>
    </Sheet>
  )
}
