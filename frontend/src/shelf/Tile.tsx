import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Cover } from '../ui'
import { langOf } from '../music/text'
import './shelf.css'

export type TileProps = {
  /** Link target (films, books) … */
  to?: string
  /** … or a tap action (comics open in an overlay). Neither = not tappable. */
  onOpen?: (el: HTMLElement) => void
  /** Accessible name of the tap target (defaults to the title). */
  openLabel?: string
  cover?: string | null
  seed: string
  title: string
  /** Second line (author, episode, pages). One line, ellipsis. */
  sub?: ReactNode
  /** Small solid label on the cover's top-left corner ("18+", "PDF"). */
  badge?: string
  /** Over the cover's lower edge: progress bar / status pill. */
  overlay?: ReactNode
  /** One secondary action (a "⋯" IconButton): sits on the cover's top-right corner, outside the tap target. */
  action?: ReactNode
  /** Blur the cover (18+ books seen by everyone in the family). */
  blur?: boolean
}

/**
 * A shelf tile: cover (3:4 or 16:9 from the grid) + 2-line title + 1 sub line, fixed text height so the
 * windowed grid (PosterGrid) knows its rows. A missing or failed cover is the designed ui/Cover tile (FE-D08).
 */
export function Tile({ to, onOpen, openLabel, cover, seed, title, sub, badge, overlay, action, blur }: TileProps) {
  const body = (
    <>
      <span className={blur ? 'sh-tile-cover sh-tile-cover--blur' : 'sh-tile-cover'}>
        <Cover src={cover} seed={seed} label={title} size={200} fluid />
        {badge && <span className="sh-badge">{badge}</span>}
        {overlay}
      </span>
      <span className="sh-tile-txt">
        <span className="sh-tile-t" lang={langOf(title)}>{title}</span>
        {sub != null && <span className="sh-tile-s">{sub}</span>}
      </span>
    </>
  )
  return (
    <div className="sh-tile">
      {to ? <Link to={to} className="sh-tile-hit" aria-label={openLabel}>{body}</Link>
        : onOpen ? <button type="button" className="sh-tile-hit" onClick={e => onOpen(e.currentTarget)} aria-label={openLabel}>{body}</button>
        : <div className="sh-tile-hit">{body}</div>}
      {action && <div className="sh-tile-act">{action}</div>}
    </div>
  )
}
