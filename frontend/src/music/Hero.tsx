import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { IconButton, Skeleton, coverToneStyle, type CoverTone } from '../ui'
import { fly, leaving, openedFrom, placeOf } from '../ui/motion'
import './Hero.css'

/**
 * Header of a collection (album, artist, playlist) in its cover's colour: `tone` from useCoverTone, a
 * SOLID surface capped per theme so the text on it is AA for any cover (coverColor.check.ts), fading into
 * the page under the text. Back button + optional chip (e.g. the artist) on top, cover, title, meta, actions.
 */
export function Hero({ tone, onBack, chip, cover, title, titleLang, meta, actions, label, round }: {
  tone: CoverTone
  onBack: () => void
  chip?: ReactNode
  cover: ReactNode
  /** null while loading (a skeleton line) */
  title: ReactNode | null
  titleLang?: string
  meta?: ReactNode
  actions?: ReactNode
  label: string
  round?: boolean
}) {
  const { t } = useTranslation(), { pathname, search } = useLocation(), place = placeOf(pathname, search), box = useRef<HTMLElement>(null)
  // the cover comes from the card that was pressed, and goes back to it (FE-A50)
  useLayoutEffect(() => {
    const mine = () => box.current?.querySelector<HTMLElement>('.mu-hero-cover'), card = openedFrom(place), to = mine(), at = box.current
    if (card && to) fly(card, to)
    return () => leaving(place, at?.querySelector<HTMLElement>('.mu-hero-cover'))
  }, [place])
  return (
    <section ref={box} className={round ? 'mu-hero mu-hero--round ui-tone' : 'mu-hero ui-tone'} style={coverToneStyle(tone) as CSSProperties} aria-label={label}>
      <div className="mu-hero-top">
        <IconButton icon="chevron-left" label={t('ui.back')} variant="soft" onClick={onBack} />
        {chip}
      </div>
      <div className="mu-hero-body">
        {cover}
        <div className="mu-hero-col">
          {title === null ? <Skeleton width="70%" height={24} /> : <h1 className="mu-hero-title" lang={titleLang}>{title}</h1>}
          <p className="mu-hero-meta">{meta || '\u00a0'}</p>
          {actions && <div className="mu-hero-act">{actions}</div>}
        </div>
      </div>
    </section>
  )
}
