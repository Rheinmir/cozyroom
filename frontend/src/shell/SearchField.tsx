import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Icon } from '../ui'
import { ROUTES, isRoute } from '../routes'
import './SearchField.css'

export type SearchFieldHandle = { focus: () => void }

/**
 * THE search field (one per screen, FE-A08). Phone: docked at the bottom of the Search screen above the
 * mini player (thumb reach). Desktop: top of the sidebar. Both write `?q=` to the URL, so deep links
 * like /music/search?q=thuy keep working and Back steps through searches.
 * Desktop only: on the Albums / Tracks / Artists / Books / Films lists it filters that list (`?q=` on the list's
 * own URL, as the old header did); everywhere else it searches the music library.
 */
export const SearchField = forwardRef<SearchFieldHandle, { variant: 'dock' | 'side' }>(function SearchField({ variant }, ref) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const input = useRef<HTMLInputElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>()
  const urlQ = params.get('q') ?? ''
  const [text, setText] = useState(urlQ)
  useImperativeHandle(ref, () => ({ focus: () => input.current?.focus() }), [])

  const ctx = variant === 'side' && (
    isRoute(pathname, ROUTES.albums) ? { path: ROUTES.albums, place: t('shell.albums') } :
    isRoute(pathname, ROUTES.tracks) ? { path: ROUTES.tracks, place: t('shell.tracks') } :
    isRoute(pathname, ROUTES.artists) ? { path: ROUTES.artists, place: t('shell.artists') } :
    isRoute(pathname, ROUTES.ebooks) ? { path: ROUTES.ebooks, place: t('shell.books') } :
    isRoute(pathname, ROUTES.videos) ? { path: ROUTES.videos, place: t('shell.films') } : null
  ) || { path: ROUTES.search, place: '' }
  const placeholder = ctx.place ? t('shell.search_in', { place: ctx.place }) : variant === 'side' ? t('shell.search_side') : t('shell.search_placeholder')

  // Follow the URL when it changes from outside (Back, a link, another page) and the user is not typing.
  useEffect(() => { if (document.activeElement !== input.current) setText(urlQ) }, [urlQ, pathname])
  useEffect(() => () => clearTimeout(timer.current), [])

  const go = (q: string) => {
    clearTimeout(timer.current)
    const to = q.trim() ? `${ctx.path}?q=${encodeURIComponent(q.trim())}` : ctx.path
    // First search from another page pushes (Back returns there); refining a search replaces.
    navigate(to, { replace: isRoute(pathname, ctx.path) })
  }

  return (
    <form
      role="search" className={`sf sf--${variant}`}
      onSubmit={e => { e.preventDefault(); go(text); if (variant === 'dock') input.current?.blur() }}
    >
      <Icon name="search" className="sf-icon" />
      <input
        ref={input} className="sf-input" type="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck={false}
        value={text} placeholder={placeholder} aria-label={placeholder}
        onChange={e => {
          const q = e.target.value
          setText(q)
          clearTimeout(timer.current)
          // Debounced while typing; closing the iPhone keyboard does not cancel it.
          timer.current = setTimeout(() => go(q), 300)
        }}
      />
      {text && (
        <button type="button" className="sf-clear" aria-label={t('shell.clear_search')} title={t('shell.clear_search')}
          onClick={() => { setText(''); go(''); input.current?.focus() }}>
          <Icon name="close" />
        </button>
      )}
    </form>
  )
})
