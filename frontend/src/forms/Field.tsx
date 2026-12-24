import { useEffect, useLayoutEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent, type TextareaHTMLAttributes } from 'react'
import { Icon } from '../ui'
import { imageUrl } from './api'
import { useFT } from './lang'
import { LAYOUT, isPen, type FileRef, type Item, type Pen, type Vals } from './model'

/** A text box as tall as what is written in it. */
export function Grow(p: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => { const e = ref.current!; e.style.height = 'auto'; e.style.height = `${e.scrollHeight + e.offsetHeight - e.clientHeight}px` }, [p.value])
  return <textarea ref={ref} {...p} />
}

export type FieldProps = {
  item: Item; vals: Vals; put: (key: string, v: unknown) => void; bad?: boolean
  /** Sends a chosen file right away, so a slow line is not waited for at the end. */
  upload: (f: File) => Promise<FileRef>
}
const ACCEPT = '.jpg,.jpeg,.png,.webp,.gif,.heic,.heif,.pdf,.docx,.xlsx,.pptx,.odt,.ods,.odp,.doc,.xls,.ppt,.txt,.csv'

/** What the person answering fills in, for every kind of question. */
export function Field({ item: x, vals, put, bad, upload }: FieldProps) {
  const t = useFT()
  const v = vals[x.id], id = `a-${x.id}`, set = (n: unknown) => put(x.id, n)
  const text = (type: string, more: object = {}) => <input className="f-in" id={id} type={type} value={(v as string) ?? ''} onChange={e => set(e.target.value)} aria-invalid={bad || undefined} aria-labelledby={`l-${x.id}`} aria-describedby={bad ? `e-${x.id}` : undefined} {...more} />
  switch (x.type) {
    case 'short': return text('text', { maxLength: 500 })
    case 'email': return text('email', { placeholder: t('forms.ph_email'), autoComplete: 'email' })
    case 'phone': return text('tel', { placeholder: t('forms.ph_phone'), autoComplete: 'tel' })
    case 'link': return text('url', { placeholder: 'https://' })
    case 'date': return text('date')
    case 'time': return text('time')
    case 'datetime': return text('datetime-local')
    case 'long': return <Grow className="f-in f-area" id={id} rows={3} value={(v as string) ?? ''} onChange={e => set(e.target.value)} aria-invalid={bad || undefined} aria-labelledby={`l-${x.id}`} />
    case 'number': {
      const n = v as number | undefined, step = (d: number) => { const to = (n ?? Math.max(x.min ?? 0, 0)) + d; set(Math.min(x.maxv ?? Infinity, Math.max(x.min ?? -Infinity, to))) }
      return (
        <div className="f-num">
          <button type="button" aria-label={t('forms.less')} onClick={() => step(-1)}>−</button>
          {text('number', { value: n ?? '', step: 'any', inputMode: 'decimal', onChange: (e: { target: HTMLInputElement }) => set(e.target.value === '' ? undefined : +e.target.value) })}
          <button type="button" aria-label={t('forms.plus')} onClick={() => step(1)}>+</button>
        </div>
      )
    }
    case 'one': case 'many': {
      const list = (v as string[]) ?? [], kind = x.type === 'one' ? 'radio' : 'checkbox', key = `${x.id}.other`, other = vals[key] as string | undefined
      const pick = (o: string) => { if (x.type === 'one') { set([o]); put(key, undefined) } else set(list.includes(o) ? list.filter(y => y !== o) : [...list, o]) }
      return (
        <div className="f-opts" role={x.type === 'one' ? 'radiogroup' : 'group'} aria-labelledby={`l-${x.id}`}>
          {[...new Set(x.opts)].map(o => <label key={o} className="f-opt"><input type={kind} name={x.id} checked={list.includes(o)} onChange={() => pick(o)} /><i /><span>{o}</span></label>)}
          {x.other && (
            <div className="f-opt f-opt--other">
              <label><input type={kind} name={x.id} aria-label={t('forms.other')} checked={other != null} onChange={() => { if (x.type === 'one') set([]); put(key, x.type === 'many' && other != null ? undefined : other ?? '') }} /><i /><span>{t('forms.other')}</span></label>
              <input className="f-in" aria-label={t('forms.other_ph')} placeholder={t('forms.other_ph')} maxLength={500} value={other ?? ''} onChange={e => { if (x.type === 'one') set([]); put(key, e.target.value) }} />
            </div>
          )}
        </div>
      )
    }
    case 'drop': return (
      <div className="f-sel">
        <select className="f-in" id={id} value={(v as string) ?? ''} onChange={e => set(e.target.value)} aria-invalid={bad || undefined} aria-labelledby={`l-${x.id}`}>
          <option value="">{t('forms.pick')}</option>{[...new Set(x.opts)].map(o => <option key={o}>{o}</option>)}
        </select><Icon name="chevron-down" />
      </div>
    )
    case 'yesno': return (
      <div className="f-opts f-two" role="radiogroup" aria-labelledby={`l-${x.id}`}>
        {(['yes', 'no'] as const).map(o => <label key={o} className="f-opt"><input type="radio" name={x.id} checked={v === o} onChange={() => set(o)} /><i /><span>{t(`forms.${o}`)}</span></label>)}
      </div>
    )
    case 'grid1': case 'gridn': {
      const one = x.type === 'grid1', rows = x.rows!.map((_, i) => (v as (string | string[])[])?.[i] ?? (one ? '' : []))
      const pick = (i: number, c: string) => set(rows.map((r, k) => k !== i ? r : one ? c : (r as string[]).includes(c) ? (r as string[]).filter(y => y !== c) : [...r, c]))
      return (
        <table className="f-grid" aria-labelledby={`l-${x.id}`}>
          <thead><tr><td />{x.cols!.map((c, j) => <th key={j} scope="col">{c}</th>)}</tr></thead>
          <tbody>{x.rows!.map((r, i) => (
            <tr key={i}><th scope="row">{r}</th>{x.cols!.map((c, j) => (
              <td key={j}><label className="f-opt f-dot"><input type={one ? 'radio' : 'checkbox'} name={`${x.id}-${i}`} aria-label={`${r}: ${c}`} checked={one ? rows[i] === c : rows[i].includes(c)} onChange={() => pick(i, c)} /><i /></label></td>
            ))}</tr>
          ))}</tbody>
        </table>
      )
    }
    case 'scale': return (
      <div className="f-scale" role="radiogroup" aria-labelledby={`l-${x.id}`}>
        <div>{Array.from({ length: x.max || 5 }, (_, i) => <label key={i} className="f-step"><input type="radio" name={x.id} checked={v === i + 1} onChange={() => set(i + 1)} aria-label={String(i + 1)} /><b>{i + 1}</b></label>)}</div>
        {(x.lo || x.hi) && <p><span>{x.lo}</span><span>{x.hi}</span></p>}
      </div>
    )
    case 'stars': return (
      <div className="f-stars" role="radiogroup" aria-labelledby={`l-${x.id}`}>
        {[1, 2, 3, 4, 5].map(i => <label key={i} data-on={(v as number) >= i ? '' : undefined}><input type="radio" name={x.id} checked={v === i} onChange={() => set(i)} aria-label={t('forms.star_n', { n: i })} /><Icon name="t-stars" /></label>)}
      </div>
    )
    case 'table': return <Table x={x} v={v as string[][]} set={set} />
    case 'file': return <Files x={x} v={(v as FileRef[]) ?? []} set={set} upload={upload} />
    case 'sign': return <Sign x={x} v={isPen(v) ? v : { lines: [] }} set={set} />
  }
  return null
}

/** Rows and columns like a spreadsheet: Enter goes down, a block copied from Excel is pasted in place. On a phone each row is a small card. */
function Table({ x, v, set }: { x: Item; v?: string[][]; set: (v: unknown) => void }) {
  const t = useFT(), box = useRef<HTMLDivElement>(null)
  const cols = x.cols!, blank = () => cols.map(() => ''), least = Math.max(1, x.max || 3)
  const rows = [...(v ?? []), ...Array.from({ length: Math.max(0, least - (v?.length ?? 0)) }, blank)]
  const write = (i: number, j: number, s: string) => set(rows.map((r, a) => cols.map((_, b) => a === i && b === j ? s : r[b] ?? '')))
  const go = (i: number, j: number) => box.current?.querySelector<HTMLInputElement>(`[data-at="${i},${j}"]`)?.focus()
  const onKey = (e: KeyboardEvent, i: number, j: number) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return
    e.preventDefault(); e.stopPropagation()
    if (e.shiftKey) go(i - 1, j)
    else if (i + 1 < rows.length) go(i + 1, j)
    else { set([...rows, blank()]); requestAnimationFrame(() => go(i + 1, j)) }
  }
  const onPaste = (e: ClipboardEvent, i: number, j: number) => {
    const s = e.clipboardData.getData('text/plain').replace(/\r/g, '').replace(/\n$/, '')
    if (!/[\t\n]/.test(s)) return
    e.preventDefault()
    const put = s.split('\n').slice(0, 100).map(l => l.split('\t')), all = Array.from({ length: Math.max(rows.length, i + put.length) }, (_, a) => rows[a] ?? blank())
    set(all.map((r, a) => cols.map((_, b) => {
      const c = put[a - i]?.[b - j]?.trim(); if (c == null) return r[b] ?? ''
      const d = x.kinds?.[b] === 'date' && c.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/)
      return d ? `${d[3]}-${d[2].padStart(2, '0')}-${d[1].padStart(2, '0')}` : x.kinds?.[b] === 'number' && /^-?\d+,\d+$/.test(c) ? c.replace(',', '.') : c
    })))
  }
  return (
    <div className="f-table" ref={box}>
      <table aria-labelledby={`l-${x.id}`}>
        <thead><tr><td />{cols.map((c, j) => <th key={j} scope="col">{c}</th>)}<td /></tr></thead>
        <tbody>{rows.map((r, i) => (
          <tr key={i}>
            <th scope="row">{i + 1}</th>
            {cols.map((c, j) => (
              <td key={j} data-label={c}><input data-at={`${i},${j}`} type={x.kinds?.[j] === 'date' ? 'date' : 'text'} inputMode={x.kinds?.[j] === 'number' ? 'decimal' : undefined} data-num={x.kinds?.[j] === 'number' ? '' : undefined} aria-label={`${c}, ${i + 1}`} value={r[j] ?? ''} maxLength={500} onChange={e => write(i, j, x.kinds?.[j] === 'number' ? e.target.value.replace(',', '.') : e.target.value)} onKeyDown={e => onKey(e, i, j)} onPaste={e => onPaste(e, i, j)} /></td>
            ))}
            <td className="f-table-x"><button type="button" aria-label={t('forms.row_del', { n: i + 1 })} title={t('forms.row_del', { n: i + 1 })} onClick={() => set(rows.length > least ? rows.filter((_, a) => a !== i) : rows.map((y, a) => a === i ? blank() : y))}><Icon name="close" /></button></td>
          </tr>
        ))}</tbody>
      </table>
      <button type="button" className="ui-btn ui-btn--ghost" onClick={() => { set([...rows, blank()]); requestAnimationFrame(() => go(rows.length, 0)) }}><Icon name="plus" /><span className="ui-btn-label">{t('forms.row_add')}</span></button>
    </div>
  )
}

function Files({ x, v, set, upload }: { x: Item; v: FileRef[]; set: (v: unknown) => void; upload: FieldProps['upload'] }) {
  const t = useFT()
  const [busy, setBusy] = useState(''), [err, setErr] = useState('')
  const last = useRef(v); last.current = v
  const add = async (list: FileList | null) => {
    setErr('')
    for (const f of [...(list ?? [])].slice(0, 5 - last.current.length)) {
      if (f.size > 10 * 2 ** 20) { setErr(t('forms.file_big')); continue }
      setBusy(f.name)
      try { const r = await upload(f); last.current = [...last.current, r]; set(last.current) } catch (e) { const why = (e as { why?: string }).why ?? ''; setErr(t(['kind', 'big', 'full', 'slow'].includes(why) ? `forms.file_${why}` : 'forms.file_fail')) }
    }
    setBusy('')
  }
  return (
    <div className="f-files">
      {v.map(f => <p key={f.id} className="f-had"><Icon name="t-file" /><span>{f.name}<small>{size(f.size)}</small></span><button type="button" className="ui-icon-btn ui-icon-btn--md ui-icon-btn--plain" aria-label={t('forms.file_del', { name: f.name })} onClick={() => set(v.filter(y => y.id !== f.id))}><Icon name="close" /></button></p>)}
      {v.length < 5 && (
        <label className="f-file" data-busy={busy ? '' : undefined}>
          <Icon name="t-file" /><span><b>{busy ? t('forms.file_busy') : v.length ? t('forms.file_more') : t('forms.file_pick')}</b><small>{busy || t('forms.file_hint')}</small></span>
          <input type="file" id={`a-${x.id}`} multiple accept={ACCEPT} disabled={!!busy} aria-labelledby={`l-${x.id}`} onChange={e => { add(e.target.files); e.target.value = '' }} />
        </label>
      )}
      {err && <p className="f-err" role="alert">{err}</p>}
    </div>
  )
}
export const size = (n: number) => n < 2 ** 20 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 2 ** 20).toFixed(1)} MB`

const draw = (c: HTMLCanvasElement, pen: Pen, ink: string, k: number) => {
  const g = c.getContext('2d')!; g.clearRect(0, 0, c.width, c.height)
  g.lineWidth = k * .0065; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = ink
  for (const l of pen.lines) { g.beginPath(); g.moveTo(l[0] * k, l[1] * k); for (let i = 0; i < l.length; i += 2) g.lineTo(l[i] * k, l[i + 1] * k); g.stroke() }
}
/** The signature as a picture: black ink, no background, only as large as the ink. */
export function penPicture(pen: Pen): Promise<Blob> {
  const xs = pen.lines.flatMap(l => l.filter((_, i) => !(i % 2))), ys = pen.lines.flatMap(l => l.filter((_, i) => i % 2)), a = Math.min(...xs) - .01, b = Math.min(...ys) - .01, k = 1000
  const c = document.createElement('canvas'); c.width = Math.max(40, (Math.max(...xs) - a + .01) * k); c.height = Math.max(40, (Math.max(...ys) - b + .01) * k)
  draw(c, { lines: pen.lines.map(l => l.map((n, i) => n - (i % 2 ? b : a))) }, 'black', k)
  return new Promise((ok, no) => c.toBlob(p => p ? ok(p) : no(new Error('empty')), 'image/png'))
}
function Sign({ x, v, set }: { x: Item; v: Pen; set: (v: unknown) => void }) {
  const t = useFT(), ref = useRef<HTMLCanvasElement>(null), now = useRef<number[] | null>(null)
  const paint = (extra?: number[]) => { const c = ref.current!, w = c.clientWidth; if (w) { if (c.width !== w * 2) { c.width = w * 2; c.height = c.clientHeight * 2 } draw(c, { lines: extra ? [...v.lines, extra] : v.lines }, getComputedStyle(c).color, w * 2) } }
  useEffect(() => { paint(); const o = new ResizeObserver(() => paint()); o.observe(ref.current!); return () => o.disconnect() })
  const at = (e: { clientX: number; clientY: number }) => { const b = ref.current!.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.width].map(n => Math.round(n * 1e4) / 1e4) }
  const end = () => { if (now.current) { const l = now.current; now.current = null; set({ lines: [...v.lines, l] }) } }
  return (
    <div className="f-sign">
      <canvas ref={ref} role="img" aria-label={t(v.lines.length ? 'forms.sign_done' : 'forms.sign_here')}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); now.current = at(e); paint(now.current) }}
        onPointerMove={e => { if (now.current) { now.current.push(...at(e)); paint(now.current) } }} onPointerUp={end} onPointerCancel={end} />
      <button type="button" className="ui-btn ui-btn--ghost" id={`a-${x.id}`} disabled={!v.lines.length} onClick={() => set(undefined)}><span className="ui-btn-label">{t('forms.sign_again')}</span></button>
    </div>
  )
}

/** One question with its words, or one layout block, as the person answering sees it. */
export function Block({ code, why, ...p }: FieldProps & { code: string; why?: string }) {
  const t = useFT(), { item: x, vals, put } = p
  if (x.type === 'break') return null
  if (x.type === 'section') return <header className="f-section"><h2 className="ui-h2">{x.title || t('forms.k_section')}</h2>{x.help && <p>{x.help}</p>}</header>
  if (x.type === 'text') return <p className="f-text">{x.title}</p>
  if (x.type === 'image') return <figure className="f-pic">{x.image ? <img src={imageUrl(code, x.image)} alt={x.alt || x.title} /> : <span className="f-img"><Icon name="t-image" />{t('forms.image_none')}</span>}{x.title && <figcaption>{x.title}</figcaption>}</figure>
  const v = vals[x.id], clear = !x.need && !LAYOUT.has(x.type) && ['one', 'yesno', 'scale', 'stars', 'grid1'].includes(x.type) && (Array.isArray(v) ? v.some(Boolean) : v != null) || !x.need && vals[`${x.id}.other`] != null
  return (
    <div className={why ? 'f-q bad' : 'f-q'} data-q={x.id}>
      <h3 className="f-title" id={`l-${x.id}`}>{x.title || t('forms.no_title')}{x.need && <em title={t('forms.need')} aria-label={t('forms.need')}>*</em>}</h3>
      {x.help && <p className="f-help">{x.help}</p>}
      <div className="f-body"><Field {...p} bad={!!why} /></div>
      {clear && <button type="button" className="ui-btn ui-btn--ghost f-clear" onClick={() => { put(x.id, undefined); put(`${x.id}.other`, undefined) }}><span className="ui-btn-label">{t('forms.clear')}</span></button>}
      {why && <p className="f-err" id={`e-${x.id}`} role="alert">{why}</p>}
    </div>
  )
}
