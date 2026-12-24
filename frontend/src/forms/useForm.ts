import { useCallback, useEffect, useRef, useState } from 'react'
import { FormsError, loadForm, saveForm } from './api'
import type { Form } from './model'

export type Saved = 'saved' | 'saving' | 'off' | 'clash' | 'full'
const WAIT = 700
const copyKey = (id: string) => `cozyroom-form-edit-${id}`

/**
 * One form on the bench. Every change shows at once and is sent a moment after the typing stops. Until the service
 * has it, a copy stays in this browser: a lost line or a closed tab loses nothing (FR-005).
 */
export function useForm(pw: string, id: string) {
  const [form, setForm] = useState<Form>(), [saved, setSaved] = useState<Saved>('saved'), [err, setErr] = useState<FormsError>()
  const now = useRef<Form>(), dirty = useRef(false), busy = useRef(false), timer = useRef(0), alive = useRef(true)

  const push = useCallback(async () => {
    clearTimeout(timer.current)
    if (busy.current || !dirty.current || !now.current) return
    busy.current = true; dirty.current = false
    try {
      const got = await saveForm(pw, now.current)
      now.current = { ...now.current, rev: got.rev, updated: got.updated }
      if (!dirty.current) { try { localStorage.removeItem(copyKey(id)) } catch { /* private mode */ } }
      if (alive.current) { setForm(f => f && { ...f, rev: got.rev, updated: got.updated }); setSaved(dirty.current ? 'saving' : 'saved') }
    } catch (e) {
      dirty.current = true
      const why = (e as FormsError).why, s: Saved = why === 'rev' ? 'clash' : why === 'full' ? 'full' : 'off'
      if (alive.current) setSaved(s)
      busy.current = false
      if (s === 'off') timer.current = window.setTimeout(push, 5000)
      return
    }
    busy.current = false
    if (dirty.current) push()
  }, [pw, id])

  const change = useCallback((fn: (f: Form) => Form) => {
    if (!now.current) return
    now.current = fn(now.current); dirty.current = true
    setForm(now.current); setSaved(s => s === 'clash' ? s : 'saving')
    try { localStorage.setItem(copyKey(id), JSON.stringify(now.current)) } catch { /* private mode */ }
    clearTimeout(timer.current); timer.current = window.setTimeout(push, WAIT)
  }, [id, push])

  const load = useCallback(async () => {
    try {
      const f = await loadForm(pw, id)
      let mine: Form | null = null
      try { mine = JSON.parse(localStorage.getItem(copyKey(id)) ?? 'null') } catch { /* unreadable copy */ }
      now.current = mine && mine.rev === f.rev ? mine : f
      setForm(now.current); setErr(undefined); setSaved('saved')
      if (now.current === mine) { dirty.current = true; setSaved('saving'); push() }
    } catch (e) { setErr(e as FormsError) }
  }, [pw, id, push])

  /** The form was changed in another window: take that one, or put this one over it. */
  const settle = useCallback(async (mine: boolean) => {
    if (!mine) { dirty.current = false; try { localStorage.removeItem(copyKey(id)) } catch { /* private mode */ } return load() }
    const f = await loadForm(pw, id); now.current = { ...now.current!, rev: f.rev }; dirty.current = true; setSaved('saving'); push()
  }, [pw, id, load, push])

  useEffect(() => { alive.current = true; load(); return () => { alive.current = false; push() } }, [load, push])
  useEffect(() => {
    const go = () => { if (document.visibilityState === 'hidden') push() }
    document.addEventListener('visibilitychange', go); window.addEventListener('online', push)
    return () => { document.removeEventListener('visibilitychange', go); window.removeEventListener('online', push) }
  }, [push])
  return { form, saved, err, change, settle, load }
}
