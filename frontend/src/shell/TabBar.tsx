import { useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Icon, type IconName } from '../ui'
import { ROUTES } from '../routes'
import { useGlide } from '../ui/motion'
import './TabBar.css'

export type TabKey = 'home' | 'library' | 'tracks' | 'search'
const TABS: { key: TabKey; to: string; icon: IconName; label: string }[] = [
  { key: 'home',    to: ROUTES.home,   icon: 'home',    label: 'shell.home' },
  { key: 'library', to: ROUTES.music,  icon: 'library', label: 'shell.library' },
  { key: 'tracks',  to: ROUTES.tracks, icon: 'tracks',  label: 'shell.tracks' },
  { key: 'search',  to: ROUTES.search, icon: 'search',  label: 'shell.search' },
]

/** Which tab a URL belongs to: music pages → Thư viện (Tracks/Search have their own), the rest → Trang chủ. */
export function tabFor(pathname: string): TabKey {
  if (pathname.startsWith(ROUTES.search)) return 'search'
  if (pathname.startsWith(ROUTES.tracks)) return 'tracks'
  if (pathname === ROUTES.music || pathname.startsWith(ROUTES.music + '/')) return 'library'
  return 'home'
}

/**
 * Phone bottom bar: 4 tabs, each ≥ 44 px (60 px tall). Re-tapping the current tab scrolls its page to the
 * top; re-tapping Tìm kiếm puts the cursor in the search field instead (`onSearchAgain`).
 */
export function TabBar({ onSearchAgain }: { onSearchAgain: () => void }) {
  const { t } = useTranslation()
  const { pathname, search } = useLocation()
  const current = tabFor(pathname), row = useRef<HTMLElement>(null)
  useGlide(row, current, '.app-tab-ic')
  return (
    <nav ref={row} className="app-tabs" aria-label={t('shell.tabs_label')}>
      {TABS.map(tab => {
        const on = tab.key === current
        return (
          <Link
            key={tab.key} to={tab.to} className="app-tab" data-tab={tab.key} aria-current={on ? 'page' : undefined}
            onClick={e => {
              if (!on) return
              if (tab.key === 'search') { e.preventDefault(); onSearchAgain(); return }
              if (pathname === tab.to && !search) { e.preventDefault(); document.querySelector('.app-main')?.scrollTo({ top: 0, behavior: 'smooth' }) }
            }}
          >
            <span className="app-tab-ic"><Icon name={tab.icon} /></span>
            <span className="app-tab-label">{t(tab.label)}</span>
          </Link>
        )
      })}
    </nav>
  )
}
