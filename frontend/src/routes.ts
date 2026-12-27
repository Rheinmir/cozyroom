import { generatePath, matchPath } from 'react-router-dom'

// Single source of truth for UI URLs. <Route path>, <Link to>, navigate() and
// pathname checks all take their strings from here.
//
// Scheme: /<module>/<collection>/<id>, plural collections.
//   music   /music ...            video   /video ...        read    /read/books, /read/comics
//   explore /explore/news, /explore/reports, /explore/trending, /explore/arxiv, /explore/top     system  /system/tools, /system/trace, /system/diagrams
//   ai      /ai, /ai/stats        notes   /notes, /notes/forms, /notes/colors     f   /f/<code>: a form sent to someone, outside the rooms
export const ROUTES = {
  home:       '/',                       // Trang chủ: the rooms (shell/rooms.ts), Tùy chỉnh
  music:      '/music',                  // Thư viện: library home (Nghe tiếp, artists, albums, playlists)
  discover:   '/music/discover',
  artists:    '/music/artists',          // full Artists list (A–Z, windowed)
  artist:     '/music/artists/:id',
  album:      '/music/albums/:id',
  albums:     '/music/albums',
  tracks:     '/music/tracks',
  playlists:  '/music/playlists',
  search:     '/music/search',
  musicStats: '/music/stats',
  videos:     '/video',
  video:      '/video/:id',
  ebooks:     '/read/books',
  ebook:      '/read/books/:id',
  comics:     '/read/comics',
  news:       '/explore/news',           // Nhật Báo: Điểm tin; ?so=YYYY-MM-DD opens an older issue
  reports:    '/explore/reports',        // Nhật Báo: Báo cáo, same ?so=
  trending:   '/explore/trending',       // Nhật Báo: GitHub
  arxiv:      '/explore/arxiv',          // Nhật Báo: new papers; ?topic=
  top:        '/explore/top',            // Nhật Báo: DAIR.AI's ten of the week; ?week=YYYY-MM-DD
  notes:      '/notes',
  forms:      '/notes/forms',            // Biểu mẫu: the owner's list
  colors:     '/notes/colors',           // Bảng màu: the colour dictionary of Sanzo Wada
  form:       '/notes/forms/:id',        // one form: write, preview, answers, print
  visit:      '/f/:code',                // whoever has the link answers here; no shell, no player
  print:      '/f/print/:ticket',        // the page the forms service turns into a PDF
  ai:         '/ai',
  aiStats:    '/ai/stats',
  tools:      '/system/tools',
  trace:      '/system/trace',           // Theo dấu: is everything all right, and if not, where did it break
  diagrams:   '/system/diagrams',        // Sơ đồ: block, sequence, deployment, a film, and the rules between them
} as const

// Old URL -> new URL. Bookmarks, the installed PWA and links from other tools keep working.
// Each old path redirects (replace) and keeps ?query, #hash and router state.
// Remove after two releases (owner decides).
export const LEGACY_REDIRECTS: ReadonlyArray<readonly [old: string, to: string]> = [
  ['/discover',    ROUTES.discover],
  ['/artist/:id',  ROUTES.artist],
  ['/album/:id',   ROUTES.album],
  ['/albums',      ROUTES.albums],
  ['/tracks',      ROUTES.tracks],
  ['/playlists',   ROUTES.playlists],
  ['/search',      ROUTES.search],
  ['/stats/music', ROUTES.musicStats],
  ['/videos',      ROUTES.videos],
  ['/ebooks',      ROUTES.ebooks],
  ['/ebook/:id',   ROUTES.ebook],
  ['/comics',      ROUTES.comics],
  ['/trending',    ROUTES.trending],
  ['/tools',       ROUTES.tools],
  ['/debug',       ROUTES.trace],
  ['/system/debug', ROUTES.trace],
]

type Id = string | number

// Builders for the routes that carry an id (or a query).
export const paths = {
  artist: (id: Id) => generatePath(ROUTES.artist, { id: String(id) }),
  album:  (id: Id) => generatePath(ROUTES.album,  { id: String(id) }),
  video:  (id: Id) => generatePath(ROUTES.video,  { id: String(id) }),
  ebook:  (id: Id) => generatePath(ROUTES.ebook,  { id: String(id) }),
  form:   (id: Id) => generatePath(ROUTES.form,   { id: String(id) }),
  search: (q: string) => `${ROUTES.search}?q=${encodeURIComponent(q)}`,
}

// True when pathname is exactly this route (list pages), not a page below it.
export const isRoute = (pathname: string, route: string) => !!matchPath({ path: route, end: true }, pathname)
