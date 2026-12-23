import { useMemo, type ReactNode } from 'react'
import { Skeleton } from '../ui'
import { useDesktop, useWide } from '../shell/useDesktop'
import { useWidth, useWindowed } from '../music/useWindowed'
import './shelf.css'

// The shelves of Phim / Sách / Truyện tranh: a windowed grid of tiles (FE-P13 / FE-P01: 2,800 comics
// would otherwise put ~30,000 nodes on the page), optionally in titled sections (a film series).
// Every row has a fixed height (cover + the tile's fixed text block), so windowing needs no measuring
// and the shell's scroll restoration lands on the same row.

export type ShelfSection<T> = { key: string; title?: string; count?: string; lang?: string; items: T[] }
type Row<T> = { head: ShelfSection<T> } | { items: T[]; key: string }

export function PosterGrid<T>({ sections, itemKey, render, shape = 'book', label }: {
  sections: ShelfSection<T>[]
  itemKey: (item: T) => string
  render: (item: T) => ReactNode
  /** book = 3:4 cover (books, comics) · wide = 16:9 frame (films) */
  shape?: 'book' | 'wide'
  /** Accessible name of the grid (t() string). */
  label: string
}) {
  const desktop = useDesktop()
  const [boxRef, boxW] = useWidth<HTMLDivElement>()
  const big = useWide()
  const wide = shape === 'wide'
  const gapX = desktop ? 22 : 12, gapY = desktop ? 28 : 20
  const min = wide ? (big ? 300 : desktop ? 240 : 150) : (big ? 190 : desktop ? 160 : 100)
  const inner = Math.max(200, boxW || 360)
  const cols = Math.max(2, Math.floor((inner + gapX) / (min + gapX)))
  const tileW = (inner - (cols - 1) * gapX) / cols
  // text block under the cover: fixed in shelf.css (.sh-tile-txt), so the row height is known
  const rowH = Math.round(tileW * (wide ? 9 / 16 : 4 / 3) + (wide ? TEXT_H_WIDE : TEXT_H) + gapY)
  const headH = desktop ? 60 : 52

  const rows = useMemo(() => {
    const out: Row<T>[] = []
    for (const s of sections) {
      if (s.title) out.push({ head: s })
      for (let i = 0; i < s.items.length; i += cols) out.push({ items: s.items.slice(i, i + cols), key: `${s.key}:${itemKey(s.items[i])}` })
    }
    return out
  }, [sections, cols, itemKey])

  const { listRef, v, margin } = useWindowed({ count: rows.length, size: i => 'head' in rows[i] ? headH : rowH, overscan: 2, key: `${cols}|${rowH}|${headH}|${rows.length}` })

  return (
    <div ref={boxRef} className={`sh-grid sh-grid--${shape}`}>
      <div ref={listRef} className="sh-vlist" style={{ height: v.getTotalSize() }} role="list" aria-label={label} data-shelf-grid="">
        {v.getVirtualItems().map(it => {
          const r = rows[it.index]
          const style = { height: it.size, transform: `translateY(${it.start - margin}px)` }
          if ('head' in r) return (
            <h2 key={'h' + r.head.key} className="sh-vitem sh-sec ui-h2" style={style} lang={r.head.lang}>
              <span className="u-truncate">{r.head.title}</span>
              {r.head.count && <span className="sh-sec-n">{r.head.count}</span>}
            </h2>
          )
          return (
            <div key={r.key} className="sh-vitem sh-row" style={{ ...style, gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, columnGap: gapX }}>
              {r.items.map(x => <div key={itemKey(x)} role="listitem" className="sh-cell">{render(x)}</div>)}
            </div>
          )
        })}
      </div>
    </div>
  )
}

/** 8 gap + 2 title lines (40) + 1 sub line (18): keep in step with .sh-tile-txt in shelf.css */
const TEXT_H = 66
/** films: one title line ("Tập 3"): 8 + 20 + 18 */
const TEXT_H_WIDE = 46

/** Static placeholder tiles while a shelf loads (no infinite animation, FE-P10). */
export function PosterSkeleton({ shape = 'book', count = 6 }: { shape?: 'book' | 'wide'; count?: number }) {
  return (
    <div className={`sh-skel sh-skel--${shape}`} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="sh-skel-tile">
          <Skeleton shape="block" className="sh-skel-cover" />
          <Skeleton width={`${80 - (i * 13) % 30}%`} />
          <Skeleton width={`${46 - (i * 7) % 16}%`} height={10} />
        </div>
      ))}
    </div>
  )
}
