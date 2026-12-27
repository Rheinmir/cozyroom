import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDialogs } from '../DialogContext'
import { Button, Chip, EmptyState, Icon, IconButton, Segmented } from '../ui'
import type { Set3 } from './book'
import { nearest } from './book'
import { painted } from './cut'
import { colorAt, dress, matches, together, type Found } from './photo'
import { read, recut, type Piece } from './pieces'
import { Cutout, Stage } from './Stage'

/** The photos stay while the app is open, on this device only: they are read here and sent to nobody. */
let last: { list: Piece[]; on: number; blocks: boolean } = { list: [], on: 0, blocks: false }
const MOST = 8, BRUSH = .022   // how many photos at once; how thick a finger is, as a share of the photo
type Tool = 'color' | 'take' | 'leave'
const images = (l?: FileList | null) => [...l ?? []].filter(f => f.type.startsWith('image/'))

/** Photos in, their colours out, and the combinations of the book that hold them (photo.ts: rules, no model). `onBest` hears the first of them. */
export default function FromPhoto({ picked, stripes, onSet, onBest }: { picked?: Set3; stripes: (s: Set3) => React.CSSProperties; onSet: (n: number) => void; onBest: (s: Set3 | undefined, yours: Found[]) => void }) {
  const { t } = useTranslation(), { toast } = useDialogs(), [{ list: pieces, on, blocks }, setAll] = useState(last), [size, setSize] = useState(0), [busy, setBusy] = useState(false), [over, setOver] = useState(false), [tool, setTool] = useState<Tool>('color'), file = useRef<HTMLInputElement>(null), tried = useRef<Set3>()
  const keep = (f: (v: typeof last) => typeof last) => { last = f(last); setAll(last) }, change = (id: number, p: Partial<Piece> | ((q: Piece) => Piece)) => keep(v => ({ ...v, list: v.list.map(q => q.id !== id ? q : typeof p === 'function' ? p(q) : { ...q, ...p }) }))
  const fresh = () => { tried.current = undefined; onSet(0) }
  const take = async (l: File[]) => {
    if (!l.length) return
    setBusy(true); let bad = 0
    for (const f of l.slice(0, MOST - last.list.length)) try { const p = await read(f); keep(v => ({ ...v, on: p.id, list: [...v.list, p.part === 'top' && v.list.some(q => q.part === 'top') && !v.list.some(q => q.part === 'legs') ? { ...p, part: 'legs' } : p] })) } catch { bad++ }
    if (bad) toast(t('mau.photo_bad')); if (bad < l.length) fresh()
    setBusy(false)
  }
  const now = useRef(take); now.current = take
  useEffect(() => {
    const paste = (e: ClipboardEvent) => { const l = images(e.clipboardData?.files); if (l.length) { e.preventDefault(); now.current(l) } }
    addEventListener('paste', paste); return () => removeEventListener('paste', paste)
  }, [])
  const shot = pieces.find(p => p.id === on) ?? pieces[0]
  const mine = useMemo(() => together(pieces.map(p => ({ part: p.part, colors: p.found.filter(f => p.on.includes(f.hex)) }))), [pieces.map(p => p.part + p.on + p.found.length).join()])   // eslint-disable-line react-hooks/exhaustive-deps
  const list = useMemo(() => matches(mine, size), [mine, size]), best = list[0]?.set
  if (picked) tried.current = picked
  const set = tried.current ?? best, worn = useMemo(() => set ? dress(set, mine) : [], [set, mine])
  useEffect(() => { onBest(best, mine); return () => onBest(undefined, []) }, [best, mine])   // eslint-disable-line react-hooks/exhaustive-deps

  const choose = <input ref={file} type="file" accept="image/*" multiple hidden onChange={e => { take(images(e.target.files).length ? images(e.target.files) : [...e.target.files ?? []]); e.target.value = '' }} />
  const drop = { onDragOver: (e: React.DragEvent) => { e.preventDefault(); setOver(true) }, onDragLeave: () => setOver(false), onDrop: (e: React.DragEvent) => { e.preventDefault(); setOver(false); take(images(e.dataTransfer.files)) } }
  if (!shot) return (
    <div className="cl-drop" data-over={over || undefined} {...drop}>
      <button type="button" disabled={busy} onClick={() => file.current?.click()}><Icon name="t-image" /><b>{t(busy ? 'mau.photo_reading' : 'mau.photo_drop')}</b><span>{t('mau.photo_here')}</span></button>{choose}
    </div>
  )
  const flip = (hex: string) => { change(shot.id, p => ({ ...p, on: p.on.includes(hex) ? p.on.filter(x => x !== hex) : [...p.on, hex].slice(-4) })); fresh() }
  const point = (at: [number, number]) => {
    const f = colorAt(shot.px, shot.w, shot.h, at); if (!shot.found.some(x => x.hex === f.hex)) f.share = .2, change(shot.id, p => ({ ...p, found: [...p.found, f], on: [...p.on, f.hex].slice(-4) })); fresh()
  }
  const strokes = (marks: Uint8Array) => { const next = recut(shot, marks); if (!next.cut && marks.includes(1)) toast(t('mau.cut_none')); change(shot.id, () => next); fresh() }
  const drop1 = () => { URL.revokeObjectURL(shot.url); keep(v => { const l = v.list.filter(p => p.id !== shot.id); return { ...v, list: l, on: l[l.length - 1]?.id ?? 0 } }); setTool('color'); fresh() }
  const full = pieces.length >= MOST
  return (
    <div className="cl-photo" {...drop}>
      {pieces.length > 1 && <ul className="cl-pieces" aria-label={t('mau.pieces')}>{pieces.map((p, i) => <li key={p.id}><button type="button" aria-pressed={p === shot} aria-label={t('mau.piece', { n: i + 1 })} onClick={() => { keep(v => ({ ...v, on: p.id })) }}>{p.cut ? <Cutout p={p} blocks={blocks} /> : <img src={p.url} alt="" />}</button></li>)}</ul>}
      <figure data-over={over || undefined}>
        <Photo key={shot.id} p={shot} tool={tool} blocks={blocks} point={point} strokes={strokes} />
        <div className="cl-tools">
          <Segmented label={t('mau.tool')} value={tool} onChange={setTool} options={(['color', 'take', 'leave'] as const).map(value => ({ value, label: t(`mau.tool_${value}`) }))} />
          {shot.marks.some(Boolean) && <Button variant="ghost" icon="refresh" onClick={() => strokes(new Uint8Array(shot.w * shot.h))}>{t('mau.again')}</Button>}
        </div>
        <figcaption><span>{t(tool === 'color' ? 'mau.photo_tap' : `mau.say_${tool}`)}</span><span className="cl-two-acts"><Button variant="ghost" icon="plus" disabled={busy || full} onClick={() => file.current?.click()}>{t(busy ? 'mau.photo_reading' : 'mau.photo_add')}</Button><IconButton icon="trash" label={t('mau.photo_off')} onClick={drop1} /></span>{choose}</figcaption>
      </figure>
      <div className="cl-found">
        <header><h2>{t('mau.photo_found')}</h2>{shot.blocks.length > 1 && <Chip pressed={blocks} onClick={() => keep(v => ({ ...v, blocks: !v.blocks }))}>{t('mau.blocks')}</Chip>}</header>
        <ul>{shot.found.map(f => <li key={f.hex}><button type="button" aria-pressed={shot.on.includes(f.hex)} onClick={() => flip(f.hex)}><i style={{ background: f.hex }} /><b>{nearest(f.hex, 1)[0].name}</b><small>{f.hex}{shot.blocks.some(b => b.hex === f.hex) && `, ${Math.max(1, Math.round(f.share * 100))}%`}{f.skin && `, ${t('mau.photo_skin')}`}</small><Icon name={shot.on.includes(f.hex) ? 'check' : 'plus'} /></button></li>)}</ul>
      </div>
      {pieces.some(p => p.cut) && <Stage all={pieces} on={shot.id} pick={id => { if (id !== last.on) keep(v => ({ ...v, on: id })) }} colors={worn} blocks={blocks} change={change} />}
      <section className="cl-match" aria-live="polite">
        <header><h2>{t('mau.photo_sets')}</h2><div className="cl-chips" role="group" aria-label={t('mau.filter')}>{[2, 3, 4].map(n => <Chip key={n} pressed={size === n} onClick={() => { setSize(size === n ? 0 : n); fresh() }}>{t('mau.of', { n })}</Chip>)}</div></header>
        {!list.length ? <EmptyState icon="palette" title={t(mine.length ? 'mau.none' : 'mau.photo_pick')}>{t('mau.photo_pick_hint')}</EmptyState> : (
          <ul>{list.map(m => {
            const good = [m.worn.length === mine.length && m.off < 9 ? 'r_close' : m.worn.length < mine.length ? 'r_part' : 'r_near', m.clear ? 'r_clear' : '', m.strong === 1 ? 'r_one' : m.strong === 0 ? 'r_soft' : ''].filter(Boolean)
            return (
              <li key={m.set.n}><button type="button" aria-pressed={m.set === set} onClick={() => onSet(m.set.n)}>
                <i style={stripes(m.set)} /><span><b>{m.add.length ? <>{t('mau.add')} {m.add.map(c => <em key={c.n}><i style={{ background: c.hex }} />{c.name}</em>)}</> : t('mau.all_yours')}</b><small>{t('mau.set', { n: m.set.n })}: {good.map(k => t(`mau.${k}`, { n: m.worn.length, of: mine.length })).join(', ')}</small></span>
              </button></li>
            )
          })}</ul>
        )}
      </section>
    </div>
  )
}

/** The photo itself. What is not the garment lies under a veil; a finger takes a colour, or paints what belongs to it and what does not. */
function Photo({ p, tool, blocks, point, strokes }: { p: Piece; tool: Tool; blocks: boolean; point: (at: [number, number]) => void; strokes: (marks: Uint8Array) => void }) {
  const { t } = useTranslation(), veil = useRef<HTMLCanvasElement>(null), ink = useRef<HTMLCanvasElement>(null), line = useRef<{ marks: Uint8Array; at: [number, number] } | null>(null)
  useEffect(() => {
    const g = veil.current!.getContext('2d')!; g.clearRect(0, 0, p.w, p.h); if (!p.cut) return
    const c = document.createElement('canvas').getContext('2d')!; c.fillStyle = getComputedStyle(veil.current!).getPropertyValue('--c-bg').trim() || '#fff'; c.fillRect(0, 0, 1, 1); const bg = c.getImageData(0, 0, 1, 1).data
    const px = blocks ? painted(p.cut, p.who, p.blocks.map(b => [1, 3, 5].map(i => parseInt(b.hex.slice(i, i + 2), 16)))) : null, out = new ImageData(p.w, p.h)
    for (let i = 0; i < p.w * p.h; i++) { const a = p.cut[i * 4 + 3] / 255; if (px && a > .5) for (let k = 0; k < 4; k++) out.data[i * 4 + k] = k < 3 ? px[i * 4 + k] : 255; else { for (let k = 0; k < 3; k++) out.data[i * 4 + k] = bg[k]; out.data[i * 4 + 3] = 205 * (1 - a) } }
    g.putImageData(out, 0, 0)
  }, [p.cut, p.who, blocks])   // eslint-disable-line react-hooks/exhaustive-deps
  const where = (e: { clientX: number; clientY: number }): [number, number] => { const r = ink.current!.getBoundingClientRect(); return [Math.max(0, Math.min(.999, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(.999, (e.clientY - r.top) / r.height))] }
  const paint = (to: [number, number]) => {
    const l = line.current!, R = Math.max(p.w, p.h) * BRUSH, [x0, y0] = [l.at[0] * p.w, l.at[1] * p.h], [x1, y1] = [to[0] * p.w, to[1] * p.h], n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2), v = tool === 'take' ? 1 : 2
    for (let s = 0; s <= n; s++) { const x = x0 + (x1 - x0) * s / Math.max(1, n), y = y0 + (y1 - y0) * s / Math.max(1, n); for (let q = Math.max(0, Math.ceil(y - R)); q <= Math.min(p.h - 1, y + R); q++) for (let u = Math.max(0, Math.ceil(x - R)); u <= Math.min(p.w - 1, x + R); u++) if ((u - x) ** 2 + (q - y) ** 2 <= R * R) l.marks[q * p.w + u] = v }
    const g = ink.current!.getContext('2d')!; g.lineWidth = R * 2; g.lineCap = 'round'; g.strokeStyle = tool === 'take' ? '#1fbf5fb0' : '#e5392fb0'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1 + .01, y1); g.stroke(); l.at = to
  }
  const end = () => { const l = line.current; if (!l) return; line.current = null; setTimeout(() => { strokes(l.marks); ink.current?.getContext('2d')!.clearRect(0, 0, p.w, p.h) }, 0) }   // the stroke is seen before the work begins
  return (
    <div className="cl-shot" data-tool={tool} style={{ '--wide': p.w / p.h } as React.CSSProperties}><img src={p.url} alt={t('mau.photo_alt')} onClick={e => { if (tool === 'color') point(where(e)) }} />
      <canvas ref={veil} width={p.w} height={p.h} aria-hidden="true" />
      <canvas ref={ink} width={p.w} height={p.h} aria-hidden="true" data-ink onPointerDown={e => { if (tool === 'color' || e.button) return; e.currentTarget.setPointerCapture(e.pointerId); line.current = { marks: p.marks.slice(), at: where(e) }; paint(where(e)) }} onPointerMove={e => { if (line.current) for (const q of e.nativeEvent.getCoalescedEvents?.() ?? [e]) paint(where(q)) }} onPointerUp={end} onPointerCancel={end} />
      {tool === 'color' && p.found.map(f => <i key={f.hex} aria-hidden="true" data-on={p.on.includes(f.hex) || undefined} style={{ left: `${f.at[0] * 100}%`, top: `${f.at[1] * 100}%`, background: f.hex }} />)}</div>
  )
}
