import { memo, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import { Icon, type IconName } from './Icon'
import './TrackRow.css'

export type TrackRowProps = {
  trackId: string
  /** Title (string or highlighted nodes). Junk titles: the caller renders its "Bài chưa có tên" form. */
  title: ReactNode
  /** Sub-line (artist, or album on artist pages). */
  sub?: ReactNode
  /** Lead: usually <Cover size={48} …/>, or a track number. */
  lead: ReactNode
  /** Phone-only tail of the sub-line, e.g. " · 3:47" (desktop shows `cols` instead). */
  subTail?: ReactNode
  /** Desktop-only extra columns (album, duration…), each a <span className="ui-row-col">. */
  cols?: ReactNode
  /** Accessible name of the main control, e.g. t('…play', { title, artist }). Required. */
  playLabel: string
  onPlay: () => void
  /** The ONE secondary button (FE-A09): ⋯ menu by default, or `moreIcon="close"` in the queue. */
  onMore?: (e: MouseEvent<HTMLButtonElement>) => void
  moreLabel?: string
  moreIcon?: IconName
  /** Set while the row's menu is open (aria-expanded on the ⋯ button). */
  moreOpen?: boolean
  current?: boolean
  /** Equaliser bars move only while playing; paused = still (FE-P10). */
  playing?: boolean
  lang?: string
  style?: CSSProperties
  className?: string
}

/**
 * A song row: the whole row is ONE button that plays (thumb anywhere on it), plus at most one
 * secondary ⋯ button of 44×44 (FE-A09). Hooks for checks: [data-track-row] on the row,
 * [data-row-main] on the play button, [data-row-more] on the ⋯ button, data-current when playing.
 * Memoised: in a windowed list of 2,900 rows pass stable callbacks.
 */
export const TrackRow = memo(function TrackRow(p: TrackRowProps) {
  const cls = ['ui-row', p.current && 'is-current', p.current && p.playing && 'is-playing', p.className].filter(Boolean).join(' ')
  return (
    <div className={cls} style={p.style} data-track-row="" data-track-id={p.trackId} data-current={p.current ? '' : undefined}>
      <button type="button" className="ui-row-main" data-row-main="" aria-label={p.playLabel} aria-current={p.current ? 'true' : undefined} onClick={p.onPlay}>
        <span className="ui-row-lead">
          {p.lead}
          {p.current && <span className="ui-row-eq" aria-hidden="true"><i /><i /><i /></span>}
        </span>
        <span className="ui-row-txt">
          <span className="ui-row-title" lang={p.lang}>{p.title}</span>
          {(p.sub || p.subTail) && <span className="ui-row-sub">{p.sub}{p.subTail && <span className="ui-row-tail">{p.subTail}</span>}</span>}
        </span>
        {p.cols}
      </button>
      {p.onMore && p.moreLabel && (
        <button
          type="button" className="ui-row-more" data-row-more="" aria-label={p.moreLabel}
          aria-haspopup={p.moreIcon && p.moreIcon !== 'more' ? undefined : 'menu'} aria-expanded={p.moreOpen}
          onClick={p.onMore}
        >
          <Icon name={p.moreIcon ?? 'more'} />
        </button>
      )}
    </div>
  )
})
