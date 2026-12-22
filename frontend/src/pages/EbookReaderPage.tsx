import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Document, Page, pdfjs } from 'react-pdf'
import 'react-pdf/dist/Page/AnnotationLayer.css'
import 'react-pdf/dist/Page/TextLayer.css'
import { fetchEbooks, type Ebook } from '../api'
import { ROUTES } from '../routes'
import { API } from '../endpoints'
import { Button, EmptyState, IconButton, Menu, MenuItem, Segmented, Sheet, Skeleton } from '../ui'
import { useDesktop } from '../shell/useDesktop'
import './EbookReaderPage.css'

pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`

type Book = Ebook & { progress?: string }
type EbookPage = { index: number; type: 'image' | 'html' }
type TocEntry = { label: string; spineIndex: number }
type Paper = 'light' | 'dark' | 'sepia'
type Mode = 'paged' | 'scroll'
type State = 'loading' | 'ready' | 'missing' | 'failed'
/** The usual "text appearance" glyph of readers (not a word to translate). */
const AA_GLYPH = 'Aa'

const getJson = <T,>(url: string) => fetch(url).then(r => { if (!r.ok) throw new Error(`${r.status} ${url}`); return r.json() as Promise<T> })

function HtmlPage({ id, index, fontSize, wide }: { id: string; index: number; fontSize: number; wide: boolean }) {
  const [html, setHtml] = useState('')
  useEffect(() => {
    fetch(`${API}/ebooks/${id}/page/${index}`)
      .then(r => r.text())
      .then(setHtml)
      .catch(console.error)
  }, [id, index])
  return (
    <div
      className={wide ? 'rd-html rd-html--wide' : 'rd-html'}
      style={{ fontSize: `${fontSize}%` }}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}

// Đọc sách (/read/books/:id): full-screen reader for EPUB (pages served by the backend, HTML or image) and
// PDF (react-pdf). Paged or scroll; paper Sáng · Sepia · Tối, text size and wide column (EPUB) are kept per
// device; the page reached is saved to the server (POST …/progress) and the book reopens there.
// Keys: ← → (PageUp/PageDown) turn pages, Esc back to the shelf. A tap on the left/right third turns too.
export default function EbookReaderPage() {
  const { id } = useParams<{ id: string }>()
  const { t } = useTranslation()
  const navigate = useNavigate()
  const desktop = useDesktop()
  const queryClient = useQueryClient()

  const [ebook, setEbook] = useState<Book | null>(null)
  const [state, setState] = useState<State>('loading')
  const [attempt, setAttempt] = useState(0)
  const [readMode, setReadMode] = useState<Mode>((localStorage.getItem(`epub-mode-${id}`) as Mode) || 'paged')

  // EPUB
  const [pages, setPages] = useState<EbookPage[]>([])
  const [currentPage, setCurrentPage] = useState(0)
  const [toc, setToc] = useState<TocEntry[]>([])
  // PDF
  const [numPages, setNumPages] = useState(0)
  const [pdfPage, setPdfPage] = useState(1)
  const [pdfFailed, setPdfFailed] = useState(false)

  // settings (this device)
  const [paper, setPaper] = useState<Paper>((localStorage.getItem('reader-theme') as Paper) || 'light')
  const [fontSize, setFontSize] = useState(parseInt(localStorage.getItem('reader-font-size') || '100'))
  const [wide, setWide] = useState(localStorage.getItem('reader-desktop') === 'true')
  const [sheet, setSheet] = useState<'settings' | 'toc' | null>(null)

  const scrollRef = useRef<HTMLDivElement>(null)
  const [bodyW, setBodyW] = useState(0)

  // the shell hides its bars while a book is open (AppShell.css .reader-active)
  useEffect(() => {
    const shell = document.querySelector('.app-shell')
    shell?.classList.add('reader-active')
    return () => shell?.classList.remove('reader-active')
  }, [])

  useEffect(() => {
    let live = true
    setState('loading')
    setEbook(null)
    setCurrentPage(0)
    setPages([])
    setToc([])
    setSheet(null)
    setPdfPage(1)
    setNumPages(0)
    setPdfFailed(false)
    setReadMode((localStorage.getItem(`epub-mode-${id}`) as Mode) || 'paged')
    fetchEbooks()
      .then(async list => {
        const found = (list as Book[]).find(e => e.id === id)
        if (!live) return
        if (!found) { setState('missing'); return }
        setEbook(found)
        if (found.format === 'epub') {
          const [pageList, tocList] = await Promise.all([
            getJson<EbookPage[] | null>(`${API}/ebooks/${id}/pages`),
            getJson<TocEntry[] | null>(`${API}/ebooks/${id}/toc`).catch(() => []),
          ])
          if (!live) return
          setPages(pageList || [])
          setToc(tocList || [])
          const saved = parseInt(found.progress || '0')
          if (!isNaN(saved) && saved > 0 && saved < (pageList?.length ?? 0)) setCurrentPage(saved)
        } else if (found.format === 'pdf') {
          const saved = parseInt(found.progress || '1')
          setPdfPage(isNaN(saved) || saved < 1 ? 1 : saved)
        }
        setState('ready')
      })
      .catch(err => { console.warn('book', err?.message); if (live) setState('failed') })
    return () => { live = false }
  }, [id, attempt])

  // PDF pages are drawn at the width of the reading area
  useLayoutEffect(() => {
    const el = scrollRef.current
    if (!el) return
    setBodyW(el.clientWidth)
    const ro = new ResizeObserver(([e]) => setBodyW(Math.round(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [state])

  const saveProgress = useCallback((p: string) => {
    fetch(`${API}/ebooks/${id}/progress`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ progress: p }),
    }).catch(console.error)
    // the shelf's cached list reopens the book at the right page too
    queryClient.setQueryData<Book[]>(['ebooks'], prev => prev?.map(e => e.id === id ? { ...e, progress: p } : e))
  }, [id, queryClient])

  const goToPage = useCallback((n: number) => {
    const clamped = Math.max(0, Math.min(pages.length - 1, n))
    setCurrentPage(clamped)
    saveProgress(String(clamped))
    scrollRef.current?.scrollTo(0, 0)
  }, [pages.length, saveProgress])

  const changePdfPage = useCallback((offset: number) => {
    setPdfPage(prev => {
      const next = Math.max(1, Math.min(numPages, prev + offset))
      if (next !== prev) saveProgress(String(next))
      return next
    })
    scrollRef.current?.scrollTo(0, 0)
  }, [numPages, saveProgress])

  const isPdf = ebook?.format === 'pdf'
  const turn = useCallback((d: number) => { if (isPdf) changePdfPage(d); else goToPage(currentPage + d) }, [isPdf, changePdfPage, goToPage, currentPage])

  // keyboard (Mac): ← → turn pages in paged mode, Esc closes the book. A sheet takes Esc first (ui/Sheet).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (e.key === 'Escape') { navigate(ROUTES.ebooks); return }
      if (readMode !== 'paged' || state !== 'ready') return
      if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); turn(1) }
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); turn(-1) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [readMode, state, turn, navigate])

  // tap on the left / right third of the page turns it (no invisible layer over the text: it still scrolls and selects)
  const onStageClick = (e: MouseEvent<HTMLDivElement>) => {
    if (readMode !== 'paged' || (e.target as HTMLElement).closest('a, button')) return
    if (String(window.getSelection() ?? '').length) return
    const r = e.currentTarget.getBoundingClientRect(), x = (e.clientX - r.left) / r.width
    if (x < 0.3) turn(-1); else if (x > 0.7) turn(1)
  }

  const toggleMode = (next: Mode) => { setReadMode(next); localStorage.setItem(`epub-mode-${id}`, next) }
  const setPaperAndSave = (p: Paper) => { setPaper(p); localStorage.setItem('reader-theme', p) }
  const setFontSizeAndSave = (f: number) => {
    const clamped = Math.max(80, Math.min(200, f))
    setFontSize(clamped)
    localStorage.setItem('reader-font-size', String(clamped))
  }
  const setWideAndSave = (w: boolean) => { setWide(w); localStorage.setItem('reader-desktop', String(w)) }

  const pdfWidth = Math.max(240, Math.min(bodyW - (desktop ? 48 : 0), 860))
  const back = () => navigate(ROUTES.ebooks)
  const total = isPdf ? numPages : pages.length
  const at = isPdf ? pdfPage : currentPage + 1
  const html = !isPdf && pages.some(p => p.type === 'html')
  const showFoot = state === 'ready' && readMode === 'paged' && total > 0 && !(isPdf && pdfFailed)

  const failure = (
    <EmptyState
      icon="book" title={t('reader.failed')}
      action={<div className="rd-fail-act"><Button variant="solid" onClick={() => setAttempt(n => n + 1)}>{t('music.retry')}</Button><Button variant="soft" onClick={back}>{t('reader.to_shelf')}</Button></div>}
    >{t('reader.failed_hint')}</EmptyState>
  )

  let body
  if (state === 'loading') body = <div className="rd-wait"><Skeleton shape="block" className="rd-wait-page" /></div>
  else if (state === 'missing') body = <EmptyState icon="book" title={t('reader.missing')} action={<Button variant="solid" onClick={back}>{t('reader.to_shelf')}</Button>} />
  else if (state === 'failed') body = failure
  else if (isPdf) body = (
    <div className={`rd-pdf rd-pdf--${readMode}`}>
      <Document
        file={`${API}/ebooks/${id}/content`}
        onLoadSuccess={({ numPages: n }) => { setNumPages(n); setPdfPage(p => Math.min(Math.max(1, p), n)) }}
        onLoadError={err => { console.warn('pdf', err?.message); setPdfFailed(true) }}
        loading={<div className="rd-wait"><Skeleton shape="block" className="rd-wait-page" /></div>}
        error={failure}
      >
        {readMode === 'scroll'
          ? Array.from({ length: Math.min(numPages, 50) }, (_, i) => (
            <Page key={i + 1} pageNumber={i + 1} className="rd-pdf-page" renderAnnotationLayer={false} renderTextLayer width={pdfWidth} />
          ))
          : numPages > 0 && <Page pageNumber={pdfPage} className="rd-pdf-page" renderAnnotationLayer={false} renderTextLayer width={pdfWidth} />}
      </Document>
    </div>
  )
  else if (pages.length === 0) body = <EmptyState icon="book" title={t('reader.no_pages')} action={<Button variant="solid" onClick={back}>{t('reader.to_shelf')}</Button>} />
  else if (readMode === 'paged') body = pages[currentPage].type === 'image'
    ? <div className="rd-img rd-img--paged"><img src={`${API}/ebooks/${id}/page/${currentPage}`} alt={t('reader.page_n', { n: currentPage + 1 })} /></div>
    : <HtmlPage id={id!} index={currentPage} fontSize={fontSize} wide={wide} />
  else body = (
    <div className="rd-scroll">
      {pages.map(page => page.type === 'image'
        ? <div key={page.index} className="rd-img"><img src={`${API}/ebooks/${id}/page/${page.index}`} alt={t('reader.page_n', { n: page.index + 1 })} loading="lazy" /></div>
        : <HtmlPage key={page.index} id={id!} index={page.index} fontSize={fontSize} wide={wide} />)}
    </div>
  )

  return (
    <div className={`rd rd--${paper}`} data-reader="">
      <header className="rd-bar">
        <IconButton icon="chevron-left" label={t('reader.to_shelf')} onClick={back} />
        <h1 className="rd-title">{ebook?.title ?? ''}</h1>
        {toc.length > 0 && <IconButton icon="queue" label={t('reader.toc')} onClick={() => setSheet('toc')} />}
        <button type="button" className="rd-aa" aria-label={t('reader.settings')} title={t('reader.settings')} onClick={() => setSheet('settings')}>
          <span aria-hidden="true">{AA_GLYPH}</span>
        </button>
      </header>

      <div className="rd-body" ref={scrollRef} onClick={onStageClick}>{body}</div>

      {showFoot && (
        <footer className="rd-foot">
          <IconButton icon="chevron-left" label={t('reader.prev')} onClick={() => turn(-1)} disabled={at <= 1} />
          <div className="rd-pos">
            <span className="rd-pos-n">{t('reader.page_of', { n: at, total })}</span>
            <span className="rd-pos-bar" aria-hidden="true"><i style={{ transform: `scaleX(${total ? at / total : 0})` }} /></span>
          </div>
          <IconButton icon="chevron-right" label={t('reader.next')} onClick={() => turn(1)} disabled={at >= total} />
        </footer>
      )}

      <Sheet open={sheet === 'settings'} onClose={() => setSheet(null)} label={t('reader.settings')} cancelLabel={t('ui.close')} className="rd-sheet">
        <h2 className="rd-sheet-title">{t('reader.settings')}</h2>
        <div className="rd-set">
          <span className="ui-eyebrow">{t('reader.mode')}</span>
          <Segmented<Mode> label={t('reader.mode')} value={readMode} onChange={toggleMode}
            options={[{ value: 'paged', label: t('reader.paged') }, { value: 'scroll', label: t('reader.scroll') }]} />
        </div>
        <div className="rd-set">
          <span className="ui-eyebrow">{t('reader.paper')}</span>
          <Segmented<Paper> label={t('reader.paper')} value={paper} onChange={setPaperAndSave}
            options={[{ value: 'light', label: t('reader.paper_light'), icon: 'sun' }, { value: 'sepia', label: t('reader.paper_sepia'), icon: 'lamp' }, { value: 'dark', label: t('reader.paper_dark'), icon: 'moon' }]} />
        </div>
        {html && (
          <>
            <div className="rd-set">
              <span className="ui-eyebrow" id="rd-size">{t('reader.text_size')}</span>
              <div className="rd-size" role="group" aria-labelledby="rd-size">
                <button type="button" className="rd-step" aria-label={t('reader.smaller')} title={t('reader.smaller')} onClick={() => setFontSizeAndSave(fontSize - 10)} disabled={fontSize <= 80}><span aria-hidden="true" className="rd-a-s">A</span></button>
                <span className="rd-size-v" aria-live="polite">{fontSize}%</span>
                <button type="button" className="rd-step" aria-label={t('reader.bigger')} title={t('reader.bigger')} onClick={() => setFontSizeAndSave(fontSize + 10)} disabled={fontSize >= 200}><span aria-hidden="true" className="rd-a-l">A</span></button>
              </div>
            </div>
            <div className="rd-set">
              <span className="ui-eyebrow">{t('reader.column')}</span>
              <Segmented<'n' | 'w'> label={t('reader.column')} value={wide ? 'w' : 'n'} onChange={v => setWideAndSave(v === 'w')}
                options={[{ value: 'n', label: t('reader.column_narrow') }, { value: 'w', label: t('reader.column_wide') }]} />
            </div>
          </>
        )}
      </Sheet>

      <Sheet open={sheet === 'toc'} onClose={() => setSheet(null)} label={t('reader.toc')} cancelLabel={t('ui.close')} className="rd-sheet rd-toc">
        <h2 className="rd-sheet-title">{t('reader.toc')}</h2>
        <TocMenu toc={toc} current={currentPage} onPick={i => { setSheet(null); goToPage(i) }} label={t('reader.toc')} />
      </Sheet>
    </div>
  )
}

/** Table of contents; opens scrolled to the chapter being read. */
function TocMenu({ toc, current, onPick, label }: { toc: TocEntry[]; current: number; onPick: (i: number) => void; label: string }) {
  const box = useRef<HTMLDivElement>(null)
  // the chapter being read = the last entry that starts at or before the current page
  let here = -1
  toc.forEach((e, i) => { if (e.spineIndex <= current) here = i })
  useEffect(() => {
    const id = setTimeout(() => {
      const el = box.current?.querySelector<HTMLElement>('[aria-checked="true"]')
      if (el) { el.scrollIntoView({ block: 'center' }); el.focus({ preventScroll: true }) }
    }, 60)
    return () => clearTimeout(id)
  }, [])
  return (
    <div ref={box}>
      <Menu label={label}>
        {toc.map((e, i) => (
          <MenuItem key={i} checked={i === here} onSelect={() => onPick(e.spineIndex)}>{e.label}</MenuItem>
        ))}
      </Menu>
    </div>
  )
}
