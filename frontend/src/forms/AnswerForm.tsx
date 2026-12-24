import { useRef, useState, type ReactNode } from 'react'
import { Button, Icon } from '../ui'
import { Block } from './Field'
import { useFT } from './lang'
import { asks, check, parts, type Bad, type FileRef, type Item, type OpenForm, type Vals, type Way } from './model'

export type AnswerFormProps = {
  form: OpenForm; way: Way; vals: Vals; onVals: (fn: (v: Vals) => Vals) => void
  upload: (f: File) => Promise<FileRef>
  /** Resolves to what the service refused, or null when it was taken. */
  send: () => Promise<Record<string, Bad> | null>
  foot?: ReactNode; note?: string
}
/** The sheet of paper in the frame of the form's look. */
export const PaperSheet = ({ children, className = '' }: { children: ReactNode; className?: string }) => <div className={`dlg f-sheet ${className}`}><b className="crest hub-crest" aria-hidden="true" />{children}</div>

/** The form as visitors get it, in one of its three ways. What is typed lives in `vals`, so changing the way loses nothing. */
export function AnswerForm({ form, way, vals, onVals, upload, send, foot, note }: AnswerFormProps) {
  const t = useFT()
  const [bad, setBad] = useState<Record<string, Bad>>({}), [step, setStep] = useState(0), [busy, setBusy] = useState(false)
  const box = useRef<HTMLFormElement>(null)
  const put = (key: string, v: unknown) => {
    onVals(o => { const n = { ...o }; if (v === undefined) delete n[key]; else n[key] = v; return n })
    const id = key.replace(/\.other$/, ''); if (bad[id]) setBad(({ [id]: _, ...rest }) => rest)
  }
  const pages: { title: string; items: Item[] }[] = way === 'parts' ? parts(form.items) : way === 'steps' ? form.items.filter(x => x.type !== 'break').map(x => ({ title: '', items: [x] })) : [{ title: '', items: form.items }]
  const at = Math.min(step, Math.max(0, pages.length - 1)), last = at >= pages.length - 1

  const goTo = (id: string) => requestAnimationFrame(() => requestAnimationFrame(() => {
    const q = box.current?.querySelector<HTMLElement>(`[data-q="${id}"]`)
    q?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    q?.querySelector<HTMLElement>('input, textarea, select, button')?.focus({ preventScroll: true })
  }))
  /** Marks what is wrong and goes to the first of it. */
  const stop = (found: Record<string, Bad>) => {
    setBad(found); const first = form.items.find(x => found[x.id])
    if (first) { const p = pages.findIndex(y => y.items.includes(first)); if (p >= 0) setStep(p); goTo(first.id) }
    return !!first
  }
  const wrong = (items: Item[]) => Object.fromEntries(asks(items).map(x => [x.id, check(x, vals)]).filter(e => e[1])) as Record<string, Bad>
  const turn = (to: number) => {
    if (to > at && stop(wrong(pages.slice(at, to).flatMap(p => p.items)))) return
    setBad({}); setStep(to)
    requestAnimationFrame(() => {
      box.current?.scrollIntoView({ block: 'start' })
      if (way === 'steps' && matchMedia('(hover: hover)').matches) box.current?.querySelector<HTMLElement>('.f-body input:not([type=file]), .f-body textarea, .f-body select')?.focus({ preventScroll: true })
    })
  }
  const submit = async () => {
    if (busy) return
    if (!last) return turn(at + 1)
    if (stop(wrong(form.items))) return
    setBusy(true)
    try { const no = await send(); if (no) stop(no) } finally { setBusy(false) }
  }
  const say = (x: Item) => { const w = bad[x.id]; return w && t(`forms.bad_${w}`, { min: x.min, max: x.maxv ?? (x.type === 'long' ? 10000 : 500), context: ['short', 'long'].includes(x.type) ? 'text' : ['one', 'many', 'drop', 'yesno', 'scale', 'stars'].includes(x.type) ? 'pick' : undefined }) }
  const list = pages[at]?.items ?? []
  const nav = pages.length > 1
  return (
    <form ref={box} className={`v-form v-${way}`} noValidate onSubmit={e => { e.preventDefault(); submit() }}>
      {way === 'steps' && nav && <p className="v-prog" role="status"><span>{t('forms.step_of', { n: at + 1, all: pages.length })}</span><progress max={pages.length} value={at + 1} aria-hidden="true" /></p>}
      {way === 'parts' && nav && (
        <nav className="v-nav" aria-label={t('forms.parts')}>
          {pages.map((p, i) => <button key={i} type="button" aria-current={i === at ? 'step' : undefined} onClick={() => { if (i !== at) turn(i) }}><b>{i + 1}</b><span>{p.title || t('forms.part_first')}</span></button>)}
        </nav>
      )}
      <PaperSheet>
        {(way !== 'steps' ? at === 0 : true) && <header className={way === 'steps' ? 'f-head f-head--small' : 'f-head'}><h1 className="ui-h1">{form.title || t('forms.untitled')}</h1>{form.desc && (way !== 'steps' || at === 0) && <p>{form.desc}</p>}</header>}
        <div className={way === 'steps' ? 'f-list f-stage' : 'f-list'}>{list.map(x => <Block key={x.id} item={x} code={form.code} vals={vals} put={put} upload={upload} why={say(x)} />)}</div>
        {!list.length && <p className="f-text f-none">{t('forms.empty')}</p>}
        {note && <p className="f-err f-note" role="alert">{note}</p>}
        <div className="f-send">
          {nav && at > 0 ? <Button variant="ghost" onClick={() => turn(at - 1)}>{t('forms.back')}</Button> : <p>{form.items.some(x => x.need) && t('forms.need_note')}</p>}
          <Button variant="solid" type="submit" disabled={busy || !form.items.length}>{t(busy ? 'forms.sending' : last ? 'forms.send' : way === 'parts' ? 'forms.next_part' : 'forms.next')}</Button>
        </div>
      </PaperSheet>
      {foot}
    </form>
  )
}

export const Thanks = ({ children }: { children?: ReactNode }) => {
  const t = useFT()
  return <PaperSheet className="f-done"><span className="f-done-ic"><Icon name="check" /></span><h1 className="ui-h1">{t('forms.thanks')}</h1><p>{t('forms.thanks_line')}</p>{children}</PaperSheet>
}
