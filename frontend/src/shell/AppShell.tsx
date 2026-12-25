import { useEffect, useRef, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { usePlayer } from '../PlayerContext'
import { useBgSounds } from '../BgSoundsContext'
import { useScrollRestoration } from '../useScrollRestoration'
import { ROUTES, isRoute } from '../routes'
import { Icon, IconButton, Sheet, useCoverAccent } from '../ui'
import NowPlaying from '../nowplaying/NowPlaying'
import { NpQueue } from '../nowplaying/NpQueue'
import { RoomBar, RoomTabs } from './RoomBar'
import { roomFor } from './rooms'
import { noteVisit } from './recent'
import { TabBar } from './TabBar'
import { MiniPlayer } from './MiniPlayer'
import { PlayerBar } from './PlayerBar'
import { SearchField, type SearchFieldHandle } from './SearchField'
import { BgSoundsList } from './Settings'
import { useDesktop } from './useDesktop'
import { DayLookKeeper } from './DayLook'
import './installPrompt'   // captures `beforeinstallprompt` as early as possible
import './AppShell.css'

/**
 * The app frame. Pages render as `children` inside `<main class="app-main">`, the ONE scroll container
 * (scroll restoration and BackButton use it). Phone (< 900 px): content + bottom dock = [search field on
 * the Search screen] + [Trang chủ button] mini player + 4-tab bar; `--dock-h` on .app-shell is the dock's height,
 * pages get it as bottom padding automatically. Desktop: room bar, content, player bar, each the full width.
 * There is no menu shared by all pages: Trang chủ is where a room is chosen (rooms.ts). On a phone the tab bar
 * belongs to the music room; every other room has the Trang chủ button at the same bottom-left place.
 * Now Playing: usePlayer().setNpoOpen(true) (also setNpoTab('lyrics') for the lyrics view).
 * Room bar, dock and player bar mount per layout (useDesktop).
 */
export default function AppShell({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const mainRef = useRef<HTMLElement>(null)
  useScrollRestoration(mainRef)
  const { track, npoOpen, queueOpen, setQueueOpen, playbackError, setPlaybackError } = usePlayer()
  const bg = useBgSounds()
  const { pathname } = useLocation()
  useEffect(() => { noteVisit(pathname) }, [pathname])
  const onSearch = isRoute(pathname, ROUTES.search)
  const searchRef = useRef<SearchFieldHandle>(null)
  const desktop = useDesktop()
  useCoverAccent(track?.album_id || null)
  const mini = !!track && !npoOpen && !desktop
  const atHome = isRoute(pathname, ROUTES.home), room = roomFor(pathname)
  const tabs = room?.key === 'music', homeBtn = !atHome && !tabs
  // phone: the room's pages on its list screens, not above an album or an artist
  const phoneTabs = !desktop && room && room.pages.length > 1 && room.pages.some(p => isRoute(pathname, p.to))

  return (
    <div className="app-shell" data-mini={mini ? '' : undefined} data-search={onSearch ? '' : undefined} data-home={atHome ? '' : undefined} data-bar={track ? '' : undefined} data-dock={tabs ? 'tabs' : homeBtn ? 'home' : undefined}>
      {desktop && !atHome && <RoomBar room={room} />}
      <main className="app-main" ref={mainRef}>{phoneTabs && <RoomTabs room={room} />}{children}</main>
      {/* mounted per layout (not just hidden) so a hidden lazy cover never waits forever */}
      {desktop ? <PlayerBar /> : (
        <div className="app-dock">
          {onSearch && <div className="app-dock-search"><SearchField ref={searchRef} variant="dock" /></div>}
          {(mini || homeBtn) && (
            <div className="app-dock-row">
              {homeBtn && <Link to={ROUTES.home} className="app-home-btn" aria-label={t('rooms.back_home')}><Icon name="home" /></Link>}
              {mini && <MiniPlayer />}
            </div>
          )}
          {tabs && <TabBar onSearchAgain={() => searchRef.current?.focus()} />}
        </div>
      )}

      <DayLookKeeper />
      <NowPlaying />
      <Sheet open={queueOpen && !npoOpen} onClose={() => setQueueOpen(false)} label={t('player.queue')} cancelLabel={t('ui.close')} className="app-queue">
        <NpQueue />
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
