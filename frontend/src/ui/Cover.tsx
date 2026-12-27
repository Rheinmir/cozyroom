import { useState, type CSSProperties } from 'react'
import { imgSrc } from '../api'
import { fallbackArt } from './coverColor'
import './Cover.css'

// Sizes the server already resizes to (re-used so its resize cache keeps hitting).
const WIDTHS = [80, 200, 300, 400, 600]
/** ?w= for a cover drawn at `cssPx` on a 2× screen. */
export const coverWidth = (cssPx: number) => WIDTHS.find(w => w >= cssPx * 2) ?? 600

export type CoverProps = {
  /** Cover URL as the API gives it (/api|media/covers/…, artist-images, track-covers…, ytimg). Empty = no cover. */
  src?: string | null
  /** Stable id (album id, artist id, track id): picks the no-cover colours. */
  seed: string
  /** Title or name: its first letter is the no-cover glyph (♪ for junk/unknown names). */
  label?: string | null
  /** Drawn size in CSS px: sets the box (unless `fluid`) and the requested ?w=. */
  size: number
  /** Fill the parent's width as a square (album grids); `size` then only picks ?w=. */
  fluid?: boolean
  round?: boolean
  /** Soft cover-coloured drop shadow (album tiles, heroes). */
  depth?: boolean
  /** First screenful only (hero, Now Playing): load now instead of lazily. */
  eager?: boolean
  /** A smaller picture of the same cover, already loaded: it shows until this one has arrived. */
  under?: string
  className?: string
}

/** A cover image that never shows the broken-image icon (FE-D08): no src or a failed load → designed tile. */
export function Cover({ src, seed, label, size, fluid, round, depth, eager, under, className }: CoverProps) {
  const url = src ? (src.includes('?') ? src : imgSrc(src, coverWidth(size))) : ''
  const [failed, setFailed] = useState('')
  const cls = ['ui-cover', fluid && 'ui-cover--fluid', round && 'ui-cover--round', depth && 'ui-cover--depth', className].filter(Boolean).join(' ')
  const box: CSSProperties = fluid ? {} : { width: size, height: size }
  if (url && failed !== url) {
    return (
      <span className={cls} style={under ? { ...box, background: `center / cover no-repeat url(${JSON.stringify(under)})` } : box}>
        <img src={url} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" onError={() => setFailed(url)} />
      </span>
    )
  }
  const f = fallbackArt(seed, label)
  const style = { ...box, '--fb-a': f.a, '--fb-b': f.b, '--fb-c': f.c } as CSSProperties
  return (
    <span className={`${cls} ui-cover--fb`} style={style} aria-hidden="true">
      <span className="ui-cover-grooves" />
      <span className="ui-cover-dash" />
      <span className="ui-cover-glyph" lang={f.lang === 'other' ? undefined : f.lang}>{f.glyph}</span>
    </span>
  )
}
