import type { CSSProperties } from 'react'
import './Skeleton.css'

export type SkeletonProps = {
  shape?: 'line' | 'block' | 'circle'
  width?: number | string
  height?: number | string
  className?: string
  style?: CSSProperties
}

/** Static placeholder; its sheen sweeps twice then stops (no infinite animation, FE-P10). */
export function Skeleton({ shape = 'line', width, height, className, style }: SkeletonProps) {
  return <span aria-hidden="true" className={`ui-skel ui-skel--${shape}${className ? ' ' + className : ''}`} style={{ width, height, ...style }} />
}

/** Placeholder rows shaped like TrackRow (cover + two lines). */
export function SkeletonRows({ count = 8 }: { count?: number }) {
  return (
    <div className="ui-skel-rows" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div className="ui-skel-row" key={i}>
          <Skeleton shape="block" width={48} height={48} />
          <span className="ui-skel-txt">
            <Skeleton width={`${62 - (i * 13) % 30}%`} />
            <Skeleton width={`${38 - (i * 7) % 16}%`} height={10} />
          </span>
        </div>
      ))}
    </div>
  )
}
