import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { fetchEbooks, type Ebook, LIBRARY_STALE_TIME } from '../api'
import { useDialogs } from '../DialogContext'
import { paths } from '../routes'
import { API } from '../endpoints'
import { clearOwnerPw, getOwnerPw, setOwnerPw } from '../ownerAuth'
import { Button, Chip, EmptyState, Icon, IconButton, Menu, MenuItem, PageHeader, Sheet } from '../ui'
import { fold } from '../music/text'
import { PosterGrid, PosterSkeleton } from '../shelf/PosterGrid'
import { Tile } from '../shelf/Tile'
import { useOwnerAsk } from '../shelf/ownerAsk'
import { fmtSize } from '../shelf/video'
import './EbooksPage.css'

type Rating = 'clean' | 'nsfw' | 'all'
type Open = { kind: 'collection' | 'rating'; at: HTMLElement } | { kind: 'book'; at: HTMLElement; book: Ebook } | null

// Sách (/read/books): the book shelf. Filters: collection, and 18+ content (hidden by default; showing it
// needs the owner password). Each book has one "⋯" (owner jobs: mark 18+, set its collection).
// ?q= (desktop sidebar search) filters by title or author, without diacritics.
export default function EbooksPage() {
  const { t, i18n } = useTranslation()
  const { toast } = useDialogs()
  const queryClient = useQueryClient()
  const owner = useOwnerAsk()
  const { data: ebooks = [], isLoading, isError, refetch } = useQuery({ queryKey: ['ebooks'], queryFn: fetchEbooks, staleTime: LIBRARY_STALE_TIME })
  const [params, setParams] = useSearchParams()
  const [rating, setRating] = useState<Rating>('clean')
  const [collection, setCollection] = useState('all')
  const [open, setOpen] = useState<Open>(null)
  const [editing, setEditing] = useState<Ebook | null>(null)
  const q = (params.get('q') ?? '').trim()
  const nf = new Intl.NumberFormat(i18n.language === 'en' ? 'en' : 'vi')

  const patchEbook = (id: string, patch: Partial<Ebook>) =>
    queryClient.setQueryData<Ebook[]>(['ebooks'], prev => prev?.map(e => e.id === id ? { ...e, ...patch } : e))

  const toggleNSFW = async (e: Ebook) => {
    const current = !!e.is_nsfw
    const password = getOwnerPw() || await owner.ask(t('books.owner_title'), t('books.owner_mark_desc'))
    if (!password) return
    try {
      const res = await fetch(`${API}/ebooks/${e.id}/nsfw`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_nsfw: !current, password }),
      })
      if (res.ok) { setOwnerPw(password); patchEbook(e.id, { is_nsfw: !current }) }
      else { clearOwnerPw(); toast(t('books.nsfw_failed'), 'error') }
    } catch (err) { console.error(err) }
  }

  const saveCollection = async (id: string, value: string) => {
    try {
      const res = await fetch(`${API}/ebooks/${id}/collection`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ collection: value }),
      })
      if (res.ok) patchEbook(id, { collection: value })
      else toast(t('books.collection_failed'), 'error')
    } catch (err) { console.error(err) }
  }

  const chooseRating = async (val: Rating) => {
    setOpen(null)
    if (val === 'clean') { setRating(val); return }
    // 18+ or everything: only after the owner password (checked by the server)
    if (await owner.ensure(t('books.owner_title'), t('books.owner_view_desc'))) setRating(val)
  }

  const collections = useMemo(() => [...new Set(ebooks.map(e => e.collection).filter(Boolean) as string[])].sort((a, b) => a.localeCompare(b, 'vi')), [ebooks])
  const shown = useMemo(() => {
    const fq = fold(q)
    return ebooks.filter(e => {
      const nsfwMatch = rating === 'all' || (rating === 'nsfw' ? e.is_nsfw : !e.is_nsfw)
      const colMatch = collection === 'all' || e.collection === collection
      return nsfwMatch && colMatch && (!fq || fold(`${e.title ?? ''} ${e.author ?? ''}`).includes(fq))
    })
  }, [ebooks, rating, collection, q])

  const ratingLabel = { clean: t('books.rating_clean'), nsfw: t('books.rating_nsfw'), all: t('books.rating_all') }
  const author = (a?: string) => (!a || /^unknown( author)?$/i.test(a.trim()) ? t('books.unknown_author') : a)

  return (
    <div className="sh-page bk-page">
      <PageHeader title={t('nav.books')} count={ebooks.length ? nf.format(shown.length) : undefined} />
      {q && (
        <div className="sh-filter">
          <span>{t('music.filter_on', { q })}</span>
          <Button variant="ghost" icon="close" onClick={() => setParams(p => { p.delete('q'); return p }, { replace: true })}>{t('music.filter_clear')}</Button>
        </div>
      )}
      {ebooks.length > 0 && (
        <div className="sh-tools" role="toolbar" aria-label={t('books.filters')}>
          {collections.length > 0 && (
            <Chip
              pressed={collection !== 'all'} aria-haspopup="dialog"
              onClick={e => setOpen({ kind: 'collection', at: e.currentTarget })}
            >
              <span className="bk-chip-t">{collection === 'all' ? t('books.all_collections') : collection}</span>
              <Icon name="chevron-down" className="sh-caret" />
            </Chip>
          )}
          <Chip pressed={rating !== 'clean'} aria-haspopup="dialog" onClick={e => setOpen({ kind: 'rating', at: e.currentTarget })}>
            <span className="bk-chip-t">{ratingLabel[rating]}</span>
            <Icon name="chevron-down" className="sh-caret" />
          </Chip>
        </div>
      )}

      {isLoading ? <PosterSkeleton count={9} />
        : isError ? <EmptyState icon="book" title={t('books.load_failed')} action={<Button variant="solid" onClick={() => refetch()}>{t('music.retry')}</Button>} />
        : !ebooks.length ? <EmptyState icon="book" title={t('books.empty')}>{t('books.empty_hint')}</EmptyState>
        : !shown.length ? (
          <EmptyState icon="search" title={q ? t('search.none', { q }) : t('books.none')}>{t('books.none_hint')}</EmptyState>
        ) : (
          <PosterGrid
            sections={[{ key: 'all', items: shown }]} label={t('nav.books')} itemKey={e => e.id}
            render={e => (
              <Tile
                to={paths.ebook(e.id)} seed={e.id} cover={e.cover_url} title={e.title} blur={!!e.is_nsfw}
                badge={e.is_nsfw ? t('books.badge_nsfw') : undefined}
                sub={`${e.format.toUpperCase()} · ${author(e.author)}`}
                openLabel={`${e.title}, ${author(e.author)}, ${e.format.toUpperCase()} ${fmtSize(e.size_bytes, i18n.language)}`}
                action={
                  <IconButton
                    icon="more" className="sh-more" label={t('books.options_for', { title: e.title })}
                    onClick={ev => { setOpen({ kind: 'book', at: ev.currentTarget, book: e }) }}
                  />
                }
              />
            )}
          />
        )}

      <Sheet open={open?.kind === 'collection'} onClose={() => setOpen(null)} label={t('books.collection')} anchor={open?.at} cancelLabel={t('ui.close')}>
        <Menu label={t('books.collection')}>
          <MenuItem icon="library" checked={collection === 'all'} onSelect={() => { setCollection('all'); setOpen(null) }}>{t('books.all_collections')}</MenuItem>
          {collections.map(c => (
            <MenuItem key={c} icon="book" checked={collection === c} onSelect={() => { setCollection(c); setOpen(null) }}>{c}</MenuItem>
          ))}
        </Menu>
      </Sheet>
      <Sheet open={open?.kind === 'rating'} onClose={() => setOpen(null)} label={t('books.rating')} anchor={open?.at} cancelLabel={t('ui.close')}>
        <Menu label={t('books.rating')}>
          {(['clean', 'nsfw', 'all'] as Rating[]).map(r => (
            <MenuItem key={r} checked={rating === r} onSelect={() => chooseRating(r)}>{ratingLabel[r]}</MenuItem>
          ))}
        </Menu>
      </Sheet>
      {open?.kind === 'book' && (
        <Sheet
          open onClose={() => setOpen(null)} label={t('books.options_for', { title: open.book.title })} anchor={open.at} cancelLabel={t('ui.close')}
          header={<span className="bk-sheet-head"><strong className="u-truncate">{open.book.title}</strong><span className="u-truncate">{author(open.book.author)} · {fmtSize(open.book.size_bytes, i18n.language)}</span></span>}
        >
          <Menu label={t('books.options_for', { title: open.book.title })}>
            <MenuItem icon="book" onSelect={() => { const b = open.book; setOpen(null); setEditing(b) }}>
              {open.book.collection ? t('books.collection_change', { name: open.book.collection }) : t('books.collection_add')}
            </MenuItem>
            <MenuItem icon="filter" onSelect={() => { const b = open.book; setOpen(null); toggleNSFW(b) }}>
              {open.book.is_nsfw ? t('books.unmark_nsfw') : t('books.mark_nsfw')}
            </MenuItem>
          </Menu>
        </Sheet>
      )}
      {editing && (
        <CollectionSheet
          book={editing} collections={collections}
          onClose={() => setEditing(null)}
          onSave={v => { const b = editing; setEditing(null); if (v !== (b.collection || '')) saveCollection(b.id, v) }}
        />
      )}
      {owner.sheet}
    </div>
  )
}

/** Put a book in a collection: an existing one in one tap, or a new name. Empty name = no collection. */
function CollectionSheet({ book, collections, onClose, onSave }: { book: Ebook; collections: string[]; onClose: () => void; onSave: (v: string) => void }) {
  const { t } = useTranslation()
  const [v, setV] = useState(book.collection || '')
  return (
    <Sheet open onClose={onClose} label={t('books.collection_for', { title: book.title })}>
      <form className="sh-form" onSubmit={e => { e.preventDefault(); onSave(v.trim()) }}>
        <h2 className="sh-form-title">{t('books.collection')}</h2>
        <p className="sh-form-desc"><strong className="bk-form-book">{book.title}</strong><br />{t('books.collection_hint')}</p>
        <input
          className="sh-field" type="text" autoFocus value={v} enterKeyHint="done"
          aria-label={t('books.collection_name')} placeholder={t('books.collection_name')}
          onChange={e => setV(e.target.value)}
        />
        {collections.length > 0 && (
          <div className="bk-picks">
            {collections.map(c => <Chip key={c} pressed={v.trim() === c} onClick={() => setV(c)}>{c}</Chip>)}
          </div>
        )}
        <div className="sh-form-act">
          <Button variant="soft" onClick={onClose}>{t('playlist.cancel')}</Button>
          <Button variant="solid" type="submit">{t('music.save')}</Button>
        </div>
      </form>
    </Sheet>
  )
}
