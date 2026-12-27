import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDialogs } from '../DialogContext'
import { Button, Chip, EmptyState, Icon } from '../ui'
import type { Set3 } from './book'
import { nearest } from './book'
import { SIDE, chosen, colorAt, colorsOf, matches, type Found } from './photo'

type Shot = { url: string; px: Uint8ClampedArray; w: number; h: number; found: Found[]; on: string[] }
/** The photo stays while the app is open, on this device only: it is read here and sent to nobody. */
let last: Shot | null = null

async function read(file: Blob): Promise<Shot> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image(); img.src = url; await img.decode()   // an <img> turns a photo of a phone upright by itself
    const k = Math.min(1, SIDE / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k))
    const c = document.createElement('canvas'); c.width = w; c.height = h
    const g = c.getContext('2d', { willReadFrequently: true })!; g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h)
    const px = g.getImageData(0, 0, w, h).data, found = colorsOf(px, w, h)
    if (!found.length) throw new Error('empty')
    return { url, px, w, h, found, on: chosen(found).map(f => f.hex) }
  } catch (e) { URL.revokeObjectURL(url); throw e }
}

/** A photo in, its colours out, and the combinations of the book that hold them (photo.ts: rules, no model). `onBest` hears the first of them. */
export default function FromPhoto({ picked, stripes, onSet, onBest }: { picked?: Set3; stripes: (s: Set3) => React.CSSProperties; onSet: (n: number) => void; onBest: (s: Set3 | undefined, yours: Found[]) => void }) {
  const { t } = useTranslation(), { toast } = useDialogs(), [shot, setShot] = useState(last), [size, setSize] = useState(0), [busy, setBusy] = useState(false), [over, setOver] = useState(false), file = useRef<HTMLInputElement>(null)
  const keep = (s: Shot) => { last = s; setShot(s) }
  const take = async (f?: Blob | null) => {
    if (!f) return
    setBusy(true)
    try { const next = await read(f); if (last) URL.revokeObjectURL(last.url); keep(next); onSet(0) } catch { toast(t('mau.photo_bad')) }
    setBusy(false)
  }
  const now = useRef(take); now.current = take
  useEffect(() => {
    const paste = (e: ClipboardEvent) => { const f = [...e.clipboardData?.files ?? []].find(f => f.type.startsWith('image/')); if (f) { e.preventDefault(); now.current(f) } }
    addEventListener('paste', paste); return () => removeEventListener('paste', paste)
  }, [])
  const mine = useMemo(() => shot?.found.filter(f => shot.on.includes(f.hex)) ?? [], [shot]), list = useMemo(() => matches(mine, size), [mine, size]), best = list[0]?.set
  useEffect(() => { onBest(best, mine); return () => onBest(undefined, []) }, [best, mine])   // eslint-disable-line react-hooks/exhaustive-deps

  const flip = (hex: string) => { if (!shot) return; const on = shot.on.includes(hex) ? shot.on.filter(x => x !== hex) : [...shot.on, hex].slice(-4); keep({ ...shot, on }); onSet(0) }
  const point = (e: React.MouseEvent<HTMLImageElement>) => {
    if (!shot) return
    const r = e.currentTarget.getBoundingClientRect(), f = colorAt(shot.px, shot.w, shot.h, [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height])
    if (!shot.found.some(x => x.hex === f.hex)) f.share = .2, keep({ ...shot, found: [...shot.found, f], on: [...shot.on, f.hex].slice(-4) })
    onSet(0)
  }
  const choose = <input ref={file} type="file" accept="image/*" hidden onChange={e => { take(e.target.files?.[0]); e.target.value = '' }} />
  const drop = { onDragOver: (e: React.DragEvent) => { e.preventDefault(); setOver(true) }, onDragLeave: () => setOver(false), onDrop: (e: React.DragEvent) => { e.preventDefault(); setOver(false); take([...e.dataTransfer.files].find(f => f.type.startsWith('image/'))) } }

  if (!shot) return (
    <div className="cl-drop" data-over={over || undefined} {...drop}>
      <button type="button" disabled={busy} onClick={() => file.current?.click()}><Icon name="t-image" /><b>{t(busy ? 'mau.photo_reading' : 'mau.photo_drop')}</b><span>{t('mau.photo_here')}</span></button>{choose}
    </div>
  )
  return (
    <div className="cl-photo" {...drop}>
      <figure data-over={over || undefined}>
        <div><img src={shot.url} alt={t('mau.photo_alt')} onClick={point} />
          {shot.found.map(f => <i key={f.hex} aria-hidden="true" data-on={shot.on.includes(f.hex) || undefined} style={{ left: `${f.at[0] * 100}%`, top: `${f.at[1] * 100}%`, background: f.hex }} />)}</div>
        <figcaption><span>{t('mau.photo_tap')}</span><Button variant="ghost" icon="t-image" disabled={busy} onClick={() => file.current?.click()}>{t('mau.photo_other')}</Button>{choose}</figcaption>
      </figure>
      <div className="cl-found">
        <h2>{t('mau.photo_found')}</h2>
        <ul>{shot.found.map(f => <li key={f.hex}><button type="button" aria-pressed={shot.on.includes(f.hex)} onClick={() => flip(f.hex)}><i style={{ background: f.hex }} /><b>{nearest(f.hex, 1)[0].name}</b><small>{f.hex}{f.skin && `, ${t('mau.photo_skin')}`}</small><Icon name={shot.on.includes(f.hex) ? 'check' : 'plus'} /></button></li>)}</ul>
      </div>
      <section className="cl-match" aria-live="polite">
        <header><h2>{t('mau.photo_sets')}</h2><div className="cl-chips" role="group" aria-label={t('mau.filter')}>{[2, 3, 4].map(n => <Chip key={n} pressed={size === n} onClick={() => { setSize(size === n ? 0 : n); onSet(0) }}>{t('mau.of', { n })}</Chip>)}</div></header>
        {!list.length ? <EmptyState icon="palette" title={t(mine.length ? 'mau.none' : 'mau.photo_pick')}>{t('mau.photo_pick_hint')}</EmptyState> : (
          <ul>{list.map(m => {
            const good = [m.worn.length === mine.length && m.off < 9 ? 'r_close' : m.worn.length < mine.length ? 'r_part' : 'r_near', m.clear ? 'r_clear' : '', m.strong === 1 ? 'r_one' : m.strong === 0 ? 'r_soft' : ''].filter(Boolean)
            return (
              <li key={m.set.n}><button type="button" aria-pressed={m.set === (picked ?? best)} onClick={() => onSet(m.set.n)}>
                <i style={stripes(m.set)} /><span><b>{m.add.length ? <>{t('mau.add')} {m.add.map(c => <em key={c.n}><i style={{ background: c.hex }} />{c.name}</em>)}</> : t('mau.all_yours')}</b><small>{t('mau.set', { n: m.set.n })}: {good.map(k => t(`mau.${k}`, { n: m.worn.length, of: mine.length })).join(', ')}</small></span>
              </button></li>
            )
          })}</ul>
        )}
      </section>
    </div>
  )
}
