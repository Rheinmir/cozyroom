import { Suspense, useEffect, type ReactNode } from 'react'
import { Routes, Route, Navigate, useParams, useLocation, generatePath } from 'react-router-dom'
import { PlayerProvider } from './PlayerContext'
import { BgSoundsProvider } from './BgSoundsContext'
import { DialogProvider } from './DialogContext'
import AppShell from './shell/AppShell'
import HomePage from './pages/HomePage'
import LibraryPage from './pages/LibraryPage'
import ArtistsPage from './pages/ArtistsPage'
import ArtistPage from './pages/ArtistPage'
import AlbumPage from './pages/AlbumPage'
import AlbumsPage from './pages/AlbumsPage'
import TracksPage from './pages/TracksPage'
import SearchPage from './pages/SearchPage'
import PlaylistsPage from './pages/PlaylistsPage'
import { ROUTES, LEGACY_REDIRECTS } from './routes'
import { lazyPage } from './staleChunk'
import { pageOpened } from './trace/send'
import { RouteBoundary, RouteFallback } from './shell/RouteFallback'

// Code splitting (FE-P05). In the main chunk: the shell, Now Playing and the music core (Trang chủ = PWA start_url,
// the 4 tabs, albums/artists/playlists), so opening the app and playing music never waits for another file.
// Everything else loads when its route opens (recharts, react-pdf, hls.js, react-markdown live in these chunks);
// a chunk missing after a deploy reloads the app once (staleChunk.ts, FE-M04).
const DiscoverPage = lazyPage(() => import('./pages/DiscoverPage'))
const VideosPage = lazyPage(() => import('./pages/VideosPage'))
const VideoPlayerPage = lazyPage(() => import('./pages/VideoPlayerPage'))
const PaperNewsPage = lazyPage(() => import('./pages/PaperNewsPage'))
const PaperReportsPage = lazyPage(() => import('./pages/PaperReportsPage'))
const PaperArxivPage = lazyPage(() => import('./pages/PaperArxivPage'))
const PaperTopPage = lazyPage(() => import('./pages/PaperTopPage'))
const TrendingPage = lazyPage(() => import('./pages/TrendingPage'))
const EbooksPage = lazyPage(() => import('./pages/EbooksPage'))
const EbookReaderPage = lazyPage(() => import('./pages/EbookReaderPage'))
const ComicsPage = lazyPage(() => import('./pages/ComicsPage'))
const NotesPage = lazyPage(() => import('./pages/NotesPage'))
const FormsPage = lazyPage(() => import('./forms/FormsPage'))
const FormPage = lazyPage(() => import('./forms/FormPage'))
const VisitPage = lazyPage(() => import('./forms/VisitPage'))
const PrintPage = lazyPage(() => import('./forms/PrintPage'))
const AIAssistantPage = lazyPage(() => import('./pages/AIAssistantPage'))
const AIStatsPage = lazyPage(() => import('./pages/AIStatsPage'))
const MusicStatsPage = lazyPage(() => import('./pages/MusicStatsPage'))
const ToolsPage = lazyPage(() => import('./pages/ToolsPage'))
const ColorsPage = lazyPage(() => import('./colors/ColorsPage'))
const DiagramsPage = lazyPage(() => import('./diagrams/DiagramsPage'))
const TracePage = lazyPage(() => import('./trace/TracePage'))

// Old URL -> new URL: keeps :id params, ?query, #hash and router state (e.g. the AI prompt).
function LegacyRedirect({ to }: { to: string }) {
  const params = useParams()
  const { search, hash, state } = useLocation()
  return <Navigate to={{ pathname: generatePath(to, params), search, hash }} state={state} replace />
}

// a page that failed to load shows its message until the user goes elsewhere
function RouteBoundaryByPath({ children }: { children: ReactNode }) {
  const { pathname } = useLocation()
  useEffect(() => pageOpened(pathname), [pathname])
  return <RouteBoundary resetKey={pathname}>{children}</RouteBoundary>
}

/** A form someone was sent: only the form, never the family's rooms or player around it. */
const Outside = () => (
  <RouteBoundaryByPath>
    <Suspense fallback={null}>
      <Routes>
        <Route path={ROUTES.print} element={<PrintPage />} />
        <Route path={ROUTES.visit} element={<VisitPage />} />
        <Route path="*" element={<VisitPage />} />
      </Routes>
    </Suspense>
  </RouteBoundaryByPath>
)

export default function AppRoutes() {
  if (useLocation().pathname.startsWith('/f/')) return <Outside />
  return (
    <DialogProvider>
    <BgSoundsProvider>
    <PlayerProvider>
      <AppShell>
        <RouteBoundaryByPath>
        <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path={ROUTES.home}            element={<HomePage />} />
          <Route path={ROUTES.music}           element={<LibraryPage />} />
          <Route path={ROUTES.discover}    element={<DiscoverPage />} />
          <Route path={ROUTES.artists}     element={<ArtistsPage />} />
          <Route path={ROUTES.artist}  element={<ArtistPage />} />
          <Route path={ROUTES.album}   element={<AlbumPage />} />
          <Route path={ROUTES.albums}      element={<AlbumsPage />} />
          <Route path={ROUTES.tracks}      element={<TracksPage />} />
          <Route path={ROUTES.search}      element={<SearchPage />} />
          <Route path={ROUTES.videos}      element={<VideosPage />} />
          <Route path={ROUTES.video}   element={<VideoPlayerPage />} />
          <Route path={ROUTES.news}        element={<PaperNewsPage />} />
          <Route path={ROUTES.reports}     element={<PaperReportsPage />} />
          <Route path={ROUTES.arxiv}       element={<PaperArxivPage />} />
          <Route path={ROUTES.top}         element={<PaperTopPage />} />
          <Route path={ROUTES.trending}    element={<TrendingPage />} />
          <Route path={ROUTES.ebooks}      element={<EbooksPage />} />
          <Route path={ROUTES.ebook}   element={<EbookReaderPage />} />
          <Route path={ROUTES.comics}      element={<ComicsPage />} />
          <Route path={ROUTES.playlists}   element={<PlaylistsPage />} />
          <Route path={ROUTES.notes}       element={<NotesPage />} />
          <Route path={ROUTES.forms}       element={<FormsPage />} />
          <Route path={ROUTES.form}        element={<FormPage />} />
          <Route path={ROUTES.ai}          element={<AIAssistantPage />} />
          <Route path={ROUTES.aiStats}    element={<AIStatsPage />} />
          <Route path={ROUTES.musicStats} element={<MusicStatsPage />} />
          <Route path={ROUTES.tools}       element={<ToolsPage />} />
          <Route path={ROUTES.trace}       element={<TracePage />} />
          <Route path={ROUTES.diagrams}    element={<DiagramsPage />} />
          <Route path={ROUTES.colors}      element={<ColorsPage />} />
          {LEGACY_REDIRECTS.map(([from, to]) => <Route key={from} path={from} element={<LegacyRedirect to={to} />} />)}
        </Routes>
        </Suspense>
        </RouteBoundaryByPath>
      </AppShell>
    </PlayerProvider>
    </BgSoundsProvider>
    </DialogProvider>
  )
}
