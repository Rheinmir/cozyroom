import { createContext, useContext, useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Icon, IconButton, type IconName } from '../ui'
import { imageUrl } from './api'
import { Grow } from './Field'
import { CHOICE, GRID, GROUPS, LAYOUT, type CellKind, type Form, type Item, type Kind } from './model'

/** Everything the three editing styles share: one form, one chosen question, the same few acts. */
export type Desk = {
  form: Form; sel?: string; pick: (id?: string) => void
  set: (id: string, change: Partial<Item>) => void
  setForm: (change: Partial<Form>) => void
  add: (type: Kind, at?: number) => void
  /** Opens the list of kinds: to put a new one at a place, or to change the kind of the chosen one. */
  ask: (what: { at?: number; of?: string }) => void
  moveTo: (id: string, to: number) => void
  dup: (id: string) => void; drop: (id: string) => void
  image: (id: string, file: File) => Promise<void>
}
export const DeskContext = createContext<Desk | null>(null)
export const useDesk = () => useContext(DeskContext)!
export const kindIcon = (k: Kind) => (k === 'link' ? 'link' : `t-${k}`) as IconName
export const useName = () => { const { t } = useTranslation(); return (x: Item) => x.title || t(LAYOUT.has(x.type) ? `forms.k_${x.type}` : 'forms.no_title') }

export const Labelled = ({ label, children }: { label: string; children: ReactNode }) => <label className="e-l"><span>{label}</span>{children}</label>
export function Switch({ on, onChange, children }: { on: boolean; onChange: (on: boolean) => void; children: ReactNode }) {
  return <label className="e-sw"><input type="checkbox" role="switch" checked={on} onChange={e => onChange(e.target.checked)} /><i /><span>{children}</span></label>
}

export function Title({ x, focus }: { x: Item; focus?: boolean }) {
  const { t } = useTranslation(), d = useDesk(), box = useRef<HTMLDivElement>(null)
  useEffect(() => { if (focus && !x.title) box.current?.querySelector('textarea')?.focus({ preventScroll: true }) }, [x.id])   // eslint-disable-line react-hooks/exhaustive-deps
  if (x.type === 'break') return <p className="e-note">{t('forms.break_note')}</p>
  const plain = LAYOUT.has(x.type)
  return <div ref={box}><Labelled label={t(x.type === 'image' ? 'forms.f_caption' : plain ? 'forms.f_words' : 'forms.f_question')}><Grow className="f-in e-title" rows={1} value={x.title} placeholder={t(plain ? 'forms.ph_words' : 'forms.ph_question')} onChange={e => d.set(x.id, { title: x.type === 'text' ? e.target.value : e.target.value.replace(/\n/g, ' ') })} /></Labelled></div>
}
export function Help({ x }: { x: Item }) {
  const { t } = useTranslation(), d = useDesk()
  if (['text', 'break', 'image'].includes(x.type)) return null
  return <Labelled label={t('forms.f_help')}><input className="f-in" value={x.help ?? ''} maxLength={2000} placeholder={t('forms.ph_help')} onChange={e => d.set(x.id, { help: e.target.value })} /></Labelled>
}
export function KindButton({ x }: { x: Item }) {
  const { t } = useTranslation(), d = useDesk(), name = t(`forms.k_${x.type}`)
  return <button type="button" className="e-type" aria-haspopup="dialog" aria-label={t('forms.change_kind', { kind: name })} onClick={() => d.ask({ of: x.id })}><Icon name={kindIcon(x.type)} /><span>{name}</span><Icon name="chevron-down" /></button>
}

const LISTS = { opts: ['forms.f_opts', 'forms.opt_n', 'forms.opt_add'], rows: ['forms.f_rows', 'forms.row_n', 'forms.line_add'], cols: ['forms.f_cols', 'forms.col_n', 'forms.col_add'] } as const
function List({ x, of }: { x: Item; of: 'opts' | 'rows' | 'cols' }) {
  const { t } = useTranslation(), d = useDesk(), box = useRef<HTMLFieldSetElement>(null)
  const list = x[of]!, [label, nth, more] = LISTS[of], table = x.type === 'table'
  const write = (l: string[], kinds?: CellKind[]) => d.set(x.id, { [of]: l, ...(table ? { kinds: kinds ?? x.kinds } : {}) })
  const plus = () => { write([...list, t(nth, { n: list.length + 1 })], table ? [...x.kinds!, 'text'] : undefined); requestAnimationFrame(() => { const e = [...box.current!.querySelectorAll<HTMLInputElement>('.e-row input')].pop(); e?.focus(); e?.select() }) }
  return (
    <fieldset className="e-list" ref={box}>
      <legend>{t(label)}</legend>
      {list.map((o, i) => (
        <div key={i} className="e-row">
          {!table && <i className={x.type === 'many' || x.type === 'gridn' ? 'e-mark sq' : 'e-mark'}>{x.type === 'drop' && i + 1}</i>}
          <input className="f-in" value={o} maxLength={500} aria-label={t(nth, { n: i + 1 })} onChange={e => write(list.map((s, k) => k === i ? e.target.value : s))}
            onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); if (i === list.length - 1) plus(); else { const e = box.current!.querySelectorAll<HTMLInputElement>('.e-row input')[i + 1]; e?.focus(); e?.select() } } }} />
          {table && <div className="f-sel"><select className="f-in" aria-label={t('forms.cell_kind', { n: i + 1 })} value={x.kinds![i]} onChange={e => write(list, x.kinds!.map((k, j) => j === i ? e.target.value as CellKind : k))}>{(['text', 'number', 'date'] as const).map(k => <option key={k} value={k}>{t(`forms.cell_${k}`)}</option>)}</select><Icon name="chevron-down" /></div>}
          <IconButton icon="close" label={t('forms.remove', { name: o })} disabled={list.length < 2} onClick={() => write(list.filter((_, k) => k !== i), x.kinds?.filter((_, k) => k !== i))} />
        </div>
      ))}
      <div className="e-adds">
        <Button variant="ghost" icon="plus" disabled={list.length >= (of === 'opts' ? 100 : of === 'rows' ? 50 : 12)} onClick={plus}>{t(more)}</Button>
        {of === 'opts' && x.type !== 'drop' && <Switch on={!!x.other} onChange={other => d.set(x.id, { other })}>{t('forms.has_other')}</Switch>}
      </div>
    </fieldset>
  )
}

const Num = ({ x, of, label, min, max }: { x: Item; of: 'min' | 'maxv'; label: string; min?: number; max?: number }) => {
  const d = useDesk()
  return <Labelled label={label}><input className="f-in" type="number" step={x.type === 'number' ? 'any' : 1} min={min} max={max} value={x[of] ?? ''} onChange={e => d.set(x.id, { [of]: e.target.value === '' ? undefined : +e.target.value })} /></Labelled>
}
/** What only this kind of question has: its choices, its rows and columns, its limits. */
export function Extras({ x }: { x: Item }) {
  const { t } = useTranslation(), d = useDesk(), [busy, setBusy] = useState(false)
  if (CHOICE.has(x.type)) return <><List x={x} of="opts" />{x.type === 'many' && <div className="e-two"><Num x={x} of="min" label={t('forms.f_few')} min={0} /><Num x={x} of="maxv" label={t('forms.f_many')} min={1} /></div>}</>
  if (GRID.has(x.type)) return <div className="e-two"><List x={x} of="rows" /><List x={x} of="cols" /></div>
  if (x.type === 'table') return <><List x={x} of="cols" /><Labelled label={t('forms.f_rows_first')}><input className="f-in e-short" type="number" min={1} max={30} value={x.max ?? 3} onChange={e => d.set(x.id, { max: Math.min(30, Math.max(1, +e.target.value || 1)) })} /></Labelled></>
  if (x.type === 'scale') return (
    <div className="e-three">
      <Labelled label={t('forms.f_top')}><div className="f-sel"><select className="f-in" value={x.max} onChange={e => d.set(x.id, { max: +e.target.value })}>{[3, 4, 5, 6, 7, 8, 9, 10].map(n => <option key={n}>{n}</option>)}</select><Icon name="chevron-down" /></div></Labelled>
      <Labelled label={t('forms.f_lo')}><input className="f-in" value={x.lo ?? ''} maxLength={100} onChange={e => d.set(x.id, { lo: e.target.value })} /></Labelled>
      <Labelled label={t('forms.f_hi', { n: x.max })}><input className="f-in" value={x.hi ?? ''} maxLength={100} onChange={e => d.set(x.id, { hi: e.target.value })} /></Labelled>
    </div>
  )
  if (x.type === 'number') return <div className="e-two"><Num x={x} of="min" label={t('forms.f_min')} /><Num x={x} of="maxv" label={t('forms.f_max')} /></div>
  if (x.type === 'short' || x.type === 'long') return <div className="e-two"><Num x={x} of="min" label={t('forms.f_minlen')} min={0} /><Num x={x} of="maxv" label={t('forms.f_maxlen')} min={1} /></div>
  if (x.type === 'file') return <p className="e-note">{t('forms.file_note')}</p>
  if (x.type === 'image') return (
    <div className="e-image">
      {x.image && <img src={imageUrl(d.form.code, x.image)} alt={x.alt ?? ''} />}
      <label className="f-file" data-busy={busy ? '' : undefined}><Icon name="t-image" /><span><b>{t(busy ? 'forms.file_busy' : x.image ? 'forms.image_other' : 'forms.image_pick')}</b><small>{t('forms.image_hint')}</small></span>
        <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" disabled={busy} onChange={async e => { const f = e.target.files?.[0]; e.target.value = ''; if (f) { setBusy(true); try { await d.image(x.id, f) } finally { setBusy(false) } } }} /></label>
      <Labelled label={t('forms.f_alt')}><input className="f-in" value={x.alt ?? ''} maxLength={300} onChange={e => d.set(x.id, { alt: e.target.value })} /></Labelled>
    </div>
  )
  return null
}
export function Need({ x }: { x: Item }) {
  const { t } = useTranslation(), d = useDesk()
  return LAYOUT.has(x.type) ? null : <Switch on={!!x.need} onChange={need => d.set(x.id, { need })}>{t('forms.need')}</Switch>
}
export function Acts({ x }: { x: Item }) {
  const { t } = useTranslation(), d = useDesk(), i = d.form.items.indexOf(x)
  return (
    <div className="e-acts">
      <IconButton icon="chevron-up" label={t('forms.up')} disabled={!i} onClick={() => d.moveTo(x.id, i - 1)} />
      <IconButton icon="chevron-down" label={t('forms.down')} disabled={i === d.form.items.length - 1} onClick={() => d.moveTo(x.id, i + 2)} />
      <IconButton icon="copy" label={t('forms.dup')} onClick={() => d.dup(x.id)} />
      <IconButton icon="trash" label={t('forms.del')} onClick={() => d.drop(x.id)} />
    </div>
  )
}
export function Kinds({ onPick, drag }: { onPick: (k: Kind) => void; drag?: boolean }) {
  const { t } = useTranslation()
  return <>{GROUPS.map(([g, l]) => (
    <section key={g} className="k-group"><h3>{t(`forms.g_${g}`)}</h3><div>
      {l.map(k => <button key={k} type="button" className="k-item" data-kind={k} onClick={() => onPick(k)} {...(drag ? dragKind(k) : {})}><Icon name={kindIcon(k)} /><span>{t(`forms.k_${k}`)}</span></button>)}
    </div></section>
  ))}</>
}

// ── dragging with a mouse; on a phone the arrows of Acts do the same ──
let held: { id?: string; kind?: Kind } | null = null
const clear = () => document.querySelectorAll('.drop-a, .drop-b').forEach(e => e.classList.remove('drop-a', 'drop-b'))
const hold = (what: NonNullable<typeof held>) => ({
  draggable: true,
  onDragStart: (e: DragEvent) => { held = what; e.dataTransfer.effectAllowed = 'copyMove'; e.dataTransfer.setData('text/plain', '') },
  onDragEnd: () => { held = null; clear() },
})
export const dragItem = (id: string) => hold({ id })
const dragKind = (kind: Kind) => hold({ kind })
/** A place where a held question or a new kind can be put down: before or after this item. */
export function useSpot(across = false) {
  const d = useDesk()
  const after = (e: DragEvent) => { const r = e.currentTarget.getBoundingClientRect(); return across && innerWidth < 900 ? e.clientX > r.left + r.width / 2 : e.clientY > r.top + r.height / 2 }
  return (i: number) => ({
    onDragOver: (e: DragEvent) => { if (!held) return; e.preventDefault(); clear(); e.currentTarget.classList.add(after(e) ? 'drop-b' : 'drop-a') },
    onDrop: (e: DragEvent) => { if (!held) return; e.preventDefault(); const to = i + (after(e) ? 1 : 0); clear(); if (held.kind) d.add(held.kind, to); else if (held.id) { d.moveTo(held.id, to); d.pick(held.id) } held = null },
  })
}
