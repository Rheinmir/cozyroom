import type { IconName } from '../ui'
import { ROUTES } from '../routes.ts'
import type { MODEL } from './model.ts'

/* What the house can do, and through which blocks each thing goes. 27/12/2026, "sơ đồ cũng thiếu đúng không, tui nhớ nhiều chức năng lắm mà": the picture showed what runs, and thirty functions were hidden in two of its blocks.
 * Words live in i18n under `dia`: w_<id> its name, v_<id> what happens. diagrams.check.ts holds the list against the rooms, the cards and every address the servers answer, so a new function cannot be left out. */
type Id = (typeof MODEL)['parts'][number]['id']
export type Work = {
  id: string; icon: IconName
  /** The corner of the room it is found in; `quiet` works by itself or for somebody outside. */
  place: 'nook' | 'window' | 'desk' | 'cabinet' | 'quiet'
  to?: string
  /** Its lines in the block diagram, after the way in (user, tunnel, web), which all but the quiet ones begin with. */
  lines: string
  /** What it asks the servers for: the first word of the address. */
  api?: string
}
const STORE = 'music-gate gate-store', MUSIC = `web-music ${STORE}`
export const WORKS: Work[] = [
  { id: 'listen',    icon: 'music',    place: 'nook', to: ROUTES.music,     lines: `${MUSIC} music-disk`, api: 'stream tracks albums artists genres covers track-covers artist-images playback smart-queue ambient-sounds' },
  { id: 'search',    icon: 'search',   place: 'nook', to: ROUTES.search,    lines: MUSIC, api: 'search' },
  { id: 'playlists', icon: 'playlist', place: 'nook', to: ROUTES.playlists, lines: MUSIC, api: 'playlists' },
  { id: 'lyrics',    icon: 'lyrics',   place: 'nook',                       lines: `${MUSIC} music-out`, api: 'lyrics' },
  { id: 'discover',  icon: 'sparkle',  place: 'nook', to: ROUTES.discover,  lines: MUSIC },
  { id: 'heard',     icon: 'stats',    place: 'nook', to: ROUTES.musicStats, lines: `${MUSIC} music-out`, api: 'stats' },
  { id: 'youtube',   icon: 'download', place: 'nook',                       lines: `${MUSIC} music-out music-disk`, api: 'youtube' },
  { id: 'offline',   icon: 'offline',  place: 'nook',                       lines: 'web-music music-disk' },
  { id: 'films',     icon: 'video',    place: 'nook', to: ROUTES.videos,    lines: `${MUSIC} music-disk`, api: 'videos stream-video hls trickplay video-posters' },
  { id: 'books',     icon: 'book',     place: 'nook', to: ROUTES.ebooks,    lines: `${MUSIC} music-disk`, api: 'ebooks ebook-covers' },
  { id: 'comics',    icon: 'comic',    place: 'nook', to: ROUTES.comics,    lines: `${MUSIC} music-disk music-fetch fetch-out`, api: 'scraper' },
  { id: 'paper',     icon: 'notes',    place: 'window', to: ROUTES.news,     lines: 'news-out news-web' },
  { id: 'reports',   icon: 'stats',    place: 'window', to: ROUTES.reports,  lines: 'news-out news-web' },
  { id: 'github',    icon: 'trending', place: 'window', to: ROUTES.trending, lines: `${MUSIC} music-out`, api: 'trending' },
  { id: 'arxiv',     icon: 'lyrics',   place: 'window', to: ROUTES.arxiv,    lines: 'web-out news-out news-web' },
  { id: 'top',       icon: 'sparkle',  place: 'window', to: ROUTES.top,      lines: 'web-out news-out news-web' },
  { id: 'notes',     icon: 'notes',    place: 'desk', to: ROUTES.notes,   lines: MUSIC, api: 'notes boards kanban' },
  { id: 'surveys',   icon: 't-one',    place: 'desk', to: ROUTES.forms,   lines: 'web-forms', api: 'forms' },
  { id: 'cards',     icon: 'plus',     place: 'desk', to: ROUTES.home,    lines: 'web-forms' },
  { id: 'colors',    icon: 'palette',  place: 'desk', to: ROUTES.colors,  lines: '' },
  { id: 'helper',    icon: 'ai',       place: 'desk', to: ROUTES.ai,      lines: `${MUSIC} music-out`, api: 'ai' },
  { id: 'sessions',  icon: 'send',     place: 'desk', to: ROUTES.ai,      lines: 'web-agents agents-ags', api: 'agents' },
  { id: 'aistats',   icon: 'stats',    place: 'desk', to: ROUTES.aiStats, lines: MUSIC },
  { id: 'tools',     icon: 'tools',    place: 'cabinet', to: ROUTES.tools,    lines: MUSIC, api: 'debug scan' },
  { id: 'track',     icon: 'log',      place: 'cabinet', to: ROUTES.trace,    lines: 'web-trace trace-music trace-forms', api: 'trace' },
  { id: 'map',       icon: 'link',     place: 'cabinet', to: ROUTES.diagrams, lines: 'web-trace web-agents agents-ags' },
  { id: 'looks',     icon: 'lamp',     place: 'cabinet', to: ROUTES.home,     lines: '' },
  { id: 'spares',    icon: 'copy',     place: 'quiet', lines: 'store-spare' },
  { id: 'guard',     icon: 'eye',      place: 'quiet', lines: 'watch-store watch-spare watch-user' },
  { id: 'mcp',       icon: 'link',     place: 'quiet', lines: `tunnel-web ${MUSIC}`, api: 'mcp' },
]
export const CORNERS = ['nook', 'window', 'desk', 'cabinet', 'quiet'] as const
export const linesOf = (w: Work) => [...(w.place === 'quiet' ? [] : ['user-tunnel', 'tunnel-web']), ...w.lines.split(' ').filter(Boolean)].map(l => l.split('-') as [Id, Id])
export const partsOf = (w: Work) => [...new Set(linesOf(w).flat())]
