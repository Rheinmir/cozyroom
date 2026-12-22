import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { createPortal } from 'react-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import {
  searchMangaDex, searchEHentai,
  fetchMangaChapters, fetchMangaPages,
  fetchEHentaiDetail, fetchEHentaiPages,
  fetchDownloads, deleteDownload, retryDownload,
  enqueueEHDownload, enqueueMDDownload, fetchLocalChapters,
  type ComicResult, type EHentaiPage, type ComicsDownload, type LocalChapter,
} from '../api'
import { API } from '../endpoints'
import { Button, Chip, Cover, EmptyState, Icon, IconButton, Menu, MenuItem, PageHeader, Segmented, Sheet, Skeleton, SkeletonRows } from '../ui'
import { setAppInert } from '../ui/Sheet'
import { useDesktop } from '../shell/useDesktop'
import { langOf } from '../music/text'
import { PosterGrid, PosterSkeleton } from '../shelf/PosterGrid'
import { Tile } from '../shelf/Tile'
import { useOwnerAsk } from '../shelf/ownerAsk'
import './ComicsPage.css'

type Source = 'md' | 'eh'
type ViewMode = 'scroll' | 'page'
type DlFilter = 'all' | 'done' | 'downloading' | 'failed' | 'idle'
/** A MangaDex chapter, or (E-Hentai) one page of a gallery. */
type Chapter = { id: string; title?: string; chapter?: string; volume?: string; group?: string; index?: number }
type Reading = { title?: string; chapter?: string; dlId?: string; dl?: ComicsDownload } & Partial<Chapter>

// Site names (not words to translate).
const SOURCE_NAME: Record<Source, string> = { md: 'MangaDex', eh: 'E-Hentai' }
const FILTERS: DlFilter[] = ['all', 'done', 'downloading', 'failed', 'idle']

function dlCoverSrc(dl: ComicsDownload): string {
  if (!dl.cover) return ''
  if (dl.cover.startsWith('/')) return dl.cover
  if (dl.source === 'eh') return `${API}/scraper/eh/image?url=${encodeURIComponent(dl.cover)}`
  return `${API}/scraper/md/img?url=${encodeURIComponent(dl.cover)}`
}

// Truyện tranh (/read/comics): the comics the server found or downloaded (MangaDex, and E-Hentai behind the
// owner password), a search on the chosen site, a title's chapters, and a full-screen reader
// (scroll or page by page; ← → and Esc on a keyboard). The saved shelf is windowed (thousands of titles).
export default function ComicsPage() {
  const { t, i18n } = useTranslation()
  const desktop = useDesktop()
  const owner = useOwnerAsk()
  const [source, setSource] = useState<Source>('md')
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<ComicResult[]>([])
  const [loading, setLoading] = useState(false)
  const [searchActive, setSearchActive] = useState(false)
  const [searched, setSearched] = useState('')
  const [selected, setSelected] = useState<ComicResult | null>(null)
  const [chapterList, setChapterList] = useState<Chapter[]>([])
  const [pages, setPages] = useState<string[]>([])
  const [reading, setReading] = useState<Reading | null>(null)
  const [loadError, setLoadError] = useState('')
  const [viewMode, setViewMode] = useState<ViewMode>('scroll')
  const [currentPageIdx, setCurrentPageIdx] = useState(0)
  const queryClient = useQueryClient()
  const { data: downloads = [], isLoading: dlLoading } = useQuery({
    queryKey: ['comics-downloads'],
    queryFn: async () => (await fetchDownloads()) ?? [],
    staleTime: 30_000,
    // Keep polling while anything is actively queued/downloading; otherwise rely on cache.
    refetchInterval: query => {
      const list = query.state.data ?? []
      return list.some(d => d.status === 'queued' || d.status === 'downloading') ? 5000 : false
    },
  })
  const [dlFilter, setDlFilter] = useState<DlFilter>('all')
  const [imgErrors, setImgErrors] = useState(0)
  const [localChapters, setLocalChapters] = useState<LocalChapter[]>([])
  const [localChapterIdx, setLocalChapterIdx] = useState<number | null>(null)
  const [enqueueing, setEnqueueing] = useState<string | null>(null)
  const [menu, setMenu] = useState<{ dl: ComicsDownload; at: HTMLElement } | null>(null)
  const nf = new Intl.NumberFormat(i18n.language === 'en' ? 'en' : 'vi')

  // Keyboard in the reader: ← → turn pages (page mode), Esc closes. A sheet over it takes Esc first.
  useEffect(() => {
    if (!reading) return
    const handler = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return
      if (e.key === 'Escape') { setReading(null); return }
      if (viewMode !== 'page') return
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') setCurrentPageIdx(i => Math.min(pages.length - 1, i + 1))
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') setCurrentPageIdx(i => Math.max(0, i - 1))
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [reading, viewMode, pages.length])

  const handleSourceChange = async (s: Source) => {
    if (s === 'eh' && !await owner.ensure(t('comics.owner_title'), t('comics.owner_desc'))) return
    setSource(s)
    setSelected(null)
    setSearchActive(false)
    setResults([])
    setQuery('')
    setDlFilter('all')
  }

  const handleSearch = async () => {
    if (!query.trim()) {
      setSearchActive(false)
      setResults([])
      return
    }
    setLoading(true)
    setLoadError('')
    setResults([])
    setSelected(null)
    setChapterList([])
    setSearchActive(true)
    setSearched(query.trim())
    try {
      const data = source === 'md' ? await searchMangaDex(query) : await searchEHentai(query)
      setResults(data.results || [])
    } catch (e) {
      setLoadError((e as Error).message || t('comics.search_failed'))
    } finally {
      setLoading(false)
    }
  }

  const handleBackToDownloads = () => {
    setSearchActive(false)
    setQuery('')
    setResults([])
    setSelected(null)
    setLoadError('')
  }

  const handleSelect = async (item: ComicResult) => {
    setSelected(item)
    setChapterList([])
    setPages([])
    setLoadError('')
    setLoading(true)
    try {
      if (source === 'md') {
        const chs = await fetchMangaChapters(item.id)
        setChapterList(chs || [])
      } else {
        const detail = await fetchEHentaiDetail(item.link)
        setSelected({ ...item, ...detail })
        const pg = await fetchEHentaiPages(item.link)
        setChapterList((pg || []).map((p: EHentaiPage) => ({ id: p.link, title: t('comics.page_n', { n: p.index }), index: p.index })))
      }
    } catch (e) {
      setLoadError((e as Error).message || t('comics.detail_failed'))
    } finally {
      setLoading(false)
    }
  }

  const handleChapter = async (ch: Chapter, startIdx?: number) => {
    // reader title: "Series · Chương 3" (MangaDex), the gallery name (E-Hentai)
    const series = selected?.title || selected?.name || ''
    const part = source === 'md' ? [ch.chapter ? t('comics.chapter_n', { n: ch.chapter }) : '', ch.title].filter(Boolean).join(' · ') : ''
    setReading({ ...ch, title: [series, part].filter(Boolean).join(' · ') || ch.title || ch.chapter })
    setPages([])
    setImgErrors(0)
    setLoadError('')
    setLocalChapters([])
    setLocalChapterIdx(null)
    if (source === 'md') {
      setLoading(true)
      try {
        const imgs = await fetchMangaPages(ch.id)
        setPages(imgs || [])
        setCurrentPageIdx(0)
      } catch (e) {
        setLoadError((e as Error).message || t('comics.pages_failed'))
      } finally {
        setLoading(false)
      }
    } else {
      const idx = startIdx != null ? startIdx : (ch.index != null ? ch.index - 1 : 0)
      setPages(chapterList.map(p => `${API}/scraper/eh/image?url=${encodeURIComponent(p.id)}`))
      setCurrentPageIdx(Math.max(0, idx))
    }
  }

  const openLocalChapter = (dlId: string, ch: LocalChapter) => {
    setPages(Array.from({ length: ch.page_count }, (_, i) =>
      `${API}/scraper/local/${dlId}/${ch.id}/${String(i + 1).padStart(4, '0')}.jpg`,
    ))
    setCurrentPageIdx(0)
    setImgErrors(0)
  }

  const handleReadLocal = async (dl: ComicsDownload) => {
    setImgErrors(0)

    // Idle EH card → read online via proxy (same as search result flow)
    if (dl.status === 'idle' && dl.source === 'eh') {
      const gid = dl.id.replace('eh_', '')
      const galleryUrl = `https://e-hentai.org/g/${gid}/${dl.token || ''}/`
      setReading({ title: dl.title })
      setPages([])
      setLocalChapters([])
      setLocalChapterIdx(null)
      setCurrentPageIdx(0)
      setLoading(true)
      try {
        const pg = await fetchEHentaiPages(galleryUrl)
        setPages((pg || []).map(p => `${API}/scraper/eh/image?url=${encodeURIComponent(p.link)}`))
      } catch (e) {
        setLoadError((e as Error).message || t('comics.pages_failed'))
        setReading(null)
      } finally {
        setLoading(false)
      }
      return
    }

    if (dl.status !== 'done') return

    if (dl.source === 'md') {
      // Load chapter list for MD manga
      try {
        const chs = await fetchLocalChapters(dl.id)
        if (chs && chs.length > 0) {
          setLocalChapters(chs)
          setLocalChapterIdx(0)
          openLocalChapter(dl.id, chs[0])
          setReading({ title: dl.title, dlId: dl.id, dl })
          return
        }
      } catch { /* fall back to the flat page list */ }
    }

    // EH or MD fallback: flat page list
    if (dl.page_count === 0) return
    setPages(Array.from({ length: dl.page_count }, (_, i) =>
      `${API}/scraper/local/${dl.id}/${String(i + 1).padStart(4, '0')}.jpg`,
    ))
    setReading({ title: dl.title })
    setCurrentPageIdx(0)
    setLocalChapters([])
    setLocalChapterIdx(null)
  }

  const handleDeleteDl = async (id: string) => {
    await deleteDownload(id)
    queryClient.setQueryData<ComicsDownload[]>(['comics-downloads'], prev => prev?.filter(d => d.id !== id))
  }

  const handleRetryDl = async (id: string) => {
    await retryDownload(id)
    queryClient.setQueryData<ComicsDownload[]>(['comics-downloads'], prev => prev?.map(d => d.id === id ? { ...d, status: 'queued', error: '' } : d))
  }

  const handleDownloadDl = async (dl: ComicsDownload) => {
    if (enqueueing === dl.id) return
    setEnqueueing(dl.id)
    try {
      if (dl.source === 'eh') {
        const gid = dl.id.replace('eh_', '')
        await enqueueEHDownload(gid, dl.token || gid)
      } else {
        const mangaId = dl.id.replace('md_', '')
        await enqueueMDDownload(mangaId)
      }
      queryClient.setQueryData<ComicsDownload[]>(['comics-downloads'], prev => prev?.map(d => d.id === dl.id ? { ...d, status: 'queued' } : d))
    } catch (err) {
      console.error('enqueue error', err)
    } finally {
      setEnqueueing(null)
    }
  }

  const handleDownloadSelected = async () => {
    if (!selected) return
    setEnqueueing('selected')
    try {
      if (source === 'eh') {
        const gid = selected.id
        const token = selected.token || ''
        await enqueueEHDownload(gid, token)
        // Update local record status if exists
        queryClient.setQueryData<ComicsDownload[]>(['comics-downloads'], prev => prev?.map(d => d.id === 'eh_' + gid ? { ...d, status: 'queued' } : d))
      } else {
        await enqueueMDDownload(selected.id)
        queryClient.setQueryData<ComicsDownload[]>(['comics-downloads'], prev => prev?.map(d => d.id === 'md_' + selected.id ? { ...d, status: 'queued' } : d))
      }
    } catch (err) {
      console.error('enqueue error', err)
    } finally {
      setEnqueueing(null)
    }
  }

  const sourceDownloads = downloads.filter(d => d.source === source)
  const shownDownloads = dlFilter === 'all' ? sourceDownloads : sourceDownloads.filter(d => d.status === dlFilter)

  // Detect if selected manga is already downloaded/queued
  const selectedDlId = selected ? (source === 'eh' ? 'eh_' + selected.id : 'md_' + selected.id) : null
  const selectedDl = selectedDlId ? downloads.find(d => d.id === selectedDlId) : null
  const canDownload = !selectedDl || selectedDl.status === 'idle' || selectedDl.status === 'failed'

  const filterName: Record<DlFilter, string> = {
    all: t('comics.f_all'), done: t('comics.f_done'), downloading: t('comics.f_downloading'), failed: t('comics.f_failed'), idle: t('comics.f_idle'),
  }
  const statusLine = (dl: ComicsDownload) =>
    dl.status === 'done' ? t('comics.saved_pages', { n: nf.format(dl.page_count) })
      : dl.status === 'downloading' ? t('comics.downloading_of', { n: nf.format(dl.downloaded), total: nf.format(dl.page_count) })
      : dl.status === 'queued' ? t('comics.queued')
      : dl.status === 'failed' ? t('comics.failed')
      : dl.source === 'eh' ? t('comics.idle_eh') : t('comics.idle')
  const readable = (dl: ComicsDownload) => dl.status === 'done' || (dl.status === 'idle' && dl.source === 'eh')

  const downloadTile = (dl: ComicsDownload) => {
    const pct = dl.page_count > 0 ? Math.round(dl.downloaded / dl.page_count * 100) : 0
    const overlay = dl.status === 'downloading' ? (
      <span className="sh-status"><span>{pct}%</span><span className="sh-bar"><i style={{ transform: `scaleX(${pct / 100})` }} /></span></span>
    ) : dl.status === 'queued' ? <span className="sh-status"><Icon name="download" /><span>{t('comics.queued')}</span></span>
      : dl.status === 'failed' ? <span className="sh-status sh-status--bad"><span>{t('comics.failed')}</span></span>
      : undefined
    const more = (el: HTMLElement) => setMenu({ dl, at: el })
    return (
      <Tile
        seed={dl.id} cover={dlCoverSrc(dl)} title={dl.title} sub={statusLine(dl)} overlay={overlay}
        onOpen={el => readable(dl) ? handleReadLocal(dl) : more(el)}
        openLabel={readable(dl) ? t('comics.read_title', { title: dl.title }) : t('comics.options_for', { title: dl.title })}
        action={<IconButton icon="more" className="sh-more" label={t('comics.options_for', { title: dl.title })} onClick={e => more(e.currentTarget)} />}
      />
    )
  }

  const resultTile = (item: ComicResult) => {
    const name = item.title || item.name || ''
    const on = selected?.id === item.id && selected?.link === item.link
    return (
      <div className={on ? 'cm-pick cm-pick--on' : 'cm-pick'}>
        <Tile
          seed={item.id || item.link} cover={item.cover} title={name}
          sub={[item.uploader || (item as { author?: string }).author, item.year].filter(Boolean).join(' · ') || (item.pages ? t('comics.n_pages', { n: item.pages }) : SOURCE_NAME[source])}
          onOpen={() => handleSelect(item)} openLabel={t('comics.open_title', { title: name })}
        />
      </div>
    )
  }

  const detail = selected && (
    <ComicDetail
      item={selected} source={source} chapters={chapterList} loading={loading} error={loadError}
      canDownload={canDownload} enqueueing={enqueueing === 'selected'} localDone={selectedDl?.status === 'done' ? selectedDl : null}
      onBack={desktop ? undefined : () => { setSelected(null); setLoadError('') }}
      onRead={(ch, i) => handleChapter(ch, i)} onDownload={handleDownloadSelected}
      onReadLocal={dl => handleReadLocal(dl)}
    />
  )

  return (
    <div className="sh-page cm-page">
      <PageHeader title={t('nav.comics')} count={sourceDownloads.length ? nf.format(sourceDownloads.length) : undefined} />
      <div className="cm-top">
        <Segmented<Source>
          className="cm-src" label={t('comics.source')} value={source} onChange={handleSourceChange}
          options={[{ value: 'md', label: SOURCE_NAME.md }, { value: 'eh', label: `${SOURCE_NAME.eh} · ${t('books.badge_nsfw')}` }]}
        />
        <form className="cm-search" role="search" onSubmit={e => { e.preventDefault(); handleSearch() }}>
          <input
            className="sh-field" type="search" enterKeyHint="search" autoComplete="off" value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder={t('comics.search_on', { site: SOURCE_NAME[source] })} aria-label={t('comics.search_on', { site: SOURCE_NAME[source] })}
          />
          <Button variant="solid" type="submit" disabled={loading && !reading}>{t('comics.search')}</Button>
        </form>
      </div>

      {!searchActive ? (
        <>
          {sourceDownloads.length > 0 && (
            <div className="sh-tools" role="group" aria-label={t('comics.filter')}>
              {FILTERS.map(f => {
                const count = f === 'all' ? sourceDownloads.length : sourceDownloads.filter(d => d.status === f).length
                if (f !== 'all' && count === 0) return null
                return (
                  <Chip key={f} pressed={dlFilter === f} onClick={() => setDlFilter(f)}>
                    {filterName[f]} <span className="sh-chip-n">{nf.format(count)}</span>
                  </Chip>
                )
              })}
            </div>
          )}
          {dlLoading || (loading && !reading) ? <PosterSkeleton count={9} />
            : loadError && !reading ? <EmptyState icon="comic" title={t('comics.pages_failed')} action={<Button variant="soft" onClick={() => setLoadError('')}>{t('comics.back_saved')}</Button>}>{loadError}</EmptyState>
            : shownDownloads.length === 0 ? <EmptyState icon="download" title={t('comics.empty')}>{t('comics.empty_hint')}</EmptyState>
            : <PosterGrid sections={[{ key: `${source}-${dlFilter}`, items: shownDownloads }]} label={t('comics.saved')} itemKey={d => d.id} render={downloadTile} />}
        </>
      ) : (
        <>
          <div className="cm-results-bar">
            <Button variant="ghost" icon="chevron-left" onClick={handleBackToDownloads}>{t('comics.back_saved')}</Button>
            {!loading && !loadError && <span className="cm-results-n">{t('comics.n_results', { n: nf.format(results.length), q: searched })}</span>}
          </div>
          <div className={desktop ? 'cm-split' : undefined}>
            {(desktop || !selected) && (
              <div className="cm-results">
                {loading && !results.length ? <PosterSkeleton count={9} />
                  : loadError && !selected ? <EmptyState icon="comic" title={t('comics.search_failed')}>{loadError}</EmptyState>
                  : !results.length ? <EmptyState icon="search" title={t('comics.no_results', { q: searched })}>{t('comics.no_results_hint')}</EmptyState>
                  : <PosterGrid sections={[{ key: 'r', items: results }]} label={t('comics.results')} itemKey={r => `${r.id}|${r.link}`} render={resultTile} />}
              </div>
            )}
            {desktop ? (
              <aside className="cm-aside" aria-label={t('comics.details')}>
                {detail || <p className="cm-aside-hint">{t('comics.pick_hint')}</p>}
              </aside>
            ) : detail}
          </div>
        </>
      )}

      {reading && (
        <ComicReader
          title={reading.title || reading.chapter || ''} pages={pages} loading={loading} error={loadError}
          viewMode={viewMode} onViewMode={setViewMode} index={currentPageIdx} onIndex={setCurrentPageIdx}
          imgErrors={imgErrors} onImgError={() => setImgErrors(n => n + 1)}
          chapters={reading.dlId && localChapters.length > 1 ? localChapters : []} chapterIdx={localChapterIdx ?? 0}
          onChapter={idx => { setLocalChapterIdx(idx); openLocalChapter(reading.dlId!, localChapters[idx]) }}
          onClose={() => setReading(null)}
        />
      )}

      <Sheet
        open={!!menu} onClose={() => setMenu(null)} anchor={menu?.at} cancelLabel={t('ui.close')}
        label={menu ? t('comics.options_for', { title: menu.dl.title }) : ''}
        header={menu && <span className="cm-sheet-head"><strong className="u-truncate" lang={langOf(menu.dl.title)}>{menu.dl.title}</strong><span className="u-truncate">{statusLine(menu.dl)}</span></span>}
      >
        {menu && (
          <Menu label={t('comics.options_for', { title: menu.dl.title })}>
            {readable(menu.dl) && <MenuItem icon="book" onSelect={() => { const d = menu.dl; setMenu(null); handleReadLocal(d) }}>{t('comics.read')}</MenuItem>}
            {menu.dl.status === 'idle' && (
              <MenuItem icon="download" disabled={enqueueing === menu.dl.id} onSelect={() => { const d = menu.dl; setMenu(null); handleDownloadDl(d) }}>{t('comics.download')}</MenuItem>
            )}
            {menu.dl.status === 'failed' && <MenuItem icon="repeat" onSelect={() => { const d = menu.dl; setMenu(null); handleRetryDl(d.id) }}>{t('comics.retry')}</MenuItem>}
            {(menu.dl.status === 'done' || menu.dl.status === 'failed') && (
              <MenuItem icon="trash" danger onSelect={() => { const d = menu.dl; setMenu(null); handleDeleteDl(d.id) }}>{t('comics.delete')}</MenuItem>
            )}
            {(menu.dl.status === 'queued' || menu.dl.status === 'downloading') && <MenuItem icon="download" disabled onSelect={() => {}}>{statusLine(menu.dl)}</MenuItem>}
          </Menu>
        )}
      </Sheet>
      {owner.sheet}
    </div>
  )
}

/** A search result: cover, facts, "Đọc từ đầu" / "Tải về", and its chapters (MangaDex) or pages (E-Hentai). */
function ComicDetail({ item, source, chapters, loading, error, canDownload, enqueueing, localDone, onBack, onRead, onDownload, onReadLocal }: {
  item: ComicResult; source: Source; chapters: Chapter[]; loading: boolean; error: string
  canDownload: boolean; enqueueing: boolean; localDone: ComicsDownload | null
  onBack?: () => void; onRead: (ch: Chapter, i?: number) => void; onDownload: () => void; onReadLocal: (dl: ComicsDownload) => void
}) {
  const { t } = useTranslation()
  const title = item.title || item.name || ''
  const tags = source === 'eh' && item.tags ? (Array.isArray(item.tags) ? item.tags : [item.tags]).slice(0, 8) : []
  const chName = (ch: Chapter, i: number) => {
    if (source === 'eh') return ch.title || t('comics.page_n', { n: i + 1 })
    const num = ch.chapter ? t('comics.chapter_n', { n: ch.chapter }) : ''
    return [num, ch.title].filter(Boolean).join(' · ') || t('comics.chapter_n', { n: i + 1 })
  }
  return (
    <section className="cm-detail">
      {onBack && <Button variant="ghost" icon="chevron-left" className="cm-detail-back" onClick={onBack}>{t('comics.results')}</Button>}
      <div className="cm-d-head">
        <span className="cm-d-cover"><Cover src={item.cover} seed={item.id || item.link} label={title} size={120} fluid /></span>
        <div className="cm-d-facts">
          <h2 className="cm-d-title" lang={langOf(title)}>{title}</h2>
          {item.uploader && <p>{item.uploader}</p>}
          {item.pages !== undefined && <p>{t('comics.n_pages', { n: item.pages })}</p>}
          {item.rating && <p>{t('comics.rating', { r: item.rating })}</p>}
          {tags.length > 0 && <ul className="cm-tags">{tags.map(x => <li key={x}>{x}</li>)}</ul>}
        </div>
      </div>
      {chapters.length > 0 && (
        <div className="cm-d-act">
          <Button variant="solid" icon="play" onClick={() => onRead(chapters[0], 0)}>{t('comics.start')}</Button>
          {canDownload && (
            <Button variant="soft" icon="download" onClick={onDownload} disabled={enqueueing}>
              {enqueueing ? t('comics.queueing') : source === 'md' ? t('comics.download_all') : t('comics.download')}
            </Button>
          )}
          {localDone && <Button variant="soft" icon="offline" onClick={() => onReadLocal(localDone)}>{t('comics.read_local')}</Button>}
        </div>
      )}
      {error ? <EmptyState icon="comic" title={t('comics.detail_failed')}>{error}</EmptyState>
        : loading ? <SkeletonRows count={5} />
        : (
          <>
            <h3 className="ui-eyebrow cm-d-n">{source === 'md' ? t('comics.n_chapters', { n: chapters.length }) : t('comics.n_pages', { n: chapters.length })}</h3>
            <div className={source === 'md' ? 'cm-chapters' : 'cm-pages'}>
              {chapters.map((ch, i) => (
                <button key={`${ch.id}|${i}`} type="button" className="cm-ch" onClick={() => onRead(ch)}>
                  <span className="u-truncate">{chName(ch, i)}</span>
                  {source === 'md' && ch.group && <span className="cm-ch-sub u-truncate">{ch.group}</span>}
                </button>
              ))}
            </div>
          </>
        )}
    </section>
  )
}

/** Full-screen reader over everything (portal; the app behind is inert while it is open, focus comes back after). */
function ComicReader({ title, pages, loading, error, viewMode, onViewMode, index, onIndex, imgErrors, onImgError, chapters, chapterIdx, onChapter, onClose }: {
  title: string; pages: string[]; loading: boolean; error: string
  viewMode: ViewMode; onViewMode: (m: ViewMode) => void; index: number; onIndex: (f: (i: number) => number) => void
  imgErrors: number; onImgError: () => void
  chapters: LocalChapter[]; chapterIdx: number; onChapter: (i: number) => void; onClose: () => void
}) {
  const { t } = useTranslation()
  const closeRef = useRef<HTMLButtonElement>(null)
  const [pick, setPick] = useState<HTMLElement | null>(null)
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    setAppInert(true)
    closeRef.current?.focus({ preventScroll: true })
    return () => { setAppInert(false); if (opener?.isConnected) opener.focus({ preventScroll: true }) }
  }, [])
  const prev = () => onIndex(i => Math.max(0, i - 1))
  const next = () => onIndex(i => Math.min(pages.length - 1, i + 1))
  const onStage = (e: MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return
    const r = e.currentTarget.getBoundingClientRect(), x = (e.clientX - r.left) / r.width
    if (x < 0.3) prev(); else if (x > 0.7) next()
  }
  const allFailed = pages.length > 0 && imgErrors >= pages.length

  return createPortal(
    <div className="cm-rd" role="dialog" aria-modal="true" aria-label={title || t('nav.comics')} data-comic-reader="">
      <header className="cm-rd-bar">
        <IconButton ref={closeRef} icon="close" label={t('ui.close')} onClick={onClose} />
        <h2 className="cm-rd-title" lang={langOf(title)}>{title}</h2>
        {viewMode === 'page' && pages.length > 0 && <span className="cm-rd-n">{t('reader.page_of', { n: index + 1, total: pages.length })}</span>}
        <div className="cm-rd-tools">
        {chapters.length > 1 && (
          <Chip onClick={e => setPick(e.currentTarget)} aria-haspopup="dialog">
            {t('comics.chapter_of', { n: chapterIdx + 1, total: chapters.length })}
            <Icon name="chevron-down" className="sh-caret" />
          </Chip>
        )}
        <Segmented<ViewMode>
          className="cm-rd-mode" label={t('reader.mode')} value={viewMode} onChange={onViewMode}
          options={[{ value: 'scroll', label: t('reader.scroll') }, { value: 'page', label: t('comics.one_page') }]}
        />
        </div>
      </header>

      {loading ? <div className="cm-rd-wait"><Skeleton shape="block" className="cm-rd-skel" /></div>
        : error && !pages.length ? <EmptyState icon="comic" title={t('comics.pages_failed')}>{error}</EmptyState>
        : allFailed ? <EmptyState icon="offline" title={t('comics.images_failed')}>{t('comics.images_failed_hint')}</EmptyState>
        : viewMode === 'scroll' ? (
          <div className="cm-rd-scroll">
            {pages.map((src, i) => <img key={i} src={src} loading="lazy" alt={t('reader.page_n', { n: i + 1 })} onError={onImgError} />)}
          </div>
        ) : (
          <div className="cm-rd-page" onClick={onStage}>
            {pages[index]
              ? <img key={index} src={pages[index]} alt={t('reader.page_n', { n: index + 1 })} onError={onImgError} />
              : <EmptyState icon="offline" title={t('comics.image_failed')} />}
            <IconButton icon="chevron-left" variant="soft" className="cm-rd-prev" label={t('reader.prev')} onClick={prev} disabled={index === 0} />
            <IconButton icon="chevron-right" variant="soft" className="cm-rd-next" label={t('reader.next')} onClick={next} disabled={index >= pages.length - 1} />
          </div>
        )}

      <Sheet open={!!pick} onClose={() => setPick(null)} anchor={pick} label={t('comics.chapters')} cancelLabel={t('ui.close')} className="cm-rd-sheet">
        <Menu label={t('comics.chapters')}>
          {chapters.map((ch, i) => (
            <MenuItem key={ch.id} checked={i === chapterIdx} onSelect={() => { setPick(null); onChapter(i) }}>
              {t('comics.chapter_pages', { n: i + 1, p: ch.page_count })}
            </MenuItem>
          ))}
        </Menu>
      </Sheet>
    </div>,
    document.body,
  )
}
