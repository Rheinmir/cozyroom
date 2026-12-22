import type { IconName } from '../ui'
import { ROUTES } from '../routes'

// Every place the app can go, in one list: the desktop sidebar and the module grid on Trang chủ both
// render from it, so a new page added here is reachable on phone AND desktop (checked by fe-ui-check).
// `label` / `desc` are i18n keys (shell.* / modules.*).
export type Module = { key: string; to: string; icon: IconName; label: string; desc: string; group: 'music' | 'other' }

export const MODULES: Module[] = [
  { key: 'library',     to: ROUTES.music,      icon: 'library',  label: 'shell.library',     desc: 'modules.library',     group: 'music' },
  { key: 'tracks',      to: ROUTES.tracks,     icon: 'tracks',   label: 'shell.tracks',      desc: 'modules.tracks',      group: 'music' },
  { key: 'albums',      to: ROUTES.albums,     icon: 'album',    label: 'shell.albums',      desc: 'modules.albums',      group: 'music' },
  { key: 'artists',     to: ROUTES.artists,    icon: 'artists',  label: 'shell.artists',     desc: 'modules.artists',     group: 'music' },
  { key: 'playlists',   to: ROUTES.playlists,  icon: 'playlist', label: 'shell.playlists',   desc: 'modules.playlists',   group: 'music' },
  { key: 'discover',    to: ROUTES.discover,   icon: 'sparkle',  label: 'shell.discover',    desc: 'modules.discover',    group: 'music' },
  { key: 'music_stats', to: ROUTES.musicStats, icon: 'stats',    label: 'shell.music_stats', desc: 'modules.music_stats', group: 'music' },
  { key: 'films',       to: ROUTES.videos,     icon: 'video',    label: 'shell.films',       desc: 'modules.films',       group: 'other' },
  { key: 'books',       to: ROUTES.ebooks,     icon: 'book',     label: 'shell.books',       desc: 'modules.books',       group: 'other' },
  { key: 'comics',      to: ROUTES.comics,     icon: 'comic',    label: 'shell.comics',      desc: 'modules.comics',      group: 'other' },
  { key: 'trending',    to: ROUTES.trending,   icon: 'trending', label: 'shell.trending',    desc: 'modules.trending',    group: 'other' },
  { key: 'notes',       to: ROUTES.notes,      icon: 'notes',    label: 'shell.notes',       desc: 'modules.notes',       group: 'other' },
  { key: 'ai',          to: ROUTES.ai,         icon: 'ai',       label: 'shell.ai',          desc: 'modules.ai',          group: 'other' },
  { key: 'ai_stats',    to: ROUTES.aiStats,    icon: 'stats',    label: 'shell.ai_stats',    desc: 'modules.ai_stats',    group: 'other' },
  { key: 'tools',       to: ROUTES.tools,      icon: 'tools',    label: 'shell.tools',       desc: 'modules.tools',       group: 'other' },
  { key: 'request_log', to: ROUTES.debug,      icon: 'log',      label: 'shell.request_log', desc: 'modules.request_log', group: 'other' },
]
