import { useEffect, useRef } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Icon } from '../ui'
import { ROUTES } from '../routes'
import { useGlide } from '../ui/motion'
import { saysItself, type Room } from './rooms'
import { SearchField } from './SearchField'
import './RoomBar.css'

// Routes that are a prefix of another page's route: only exact matches mark them current.
const END = new Set<string>([ROUTES.music, ROUTES.ai, ROUTES.notes])

/** The pages of ONE room. More than fit: the row scrolls sideways and brings the current page into view. */
export function RoomTabs({ room }: { room: Room }) {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const ref = useRef<HTMLElement>(null)
  useEffect(() => {
    const row = ref.current, on = row?.querySelector<HTMLElement>('[aria-current="page"]')
    if (row && on) row.scrollLeft = on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2
  }, [pathname])
  useGlide(ref, pathname)
  return (
    <nav className="room-tabs" aria-label={t('rooms.pages_of', { room: t(room.label) })} ref={ref}>
      {room.pages.map(p => <NavLink key={p.to} to={p.to} end={END.has(p.to)} className="room-tab">{t(p.label)}</NavLink>)}
    </nav>
  )
}

/**
 * Desktop (≥ 900 px): the one bar above a room. The room's name in plain words (pointed at, it turns over into the
 * Trang chủ link; where the page's title already says that name, it is Trang chủ from the start), the room's own pages, and search where the room has something to search. Other rooms are reached through Trang chủ, so the page keeps the whole width.
 */
export function RoomBar({ room }: { room?: Room }) {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const name = room && !saysItself(room, pathname) ? room : undefined
  return (
    <header className="room-bar">
      <Link to={ROUTES.home} className="room-home" data-flip={name ? '' : undefined} aria-label={name ? `${t(name.label)}, ${t('rooms.back_home')}` : undefined}>
        <span className="room-flip">
          {name && <span className="room-face room-front"><Icon name="home" /><span className="room-name">{t(name.label)}</span></span>}
          <span className="room-face room-back">{!name && <Icon name="home" />}<span className="room-name">{t('shell.home')}</span></span>
        </span>
      </Link>
      {room && room.pages.length > 1 ? <RoomTabs room={room} /> : <span className="room-gap" />}
      {room?.search && <SearchField variant="bar" />}
    </header>
  )
}
