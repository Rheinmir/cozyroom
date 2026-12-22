import { useRef, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { usePlayer } from '../PlayerContext'
import { useBgSounds } from '../BgSoundsContext'
import { useScrollRestoration } from '../useScrollRestoration'
import { ROUTES, isRoute } from '../routes'
import { IconButton, Sheet, useCoverAccent } from '../ui'
import NowPlayingOverlay from '../components/NowPlayingOverlay'
import QueueList from '../components/QueueList'
import { DesktopSidebar } from './DesktopSidebar'
import { TabBar } from './TabBar'
import { MiniPlayer } from './MiniPlayer'
import { PlayerBar } from './PlayerBar'
import { SearchField, type SearchFieldHandle } from './SearchField'
import { BgSoundsList } from './Settings'
import { useDesktop } from './useDesktop'
import './installPrompt'   // captures `beforeinstallprompt` as early as possible
import './AppShell.css'

/**
 * The app frame. Pages render as `children` inside `<main class="app-main">`, the ONE scroll container
 * (scroll restoration and BackButton use it). Phone (< 900 px): content + bottom dock = [search field on
 * the Search screen] + mini player + 4-tab bar; `--dock-h` on .app-shell is the dock's height, pages get
 * it as bottom padding automatically. Desktop: sidebar | content, player bar along the bottom.
 * Now Playing: usePlayer().setNpoOpen(true) (also setNpoTab('lyrics') for the lyrics view).
 * The sidebar stays mounted on phones (hidden by CSS); the dock / player bar mount per layout (useDesktop).
 */
export default function AppShell({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const mainRef = useRef<HTMLElement>(null)
  useScrollRestoration(mainRef)
  const { track, npoOpen, queueOpen, setQueueOpen, playbackError, setPlaybackError } = usePlayer()
  const bg = useBgSounds()
  useCoverAccent(track?.album_id || null)   // accent of the whole app follows the playing cover
  const { pathname } = useLocation()
  const onSearch = isRoute(pathname, ROUTES.search)
  const searchRef = useRef<SearchFieldHandle>(null)
  const desktop = useDesktop()
  const mini = !!track && !npoOpen && !desktop

  return (
    <div className="app-shell" data-mini={mini ? '' : undefined} data-search={onSearch ? '' : undefined} data-bar={track ? '' : undefined}>
      <DesktopSidebar />
      <main className="app-main" ref={mainRef}>{children}</main>
      {/* mounted per layout (not just hidden) so a hidden lazy cover never waits forever */}
      {desktop ? <PlayerBar /> : (
        <div className="app-dock">
          {onSearch && <div className="app-dock-search"><SearchField ref={searchRef} variant="dock" /></div>}
          {mini && <MiniPlayer />}
          <TabBar onSearchAgain={() => searchRef.current?.focus()} />
        </div>
      )}

      <NowPlayingOverlay />
      <Sheet open={queueOpen && !npoOpen} onClose={() => setQueueOpen(false)} label={t('player.queue')} cancelLabel={t('ui.close')} className="app-queue">
        <QueueList />
      </Sheet>
      <Sheet open={bg.panelOpen} onClose={() => bg.setPanelOpen(false)} label={t('settings.bg')} cancelLabel={t('ui.close')}>
        <h2 className="app-sheet-title">{t('settings.bg')}</h2>
        <BgSoundsList />
      </Sheet>
      {playbackError && (
        <div className="app-toast" role="alert">
          <div className="app-toast-text">
            <strong>{t('player.playback_failed')}</strong>
            <span>{t('player.playback_error', { message: playbackError.message, code: playbackError.code })}</span>
          </div>
          <IconButton icon="close" label={t('ui.close')} onClick={() => setPlaybackError(null)} />
        </div>
      )}
    </div>
  )
}
