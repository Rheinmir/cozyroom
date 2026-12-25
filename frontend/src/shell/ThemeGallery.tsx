import { useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { setTheme, type Theme } from '../theme'
import { Chip, EmptyState, Icon, useThemeName } from '../ui'
import { ThemeCard } from './Settings'
import { find, LOOKS, SHELVES, type Look, type Shelf } from './themeShelves'
import './ThemeGallery.css'

/** One shelf: a row that slides sideways. With a mouse, two arrows do what a finger does on a phone. */
function ShelfRow({ shelf, looks, pick }: { shelf: Shelf; looks: Look[]; pick: (l: Look) => Promise<unknown> }) {
  const { t } = useTranslation()
  const row = useRef<HTMLDivElement>(null)
  const name = t(`settings.shelf_${shelf}`)
  const [at, setAt] = useState<'start' | 'mid' | 'end'>('start')
  const slide = (d: 1 | -1) => row.current?.scrollBy({ left: d * row.current.clientWidth * .85, behavior: 'smooth' })
  const onScroll = () => { const r = row.current!; setAt(r.scrollLeft < 8 ? 'start' : r.scrollLeft > r.scrollWidth - r.clientWidth - 8 ? 'end' : 'mid') }
  return (
    <section className="tg-shelf" data-shelf={shelf}>
      <div className="tg-shelf-h">
        <h3>{name}</h3><span>{looks.length}</span>
        <button type="button" className="tg-arrow" aria-label={t('settings.theme_prev', { shelf: name })} disabled={at === 'start'} onClick={() => slide(-1)}><Icon name="chevron" /></button>
        <button type="button" className="tg-arrow tg-arrow--next" aria-label={t('settings.theme_next', { shelf: name })} disabled={at === 'end'} onClick={() => slide(1)}><Icon name="chevron" /></button>
      </div>
      <div ref={row} className="tg-row" role="group" aria-label={name} onScroll={onScroll}>
        {looks.map(l => <ThemeCard key={l.key} look={l.key} onPick={() => pick(l)} />)}
      </div>
    </section>
  )
}

/** Every look, on shelves by subject, with one search over all of them (FE-A24). Loaded when it is opened. */
export default function ThemeGallery({ choose = setTheme }: { choose?: (t: Theme) => Promise<boolean> }) {
  const { t } = useTranslation()
  const theme = useThemeName()
  const [q, setQ] = useState('')
  const [failed, setFailed] = useState(false)
  const box = useRef<HTMLDivElement>(null), input = useRef<HTMLInputElement>(null)
  const byShelf = useMemo(() => SHELVES.map(s => ({ s, looks: LOOKS.filter(l => l.shelf === s) })), [])
  const hits = useMemo(() => q.trim() ? find(q, s => t(`settings.shelf_${s}`)) : null, [q, t])
  const now = LOOKS.find(l => l.key === theme)
  const pick = (l: Look) => choose(l.key).then(ok => setFailed(!ok))
  const jump = (s: Shelf) => {
    const el = box.current?.querySelector<HTMLElement>(`[data-shelf="${s}"]`), sheet = box.current?.closest<HTMLElement>('[data-sheet]'), bar = box.current?.querySelector<HTMLElement>('.tg-bar')
    if (el && sheet && bar) sheet.scrollTo({ top: sheet.scrollTop + el.getBoundingClientRect().top - bar.getBoundingClientRect().bottom - 6, behavior: 'smooth' })
  }
  return (
    <div className="tg" ref={box}>
      <div className="tg-bar">
        <div className="tg-find">
          <Icon name="search" />
          <input ref={input} type="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck={false} value={q} autoFocus={matchMedia('(hover: hover) and (min-width: 900px)').matches}
            placeholder={t('settings.theme_find')} aria-label={t('settings.theme_find')}
            onChange={e => { setQ(e.target.value); box.current?.closest('[data-sheet]')?.scrollTo({ top: 0 }) }}
            onKeyDown={e => { if (e.key === 'Enter') input.current?.blur(); if (e.key === 'Escape' && q) { e.preventDefault(); e.stopPropagation(); setQ('') } }} />
          {q && <button type="button" aria-label={t('settings.theme_clear')} onClick={() => { setQ(''); input.current?.focus() }}><Icon name="close" /></button>}
        </div>
        {!hits && <div className="tg-jump" role="group" aria-label={t('settings.theme_shelves')}>{byShelf.map(({ s }) => <Chip key={s} onClick={() => jump(s)}>{t(`settings.shelf_${s}`)}</Chip>)}</div>}
        <p className="tg-say" role="status">{failed ? t('settings.theme_fail') : hits ? t('settings.theme_n', { n: hits.length }) : now && <>{t('settings.theme_now')}: <b>{now.name}</b></>}</p>
      </div>
      {!hits ? byShelf.map(({ s, looks }) => <ShelfRow key={s} shelf={s} looks={looks} pick={pick} />)
        : hits.length ? <div className="tg-hits" role="group" aria-label={t('settings.theme')}>{hits.map(l => <ThemeCard key={l.key} look={l.key} onPick={() => pick(l)} />)}</div>
        : <EmptyState icon="search" title={t('settings.theme_none', { q: q.trim() })}>{t('settings.theme_none_hint')}</EmptyState>}
    </div>
  )
}
