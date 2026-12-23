import { useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { LIBRARY_STALE_TIME, fetchEbooks, fetchPlayStats, fetchStats, fetchTrending, fetchTrendingDates, fetchVideos } from '../api'
import { Cover, Icon, Sheet, type IconName } from '../ui'
import { ROOMS, type RoomKey } from '../shell/rooms'
import { ThemeSwitch, LanguageSwitch, LastfmSettings, BgSoundsList, InstallHint } from '../shell/Settings'
import { useInstallState } from '../shell/installPrompt'
import './HomePage.css'

const FIVE_MIN = 5 * 60_000

/** What each door shows. Same query keys as the rooms themselves, so opening a room does not ask again (FE-D01). */
function useDoors(): Partial<Record<RoomKey, { line?: string; art?: ReactNode }>> {
  const { t, i18n } = useTranslation()
  const n = new Intl.NumberFormat(i18n.language === 'en' ? 'en' : 'vi')
  const { data: stats } = useQuery({ queryKey: ['stats'], queryFn: fetchStats, staleTime: FIVE_MIN })
  const { data: plays } = useQuery({ queryKey: ['stats', 'plays', 90], queryFn: () => fetchPlayStats(90), staleTime: FIVE_MIN })
  const { data: videos } = useQuery({ queryKey: ['videos'], queryFn: fetchVideos, staleTime: LIBRARY_STALE_TIME })
  const { data: books } = useQuery({ queryKey: ['ebooks'], queryFn: fetchEbooks, staleTime: LIBRARY_STALE_TIME })
  const { data: dates } = useQuery({ queryKey: ['trending-dates'], queryFn: fetchTrendingDates, staleTime: FIVE_MIN })
  const day = dates?.[0]
  const { data: repos } = useQuery({ queryKey: ['trending-repos', day], queryFn: () => fetchTrending(day), enabled: !!day, staleTime: FIVE_MIN })

  // the covers the family plays most, each album once
  const covers = [...new Map((plays?.top ?? []).filter(p => p.cover_url).map(p => [p.cover_url, p])).values()].slice(0, 6)
  const series = videos?.find(v => v.group_name)?.group_name
  const news = repos?.filter(r => r.problem_solved).slice(0, 4) ?? []
  const short = (name: string) => name.split('/').pop()

  return {
    music: {
      line: stats && t('rooms.music_count', { tracks: n.format(stats.tracks), albums: n.format(stats.albums) }),
      art: <span className="hub-covers">{covers.map(p => <Cover key={p.cover_url} src={p.cover_url} seed={p.cover_url} label={p.album_title} size={200} className="hub-cover" eager />)}</span>,
    },
    paper: {
      art: news.length > 0 && (
        <span className="hub-news" lang="vi">
          <span className="hub-lead">{news[0].problem_solved}</span>
          <span className="hub-by">{short(news[0].name)}</span>
          {news.slice(1).map(r => <span key={r.id} className="hub-item"><b>{short(r.name)}</b> {r.problem_solved}</span>)}
        </span>
      ),
    },
    films: {
      line: videos?.length ? t('rooms.films_count', { n: n.format(videos.length) }) : undefined,
      art: <span className="hub-screen">{series && <span>{series}</span>}</span>,
    },
    // spines, never titles: some books in the library are marked sensitive
    books: { line: books?.length ? t('rooms.books_count', { n: n.format(books.length) }) : undefined, art: <span className="hub-shelf">{Array.from({ length: 11 }, (_, i) => <i key={i} />)}</span> },
    comics: { art: <span className="hub-panels"><i /><i /><i /></span> },
    notes: { art: <span className="hub-sheet" /> },
    ai: { art: <span className="hub-bubble">{t('rooms.ai_hello')}</span> },
    system: { art: <Icon name="tools" className="hub-tool" /> },
  }
}

function SettingRow({ icon, title, hint, children }: { icon: IconName; title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="home-set">
      <div className="home-set-head">
        <Icon name={icon} />
        <div className="home-set-label">
          <h3>{title}</h3>
          {hint && <p>{hint}</p>}
        </div>
      </div>
      <div className="home-set-body">{children}</div>
    </div>
  )
}

/**
 * "/" Trang chủ (PWA start page): where a room is chosen. The doors stand still and open right away; their
 * numbers and pictures arrive after, and a request that fails only leaves the plain line of text.
 * What is playing is in the player bar / mini player below, so it is not repeated here.
 */
export default function HomePage() {
  const { t } = useTranslation()
  const doors = useDoors()
  const install = useInstallState()
  const [settings, setSettings] = useState(false)
  const btn = useRef<HTMLButtonElement>(null)
  const h = new Date().getHours()
  const greeting = h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening'

  return (
    <div className="home">
      <header className="home-top">
        <h1>{t(`hub.greeting_${greeting}`)}</h1>
        <button type="button" ref={btn} className="home-custom" aria-label={t('shell.appearance')} aria-haspopup="dialog" aria-expanded={settings} onClick={() => setSettings(true)}>
          <Icon name="settings" /><span>{t('shell.appearance')}</span>
        </button>
      </header>
      <nav className="hub" aria-label={t('rooms.choose')}>
        {ROOMS.map(r => (
          <Link key={r.key} to={r.pages[0].to} className={`home-tile hub-${r.key}`} data-room={r.key}>
            <span className="hub-art" aria-hidden="true">{doors[r.key]?.art}</span>
            <span className="hub-name">{t(r.key === 'paper' ? 'rooms.paper_plate' : r.label)}</span>
            <span className="hub-line">{doors[r.key]?.line || t(r.line)}</span>
          </Link>
        ))}
      </nav>
      <Sheet open={settings} onClose={() => setSettings(false)} label={t('shell.appearance')} cancelLabel={t('ui.close')} anchor={btn.current} className="home-sheet">
        <SettingRow icon="sun" title={t('settings.theme')}><ThemeSwitch /></SettingRow>
        <SettingRow icon="language" title={t('settings.language')}><LanguageSwitch /></SettingRow>
        <SettingRow icon="lastfm" title={t('settings.lastfm')} hint={t('settings.lastfm_hint')}><LastfmSettings /></SettingRow>
        <SettingRow icon="sound" title={t('settings.bg')} hint={t('settings.bg_hint')}><BgSoundsList /></SettingRow>
        {install !== 'none' && <SettingRow icon="install" title={t('settings.install')}><InstallHint /></SettingRow>}
      </Sheet>
    </div>
  )
}
