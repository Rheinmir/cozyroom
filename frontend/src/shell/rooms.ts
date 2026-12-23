import type { IconName } from '../ui'
import { ROUTES } from '../routes'

// Every place the app can go, in one list. Trang chủ shows the rooms; inside a room, RoomBar shows that
// room's own pages and nothing else. A new page added here is reachable on phone AND desktop (fe-ui-check).
// `label` / `line` are i18n keys. `base`: every URL below it belongs to the room.
export type RoomPage = { to: string; icon: IconName; label: string }
export type RoomKey = 'music' | 'paper' | 'films' | 'books' | 'comics' | 'notes' | 'ai' | 'system'
export type Room = {
  key: RoomKey
  base: string
  label: string
  line: string
  pages: RoomPage[]
  /** Desktop: the bar carries the search field (it searches music, or filters this room's list). */
  search?: boolean
  /** The bar says the room's name. Left out when the page's own title right below says the same word. */
  named?: boolean
}

export const ROOMS: Room[] = [
  { key: 'music', base: '/music', label: 'rooms.music', line: 'rooms.music_line', search: true, named: true, pages: [
    { to: ROUTES.music,      icon: 'library',  label: 'shell.library' },
    { to: ROUTES.tracks,     icon: 'tracks',   label: 'shell.tracks' },
    { to: ROUTES.albums,     icon: 'album',    label: 'shell.albums' },
    { to: ROUTES.artists,    icon: 'artists',  label: 'shell.artists' },
    { to: ROUTES.playlists,  icon: 'playlist', label: 'shell.playlists' },
    { to: ROUTES.discover,   icon: 'sparkle',  label: 'shell.discover' },
    { to: ROUTES.musicStats, icon: 'stats',    label: 'shell.music_stats' },
  ] },
  { key: 'paper',  base: '/explore',      label: 'rooms.paper', line: 'rooms.paper_line', named: true, pages: [
    { to: ROUTES.news,     icon: 'notes',    label: 'rooms.paper_news' },
    { to: ROUTES.reports,  icon: 'stats',    label: 'rooms.paper_reports' },
    { to: ROUTES.trending, icon: 'trending', label: 'rooms.paper_github' },
  ] },
  { key: 'films',  base: ROUTES.videos,   label: 'shell.films',  line: 'rooms.films_line', search: true, pages: [{ to: ROUTES.videos, icon: 'video', label: 'shell.films' }] },
  { key: 'books',  base: ROUTES.ebooks,   label: 'shell.books',  line: 'rooms.books_line', search: true, pages: [{ to: ROUTES.ebooks, icon: 'book', label: 'shell.books' }] },
  { key: 'comics', base: ROUTES.comics,   label: 'shell.comics', line: 'rooms.comics_line', pages: [{ to: ROUTES.comics, icon: 'comic', label: 'shell.comics' }] },
  { key: 'notes',  base: ROUTES.notes,    label: 'shell.notes',  line: 'rooms.notes_line', pages: [{ to: ROUTES.notes, icon: 'notes', label: 'shell.notes' }] },
  { key: 'ai',     base: ROUTES.ai,       label: 'shell.ai',     line: 'rooms.ai_line', named: true, pages: [
    { to: ROUTES.ai,      icon: 'ai',    label: 'rooms.ai_chat' },
    { to: ROUTES.aiStats, icon: 'stats', label: 'shell.ai_stats' },
  ] },
  { key: 'system', base: '/system',       label: 'rooms.system', line: 'rooms.system_line', named: true, pages: [
    { to: ROUTES.tools, icon: 'tools', label: 'shell.tools' },
    { to: ROUTES.debug, icon: 'log',   label: 'shell.request_log' },
  ] },
]

/** The room a URL belongs to; undefined on Trang chủ and on unknown URLs. */
export const roomFor = (pathname: string) => ROOMS.find(r => pathname === r.base || pathname.startsWith(r.base + '/'))
