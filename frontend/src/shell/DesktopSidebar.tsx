import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Icon } from '../ui'
import { ROUTES } from '../routes'
import { MODULES, type Module } from './modules'
import { SearchField } from './SearchField'
import { ThemeSwitch, LanguageSwitch } from './Settings'
import './DesktopSidebar.css'

// Routes that are a prefix of another module's route: only exact matches mark them current.
const END = new Set<string>([ROUTES.music, ROUTES.ai])

function SideLink({ m, end }: { m: Pick<Module, 'to' | 'icon' | 'label'>; end?: boolean }) {
  const { t } = useTranslation()
  return (
    <NavLink to={m.to} end={end} className="side-a">
      <Icon name={m.icon} /><span>{t(m.label)}</span>
    </NavLink>
  )
}

/** Theme + language: set once, rarely touched, so one row that unfolds upward. Starts folded. */
function SideSettings() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  return (
    <div className="side-foot">
      {open && <div id="side-set" className="side-set"><ThemeSwitch compact /><LanguageSwitch compact /></div>}
      <button type="button" className="side-a side-set-btn" aria-expanded={open} aria-controls={open ? 'side-set' : undefined} onClick={() => setOpen(o => !o)}>
        <Icon name="settings" /><span>{t('shell.appearance')}</span><Icon name={open ? 'chevron-down' : 'chevron-up'} className="side-set-chev" />
      </button>
    </div>
  )
}

/** Desktop (≥ 900 px) left sidebar: brand, THE search field, every module, theme + language (folded). */
export function DesktopSidebar() {
  const { t } = useTranslation()
  return (
    <aside className="app-side">
      <Link to={ROUTES.home} className="side-brand">
        <span className="side-brand-mark"><Icon name="music" /></span>
        <span>{t('shell.brand')}</span>
      </Link>
      <SearchField variant="side" />
      <nav className="side-nav" aria-label={t('shell.nav_label')}>
        <SideLink m={{ to: ROUTES.home, icon: 'home', label: 'shell.home' }} end />
        <p className="side-group">{t('shell.group_music')}</p>
        {MODULES.filter(m => m.group === 'music').map(m => <SideLink key={m.key} m={m} end={END.has(m.to)} />)}
        <p className="side-group">{t('shell.group_other')}</p>
        {MODULES.filter(m => m.group === 'other').map(m => <SideLink key={m.key} m={m} end={END.has(m.to)} />)}
      </nav>
      <SideSettings />
    </aside>
  )
}
