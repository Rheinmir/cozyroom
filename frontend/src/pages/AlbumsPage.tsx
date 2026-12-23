import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { fetchAlbums } from '../api'
import { ROUTES } from '../routes'
import { Button, EmptyState, PageHeader } from '../ui'
import { useDesktop, useWide } from '../shell/useDesktop'
import { Scrubber } from '../music/Scrubber'
import { sectioned } from '../music/sections'
import { fold, langOf, useNames } from '../music/text'
import { AlbumTile, TileSkeleton } from '../music/tiles'
import { sectionHeads, stuckHead, useWidth, useWindowed } from '../music/useWindowed'
import type { Album } from '../types'

// Album (/music/albums): ~1,600 albums A–Z as a windowed grid (rows of tiles; FE-P13 / FE-P01), with the
// A–Z headers and the right-edge scrubber of the old A–Z rail. ?q= (desktop sidebar search) filters.
type Row = { sec: string } | { items: Album[] }
// text under a tile: 9 gap + 40 title (2 lines) + 18 artist (fixed in music.css)
const TEXT_H = 67

export default function AlbumsPage() {
  const { t, i18n } = useTranslation()
  const names = useNames()
  const desktop = useDesktop()
  const navigate = useNavigate()
  const { data: albums = [], isLoading, isError, refetch } = useQuery({ queryKey: ['albums', 'all'], queryFn: () => fetchAlbums(), staleTime: 5 * 60_000 })
  const [params, setParams] = useSearchParams()
  const q = (params.get('q') ?? '').trim()
  const fq = fold(q)
  const big = useWide()
  const [pageRef, pageW] = useWidth<HTMLDivElement>()

  const sec = useMemo(() => {
    const shown = fq ? albums.filter(a => fold(`${a.title} ${a.artist_name ?? ''}`).includes(fq)) : albums
    return sectioned(shown, a => names.album(a.title), a => names.artist(a.artist_name))
  }, [albums, fq, names])
  const scrub = sec.secs.length > 1

  // columns from the width: phone 2 (3 on a wide phone), desktop as many ≥ 160 px (wide: 200 px) tiles as fit
  const gapX = desktop ? 22 : 16, gapY = desktop ? 30 : 22
  const inner = Math.max(200, (pageW || 360) - (scrub ? (desktop ? 64 : 48) : 0))
  const min = big ? 200 : 160
  const cols = desktop ? Math.max(3, Math.floor((inner + gapX) / (min + gapX))) : inner >= 520 ? 3 : 2
  const tileW = (inner - (cols - 1) * gapX) / cols
  const rowH = Math.round(tileW + TEXT_H + gapY)
  const H = desktop ? 40 : 36

  const rows = useMemo(() => {
    const out: Row[] = []
    let run: Album[] = []
    const flush = () => { for (let i = 0; i < run.length; i += cols) out.push({ items: run.slice(i, i + cols) }); run = [] }
    for (const r of sec.rows) { if ('sec' in r) { flush(); out.push(r) } else run.push(r.item) }
    flush()
    return out
  }, [sec, cols])

  const { listRef, v, margin } = useWindowed({ count: rows.length, size: i => 'sec' in rows[i] ? H : rowH, overscan: 3, key: `${fq}|${cols}|${rowH}|${H}` })
  const heads = useMemo(() => sectionHeads(rows, H, () => rowH), [rows, H, rowH])
  const stuck = stuckHead(heads, (v.scrollOffset ?? 0) - margin)
  const nf = new Intl.NumberFormat(i18n.language === 'en' ? 'en' : 'vi')

  return (
    <div ref={pageRef} className={scrub ? 'mu-page mu-has-scrub' : 'mu-page'}>
      <PageHeader title={t('search.albums')} count={albums.length ? nf.format(albums.length) : undefined} onBack={() => navigate(ROUTES.music)} backLabel={t('shell.library')} />
      {q && (
        <div className="mu-filter">
          <span>{t('music.filter_on', { q })}</span>
          <Button variant="ghost" icon="close" onClick={() => setParams(p => { p.delete('q'); return p }, { replace: true })}>{t('music.filter_clear')}</Button>
        </div>
      )}
      {isLoading ? (
        <div className="mu-grid" aria-hidden="true">
          {Array.from({ length: 6 }, (_, i) => <TileSkeleton key={i} />)}
        </div>
      ) : isError ? (
        <EmptyState icon="album" title={t('music.load_failed')} action={<Button variant="solid" onClick={() => refetch()}>{t('music.retry')}</Button>} />
      ) : !rows.length ? (
        <EmptyState icon="search" title={t('search.none', { q })}>{t('search.none_hint')}</EmptyState>
      ) : (
        <>
          {stuck && <div className="mu-shead mu-sticky" aria-hidden="true" lang={langOf(stuck.sec)}>{stuck.sec}</div>}
          <div ref={listRef} className="mu-vlist" style={{ height: v.getTotalSize() }} data-albums-list="">
            {v.getVirtualItems().map(it => {
              const r = rows[it.index]
              const style = { height: it.size, transform: `translateY(${it.start - margin}px)` }
              if ('sec' in r) return <h2 key={'s' + r.sec} className="mu-vitem mu-shead" style={style} lang={langOf(r.sec)} data-sec={r.sec}>{r.sec}</h2>
              return (
                <div key={r.items[0].id} className="mu-vitem al-row" style={{ ...style, gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, columnGap: gapX }}>
                  {r.items.map(al => <AlbumTile key={al.id} al={al} />)}
                </div>
              )
            })}
          </div>
          {scrub && <Scrubber secs={sec.secs} onJump={s => { const h = heads.find(x => x.sec === s); if (h) v.scrollToIndex(h.i, { align: 'start' }) }} />}
        </>
      )}
    </div>
  )
}
