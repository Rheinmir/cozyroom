import { Routes, Route, Navigate, useParams, useLocation, generatePath } from 'react-router-dom'
import { PlayerProvider } from './PlayerContext'
import { BgSoundsProvider } from './BgSoundsContext'
import { DialogProvider } from './DialogContext'
import AppShell from './shell/AppShell'
import HomePage from './pages/HomePage'
import LibraryPage from './pages/LibraryPage'
import ArtistsPage from './pages/ArtistsPage'
import DiscoverPage from './pages/DiscoverPage'
import ArtistPage from './pages/ArtistPage'
import AlbumPage from './pages/AlbumPage'
import AlbumsPage from './pages/AlbumsPage'
import TracksPage from './pages/TracksPage'
import SearchPage from './pages/SearchPage'
import VideosPage from './pages/VideosPage'
import VideoPlayerPage from './pages/VideoPlayerPage'
import TrendingPage from './pages/TrendingPage'
import EbooksPage from './pages/EbooksPage'
import EbookReaderPage from './pages/EbookReaderPage'
import ComicsPage from './pages/ComicsPage'
import PlaylistsPage from './pages/PlaylistsPage'
import NotesPage from './pages/NotesPage'
import AIAssistantPage from './pages/AIAssistantPage'
import AIStatsPage from './pages/AIStatsPage'
import MusicStatsPage from './pages/MusicStatsPage'
import ToolsPage from './pages/ToolsPage'
import RequestLogPage from './pages/RequestLogPage'
import { ROUTES, LEGACY_REDIRECTS } from './routes'

// Old URL -> new URL: keeps :id params, ?query, #hash and router state (e.g. the AI prompt).
function LegacyRedirect({ to }: { to: string }) {
  const params = useParams()
  const { search, hash, state } = useLocation()
  return <Navigate to={{ pathname: generatePath(to, params), search, hash }} state={state} replace />
}

export default function AppRoutes() {
  return (
    <DialogProvider>
    <BgSoundsProvider>
    <PlayerProvider>
      <AppShell>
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
          <Route path={ROUTES.trending}    element={<TrendingPage />} />
          <Route path={ROUTES.ebooks}      element={<EbooksPage />} />
          <Route path={ROUTES.ebook}   element={<EbookReaderPage />} />
          <Route path={ROUTES.comics}      element={<ComicsPage />} />
          <Route path={ROUTES.playlists}   element={<PlaylistsPage />} />
          <Route path={ROUTES.notes}       element={<NotesPage />} />
          <Route path={ROUTES.ai}          element={<AIAssistantPage />} />
          <Route path={ROUTES.aiStats}    element={<AIStatsPage />} />
          <Route path={ROUTES.musicStats} element={<MusicStatsPage />} />
          <Route path={ROUTES.tools}       element={<ToolsPage />} />
          <Route path={ROUTES.debug}       element={<RequestLogPage />} />
          {LEGACY_REDIRECTS.map(([from, to]) => <Route key={from} path={from} element={<LegacyRedirect to={to} />} />)}
        </Routes>
      </AppShell>
    </PlayerProvider>
    </BgSoundsProvider>
    </DialogProvider>
  )
}
