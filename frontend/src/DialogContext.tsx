import { createContext, useContext, useState, useCallback, useEffect, useId, useLayoutEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Button } from './ui'
import { setAppInert } from './ui/Sheet'
import { depart } from './ui/motion'
import './DialogContext.css'

type ConfirmOptions = {
  title?: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
}

type PromptOptions = {
  title?: string
  message?: string
  /** Accessible name of the field (defaults to the title). */
  label?: string
  defaultValue?: string
  placeholder?: string
  confirmLabel?: string
  cancelLabel?: string
  /** Hide what is typed (owner password). */
  password?: boolean
}

type ToastType = 'error' | 'info' | 'success'
type ToastItem = { id: number; message: string; type: ToastType }

type DialogsAPI = {
  confirm: (opts: ConfirmOptions | string) => Promise<boolean>
  /** Ask for one line of text. Resolves to the trimmed text, or null when cancelled / left empty. */
  prompt: (opts: PromptOptions | string) => Promise<string | null>
  toast: (message: string, type?: ToastType) => void
}

const DialogContext = createContext<DialogsAPI | null>(null)

export function useDialogs(): DialogsAPI {
  const ctx = useContext(DialogContext)
  if (!ctx) throw new Error('useDialogs must be used within <DialogProvider>')
  return ctx
}

let nextToastId = 0

type Pending = { id: number } & (
  | ({ kind: 'confirm'; resolve: (v: boolean) => void } & ConfirmOptions)
  | ({ kind: 'prompt'; resolve: (v: string | null) => void } & PromptOptions))

let nextDialogId = 0
// Settle a request: confirm → true/false, prompt → trimmed text or null.
const settle = (p: Pending, v: boolean | string | null) => {
  if (p.kind === 'confirm') p.resolve(v === true)
  else p.resolve(typeof v === 'string' && v.trim() ? v.trim() : null)
}

/**
 * App-wide confirm / prompt dialogs and toasts. The dialog is opaque (FE-S04), only in the DOM while it
 * is open (FE-S02), makes the app behind it inert, and Esc or the scrim cancel it and give focus back to
 * the element that opened it (FE-S03). Hook for checks: [data-dialog] on the panel.
 */
export function DialogProvider({ children }: { children: ReactNode }) {
  const [pending, setPendingState] = useState<Pending | null>(null)
  const current = useRef<Pending | null>(null)
  // a new request while one is open cancels the old one (its promise still settles)
  const setPending = useCallback((p: Pending | null) => {
    if (current.current && current.current !== p) settle(current.current, null)
    current.current = p
    setPendingState(p)
  }, [])
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const confirm = useCallback((opts: ConfirmOptions | string): Promise<boolean> => {
    const o: ConfirmOptions = typeof opts === 'string' ? { message: opts } : opts
    return new Promise<boolean>(resolve => setPending({ id: ++nextDialogId, kind: 'confirm', ...o, resolve }))
  }, [setPending])

  const prompt = useCallback((opts: PromptOptions | string): Promise<string | null> => {
    const o: PromptOptions = typeof opts === 'string' ? { title: opts } : opts
    return new Promise<string | null>(resolve => setPending({ id: ++nextDialogId, kind: 'prompt', ...o, resolve }))
  }, [setPending])

  const toast = useCallback((message: string, type: ToastType = 'error') => {
    const id = ++nextToastId
    setToasts(prev => [...prev, { id, message, type }])
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000)
  }, [])

  const finish = useCallback((v: boolean | string | null) => {
    const p = current.current
    current.current = null
    setPendingState(null)
    if (p) settle(p, v)
  }, [])

  return (
    <DialogContext.Provider value={{ confirm, prompt, toast }}>
      {children}
      {pending && <DialogPanel key={pending.id} pending={pending} onDone={finish} />}
      <div className="dlg-toasts" role="status" aria-live="polite">
        {toasts.map(t => (
          <button
            key={t.id} type="button" className={`dlg-toast dlg-toast--${t.type}`}
            onClick={() => setToasts(prev => prev.filter(x => x.id !== t.id))}
          >
            {t.message}
          </button>
        ))}
      </div>
    </DialogContext.Provider>
  )
}

function DialogPanel({ pending, onDone }: { pending: Pending; onDone: (v: boolean | string | null) => void }) {
  const { t } = useTranslation()
  const panel = useRef<HTMLDivElement>(null), scrim = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { const s = scrim.current, p = panel.current; return () => depart(s, p) }, [])
  const first = useRef<HTMLElement | null>(null)
  const done = useRef(onDone)
  done.current = onDone
  const [value, setValue] = useState(pending.kind === 'prompt' ? pending.defaultValue ?? '' : '')
  const titleId = useId(), msgId = useId()
  const isPrompt = pending.kind === 'prompt'
  const danger = pending.kind === 'confirm' && pending.danger

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    setAppInert(true)
    // a prompt starts in its field; a dangerous confirm starts on "Huỷ" so a stray Enter deletes nothing
    const raf = requestAnimationFrame(() => first.current?.focus({ preventScroll: true }))
    // window capture runs before the document listeners of an open Sheet: Esc closes only this dialog
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); done.current(isPrompt ? null : false) }
      else if (e.key === 'Tab' && panel.current) {
        // keep Tab inside the dialog
        const els = [...panel.current.querySelectorAll<HTMLElement>('button:not([disabled]), input')]
        const i = els.indexOf(document.activeElement as HTMLElement)
        if (e.shiftKey && i <= 0) { e.preventDefault(); els[els.length - 1]?.focus() }
        else if (!e.shiftKey && i === els.length - 1) { e.preventDefault(); els[0]?.focus() }
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('keydown', onKey, true)
      setAppInert(false)
      if (opener && opener.isConnected) opener.focus({ preventScroll: true })
    }
  }, [isPrompt])

  const cancel = () => onDone(isPrompt ? null : false)
  const ok = () => onDone(isPrompt ? value : true)
  const title = pending.title
  const message = pending.message

  return createPortal(
    <>
      <div ref={scrim} className="dlg-scrim" onClick={cancel} aria-hidden="true" />
      <div
        ref={panel} className="dlg" role={isPrompt ? 'dialog' : 'alertdialog'} aria-modal="true" data-dialog=""
        aria-labelledby={title ? titleId : msgId} aria-describedby={title && message ? msgId : undefined}
      >
        <form className="dlg-body" onSubmit={e => { e.preventDefault(); ok() }}>
          {title && <h2 id={titleId} className="dlg-title">{title}</h2>}
          {message && <p id={msgId} className={title ? 'dlg-msg' : 'dlg-msg dlg-msg--lead'}>{message}</p>}
          {isPrompt && (
            <input
              ref={el => { first.current = el }} className="dlg-field" value={value}
              type={pending.password ? 'password' : 'text'} autoComplete={pending.password ? 'current-password' : 'off'}
              aria-label={pending.label || title || message || ''} placeholder={pending.placeholder}
              onChange={e => setValue(e.target.value)}
            />
          )}
          <div className="dlg-act">
            <Button
              ref={el => { if (!isPrompt && danger) first.current = el }}
              variant="soft" onClick={cancel}
            >
              {pending.cancelLabel || t('dialog.cancel')}
            </Button>
            <Button
              ref={el => { if (!isPrompt && !danger) first.current = el }}
              variant="solid" type="submit" className={danger ? 'dlg-danger' : undefined}
              disabled={isPrompt && !value.trim()}
            >
              {pending.confirmLabel || t('dialog.ok')}
            </Button>
          </div>
        </form>
      </div>
    </>,
    document.body,
  )
}
