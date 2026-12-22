import { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { fetchArtists } from '../api'
import { paths, ROUTES } from '../routes'
import { Button, Cover, EmptyState, PageHeader, SkeletonRows } from '../ui'
import { useDesktop } from '../shell/useDesktop'
import { Scrubber } from '../music/Scrubber'
import { sectioned } from '../music/sections'
import { Hl, fold, langOf, useNames } from '../music/text'
import { LinkRow } from '../music/tiles'
import { sectionHeads, stuckHead, useWindowed } from '../music/useWindowed'

// Nghệ sĩ (/music/artists): all ~1,000 artists A–Z in one windowed list with the right-edge scrubber.
// ?q= (from the desktop sidebar search) filters by name.
const ROW = 62

export default function ArtistsPage() {
  const { t, i18n } = useTranslation()
  const names = useNames()
  const desktop = useDesktop()
  const navigate = useNavigate()
  const { data: artists = [], isLoading, isError, refetch } = useQuery({ queryKey: ['artists'], queryFn: fetchArtists, staleTime: 5 * 60_000 })
  const [params, setParams] = useSearchParams()
  const q = (params.get('q') ?? '').trim()
  const fq = fold(q)

  const { rows, secs } = useMemo(() => sectioned(fq ? artists.filter(a => fold(a.name).includes(fq)) : artists, a => names.artist(a.name)), [artists, fq, names])
  const H = desktop ? 40 : 36
  const { listRef, v, margin } = useWindowed({ count: rows.length, size: i => 'sec' in rows[i] ? H : ROW, key: `${fq}|${H}|${rows.length}` })
  const heads = useMemo(() => sectionHeads(rows, H, () => ROW), [rows, H])
  const stuck = stuckHead(heads, (v.scrollOffset ?? 0) - margin)
  const nf = new Intl.NumberFormat(i18n.language === 'en' ? 'en' : 'vi')
  const scrub = secs.length > 1

  return (
    <div className={scrub ? 'mu-page mu-has-scrub' : 'mu-page'}>
      <PageHeader title={t('nav.artists')} count={artists.length ? nf.format(artists.length) : undefined} onBack={() => navigate(ROUTES.music)} backLabel={t('shell.library')} />
      {q && (
        <div className="mu-filter">
          <span>{t('music.filter_on', { q })}</span>
          <Button variant="ghost" icon="close" onClick={() => setParams(p => { p.delete('q'); return p }, { replace: true })}>{t('music.filter_clear')}</Button>
        </div>
      )}
      {isLoading ? <SkeletonRows count={10} /> : isError ? (
        <EmptyState icon="artists" title={t('music.load_failed')} action={<Button variant="solid" onClick={() => refetch()}>{t('music.retry')}</Button>} />
      ) : !rows.length ? (
        <EmptyState icon="search" title={t('search.none', { q })}>{t('search.none_hint')}</EmptyState>
      ) : (
        <>
          {stuck && <div className="mu-shead mu-sticky" aria-hidden="true" lang={langOf(stuck.sec)}>{stuck.sec}</div>}
          <div ref={listRef} className="mu-vlist" style={{ height: v.getTotalSize() }} data-artists-list="">
            {v.getVirtualItems().map(it => {
              const r = rows[it.index]
              const style = { height: it.size, transform: `translateY(${it.start - margin}px)` }
              if ('sec' in r) return <h2 key={'s' + r.sec} className="mu-vitem mu-shead" style={style} lang={langOf(r.sec)} data-sec={r.sec}>{r.sec}</h2>
              const a = r.item, name = names.artist(a.name)
              return (
                <div key={a.id} className="mu-vitem" style={style}>
                  <LinkRow to={paths.artist(a.id)} round cover={<Cover src={a.image_url} seed={a.id} label={name} size={48} round />} title={<span lang={langOf(name)}><Hl text={name} q={q} /></span>} />
                </div>
              )
            })}
          </div>
          {scrub && <Scrubber secs={secs} onJump={sec => { const h = heads.find(x => x.sec === sec); if (h) v.scrollToIndex(h.i, { align: 'start' }) }} />}
        </>
      )}
    </div>
  )
}
