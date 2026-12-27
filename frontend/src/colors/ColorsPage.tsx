import { useDeferredValue, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router-dom'
import { useDialogs } from '../DialogContext'
import { Button, Chip, EmptyState, Icon, PageHeader, Segmented, Sheet, contrast } from '../ui'
import { COLORS, FAMILIES, SETS, asCss, asJson, code, colorsFor, hexIn, setsFor, type Color, type Family, type Format, type Set3 } from './book'
import FromPhoto from './FromPhoto'
import { dress, type Found } from './photo'
import './colors.css'

const stripes = (l: Color[]) => ({ background: `linear-gradient(${l.map((c, i) => `${c.hex} ${i * 100 / l.length}% ${(i + 1) * 100 / l.length}%`).join(', ')})` })
const inkOn = (hex: string) => contrast(hex, '#141414') >= contrast(hex, '#ffffff') ? '#141414' : '#ffffff'
const MAKER = 'Matt DesLauriers, MIT'
const WIDE = '(min-width: 1000px)'
const useWide = () => { const [on, set] = useState(() => matchMedia(WIDE).matches); useEffect(() => { const m = matchMedia(WIDE), see = () => set(m.matches); m.addEventListener('change', see); return () => m.removeEventListener('change', see) }, []); return on }

/** /notes/colors: the colour dictionary of Sanzo Wada, to choose from. ?bo=264 is a combination, ?mau=17 a colour; both can be sent to somebody. ?xem=anh starts from a photo. */
export default function ColorsPage() {
  const { t } = useTranslation(), [params, setParams] = useSearchParams(), wide = useWide()
  const [q, setQ] = useState(''), [size, setSize] = useState(0), [families, setFamilies] = useState<Family[]>([]), ask = useDeferredValue({ q, size, families })
  const color = COLORS[+(params.get('mau') ?? 0) - 1], picked = color ? undefined : SETS[+(params.get('bo') ?? 0) - 1], view = (['mau', 'anh'] as const).find(v => v === params.get('xem')) ?? 'bo', photo = view === 'anh', [{ best, yours }, setBest] = useState<{ best?: Set3; yours: Found[] }>({ yours: [] })
  const go = (next: Record<string, string>) => setParams({ ...(view !== 'bo' ? { xem: view } : {}), ...next }, { replace: true, preventScrollReset: true })
  const hits = useMemo(() => view === 'mau' ? colorsFor(ask) : setsFor(ask), [ask, view]), own = hexIn(q)
  const shown = picked ?? (color ? undefined : wide ? photo ? best : SETS[263] : undefined), clear = () => { setQ(''); setSize(0); setFamilies([]) }
  const detail = color ? <OneColor color={color} onSet={n => go({ bo: String(n) })} /> : shown && <OneSet key={shown.n} set={shown} worn={yours.length ? dress(shown, yours) : shown.colors} onColor={n => go({ mau: String(n) })} />
  return (
    <div className="cl">
      <PageHeader title={t('mau.title')} sub={t('mau.lead')} />
      <div className="cl-bar">
        <Segmented label={t('mau.view')} value={view} onChange={v => setParams(v !== 'bo' ? { xem: v } : {}, { replace: true })} options={[{ value: 'bo', label: t('mau.sets', { n: SETS.length }) }, { value: 'mau', label: t('mau.colors', { n: COLORS.length }) }, { value: 'anh', label: t('mau.photo') }]} />
        {!photo && <>
        <div className="cl-find">
          <Icon name="search" />
          <input type="search" value={q} onChange={e => setQ(e.target.value)} placeholder={t('mau.find')} aria-label={t('mau.find')} autoComplete="off" autoCorrect="off" spellCheck={false} />
          <label className="cl-own" style={own ? { background: own, color: inkOn(own) } : undefined} title={t('mau.own')}><Icon name="palette" /><input type="color" value={own ?? '#0093a5'} onChange={e => setQ(e.target.value)} aria-label={t('mau.own')} /></label>
        </div>
        <div className="cl-chips" role="group" aria-label={t('mau.filter')}>
          {view === 'bo' && [2, 3, 4].map(n => <Chip key={n} pressed={size === n} onClick={() => setSize(size === n ? 0 : n)}>{t('mau.of', { n })}</Chip>)}
          {FAMILIES.map(f => <Chip key={f} pressed={families.includes(f)} onClick={() => setFamilies(families.includes(f) ? families.filter(x => x !== f) : view === 'bo' ? [...families, f] : [f])}><i className="cl-dot" data-f={f} />{t(`mau.f_${f}`)}</Chip>)}
        </div>
        <p className="cl-say" role="status">{own ? t('mau.near', { hex: own }) : view === 'bo' ? t('mau.n_sets', { n: hits.length }) : t('mau.n_colors', { n: hits.length })}</p>
        </>}
      </div>
      <div className="cl-main">
        {photo ? <FromPhoto picked={picked} stripes={s => stripes(s.colors)} onSet={n => go(n ? { bo: String(n) } : {})} onBest={(best, yours) => setBest({ best, yours })} /> : !hits.length ? <EmptyState icon="palette" title={t('mau.none')} action={<Button onClick={clear}>{t('mau.clear')}</Button>}>{t('mau.none_hint')}</EmptyState> : (
          <ul className="cl-grid" data-view={view}>
            {view === 'bo'
              ? (hits as Set3[]).map(s => <li key={s.n}><button type="button" aria-pressed={s === shown} aria-label={t('mau.set_name', { n: s.n, colors: s.colors.map(c => c.name).join(', ') })} onClick={() => go({ bo: String(s.n) })}><i style={stripes(s.colors)} /><span>{s.n}</span></button></li>)
              : (hits as Color[]).map(c => <li key={c.n}><button type="button" aria-pressed={c === color} onClick={() => go({ mau: String(c.n) })}><i style={{ background: c.hex }} /><span>{c.name}</span><small>{c.hex}</small></button></li>)}
          </ul>
        )}
        {wide ? <aside className="cl-side" aria-live="polite">{detail}</aside>
          : <Sheet open={!!detail} onClose={() => go({})} label={color ? color.name : t('mau.set', { n: shown?.n })} cancelLabel={t('ui.close')} className="cl-sheet">{detail}</Sheet>}
      </div>
      <p className="cl-from">{t('mau.from')} <a href="https://github.com/mattdesl/dictionary-of-colour-combinations" target="_blank" rel="noreferrer">{MAKER}</a></p>
    </div>
  )
}

function useCopy() {
  const { t } = useTranslation(), { toast } = useDialogs()
  return async (text: string, what = text) => { try { await navigator.clipboard.writeText(text); toast(t('mau.copied', { what }), 'success') } catch { toast(text, 'info') } }
}
let format: Format = 'hex'   // kept while the app is open
function useFormat() { const [f, set] = useState(format); return [f, (v: Format) => { format = v; set(v) }] as const }
// names, the same in every language
const TAKE: [string, (s: Set3) => string][] = [['CSS', asCss], ['JSON', asJson]], LETTERS = 'Aa'
const FORMATS: { value: Format; label: string }[] = [{ value: 'hex', label: 'HEX' }, { value: 'rgb', label: 'RGB' }, { value: 'cmyk', label: 'CMYK' }]

function OneSet({ set, worn, onColor }: { set: Set3; /** in the order it is worn */ worn: Color[]; onColor: (n: number) => void }) {
  const { t } = useTranslation(), copy = useCopy(), [f, setF] = useFormat(), [turn, setTurn] = useState(0), l = set.colors
  const turned = l.map((_, i) => worn[(i + turn) % l.length]), pairs = l.flatMap((a, i) => l.slice(i + 1).map(b => ({ a, b, r: contrast(a.hex, b.hex) }))).filter(p => p.r >= 4.5).sort((x, y) => y.r - x.r)
  return (
    <div className="cl-one">
      <header><h2>{t('mau.set', { n: set.n })}</h2><Segmented label={t('mau.format')} value={f} onChange={setF} options={FORMATS} /></header>
      <ul className="cl-rows">{l.map(c => (
        <li key={c.n} style={{ background: c.hex, color: inkOn(c.hex) }}>
          <button type="button" onClick={() => copy(code(c, f))} aria-label={t('mau.copy_one', { what: `${c.name}, ${code(c, f)}` })}><b>{c.name}</b><span>{code(c, f)}</span><Icon name="copy" /></button>
          <button type="button" className="cl-more" onClick={() => onColor(c.n)} aria-label={t('mau.more', { name: c.name, n: c.sets.length })}>{c.sets.length}<Icon name="chevron-right" /></button>
        </li>
      ))}</ul>
      <div className="cl-acts">{TAKE.map(([name, as]) => <Button key={name} icon="copy" variant="ghost" onClick={() => copy(as(set), name)}>{name}</Button>)}</div>
      <div className="cl-try">
        <header><h3>{t('mau.try')}</h3><Button icon="shuffle" variant="ghost" onClick={() => setTurn((turn + 1) % l.length)}>{t('mau.turn')}</Button></header>
        <div className="cl-two"><Clothes l={turned.map(c => c.hex)} label={t('mau.wear')} /><Screen l={turned.map(c => c.hex)} /></div>
      </div>
      <div className="cl-read">
        <h3>{t('mau.read')}</h3>
        {pairs.length ? <ul>{pairs.map(({ a, b, r }) => <li key={`${a.n}-${b.n}`}><span style={{ background: a.hex, color: b.hex }}>{LETTERS}</span><span style={{ background: b.hex, color: a.hex }}>{LETTERS}</span><small>{a.name} + {b.name}, {r.toFixed(1)}</small></li>)}</ul> : <p>{t('mau.read_none')}</p>}
      </div>
    </div>
  )
}

function OneColor({ color: c, onSet }: { color: Color; onSet: (n: number) => void }) {
  const { t } = useTranslation(), copy = useCopy()
  return (
    <div className="cl-one">
      <header><h2>{c.name}</h2></header>
      <div className="cl-big" style={{ background: c.hex }} />
      <ul className="cl-codes">{FORMATS.map(({ value, label }) => <li key={value}><button type="button" onClick={() => copy(code(c, value))}><small>{label}</small><b>{code(c, value)}</b><Icon name="copy" /></button></li>)}</ul>
      <h3>{t('mau.in_sets', { n: c.sets.length })}</h3>
      <ul className="cl-grid cl-grid--few">{c.sets.map(n => <li key={n}><button type="button" aria-label={t('mau.set_name', { n, colors: SETS[n - 1].colors.map(x => x.name).join(', ') })} onClick={() => onSet(n)}><i style={stripes(SETS[n - 1].colors)} /><span>{n}</span></button></li>)}</ul>
    </div>
  )
}

/** The colours worn: a coat over a shirt when there are four, shoes and bag in the last one. */
function Clothes({ l, label }: { l: string[]; label: string }) {
  const n = l.length, coat = n > 3 ? l[0] : null, top = l[n > 3 ? 1 : 0], legs = l[n > 3 ? 2 : 1], last = l[n > 2 ? n - 1 : 0]
  return (
    <svg className="cl-wear" viewBox="0 0 240 300" role="img" aria-label={label}>
      <path fill={top} d="M86 24 60 36 32 104l20 8 16-34 2 58h100l2-58 16 34 20-8-28-68-26-12q-14 14-28 14T86 24z" />
      {coat && <path fill={coat} d="M84 20 56 32 22 112l24 10 14-28-4 78h50l2-92zM156 20l28 12 34 80-24 10-14-28 4 78h-50l-2-92z" />}
      {coat && <path fill="none" stroke="#0003" strokeWidth="1.5" d="M84 20l24 60 0 4M156 20l-24 60 0 4" />}
      <path fill={legs} d="M70 138h100l10 122h-34l-22-88h-8l-22 88H60z" style={coat ? { clipPath: 'none' } : undefined} />
      {coat && <path fill={coat} d="M58 134h48l-2 40H56zM182 134h-48l2 40h48z" />}
      <path fill={last} d="M62 266h30v18q-24 8-50 4 0-14 20-22zM178 266h-30v18q24 8 50 4 0-14-20-22zM196 152h34v36h-34z" />
      <path fill="none" stroke={last} strokeWidth="3.5" d="M202 153q0-20 11-20t11 20" />
    </svg>
  )
}

/** The colours on a screen: page, button, a mark; the words take the clearest of them, or plain ink when none can be read. */
function Screen({ l }: { l: string[] }) {
  const { t } = useTranslation(), page = l[0], button = l[1], mark = l[l.length - 1], clear = [...l].sort((a, b) => contrast(b, page) - contrast(a, page))[0], ink = contrast(clear, page) >= 4.5 ? clear : inkOn(page)
  return (
    <div className="cl-screen" style={{ background: page, color: ink, '--mark': mark } as CSSProperties}>
      <i /><b>{t('mau.s_title')}</b><p>{t('mau.s_text')}</p><span style={{ background: button, color: inkOn(button) }}>{t('mau.s_button')}</span>
    </div>
  )
}
