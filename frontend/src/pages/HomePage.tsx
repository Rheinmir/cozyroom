import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { usePlayer } from '../PlayerContext'
import { fetchStats, trackArt } from '../api'
import { ROUTES } from '../routes'
import { Cover, Icon, IconButton, PageHeader, coverWidth, coverToneStyle, useCoverTone, type IconName } from '../ui'
import { MODULES } from '../shell/modules'
import { fmtTime } from '../shell/format'
import { ThemeSwitch, LanguageSwitch, LastfmSettings, BgSoundsList, InstallHint } from '../shell/Settings'
import { useInstallState } from '../shell/installPrompt'
import './HomePage.css'

/**
 * "Nghe tiếp": the current (or restored) track in its cover colour. One tap on the round button plays;
 * the rest of the card opens Now Playing. Rendering it sends nothing but GETs (FE-D04).
 */
export function ResumeCard() {
  const { t } = useTranslation()
  const { track, isPlaying, progress, duration, toggle, setNpoOpen } = usePlayer()
  const tone = useCoverTone(track?.album_id || null, track?.album_id || track?.id)
  if (!track) {
    return (
      <section className="home-resume home-resume--empty" aria-label={t('home.resume')}>
        <span className="home-resume-ic"><Icon name="music" /></span>
        <span className="home-resume-text">
          <span className="home-resume-title">{t('home.nothing')}</span>
          <span className="home-resume-sub">{t('home.nothing_sub')}</span>
        </span>
        <Link to={ROUTES.music} className="ui-btn ui-btn--solid">{t('home.open_library')}</Link>
      </section>
    )
  }
  const dur = duration || track.duration_s || 0
  const pct = dur > 0 ? Math.min(100, (progress / dur) * 100) : 0
  return (
    <section className="home-resume ui-tone" style={{ ...coverToneStyle(tone), '--pct': `${pct}%` } as CSSProperties} aria-label={t('home.resume')}>
      <button type="button" className="home-resume-main" onClick={() => setNpoOpen(true)} aria-label={t('shell.open_now_playing', { title: track.title })}>
        <Cover src={trackArt(track, coverWidth(104))} seed={track.album_id || track.id} label={track.title} size={76} className="home-resume-cover" eager />
        <span className="home-resume-text">
          <span className="home-resume-eyebrow">{t('home.resume')}</span>
          <span className="home-resume-title">{track.title}</span>
          <span className="home-resume-sub">{track.artist_name ? `${track.artist_name} · ` : ''}<span className="u-num">{fmtTime(progress)} / {fmtTime(dur)}</span></span>
          <span className="home-resume-bar" aria-hidden="true"><i /></span>
        </span>
      </button>
      <IconButton icon={isPlaying ? 'pause' : 'play'} label={isPlaying ? t('player.pause') : t('player.play')} size="lg" variant="solid" onClick={toggle} />
    </section>
  )
}

function Tiles({ group }: { group: 'music' | 'other' }) {
  const { t } = useTranslation()
  return (
    <div className="home-grid">
      {MODULES.filter(m => m.group === group).map(m => (
        <Link key={m.key} to={m.to} className="home-tile" data-module={m.key}>
          <span className="home-tile-ic"><Icon name={m.icon} /></span>
          <span className="home-tile-text">
            <span className="home-tile-name">{t(m.label)}</span>
            <span className="home-tile-desc">{t(m.desc)}</span>
          </span>
        </Link>
      ))}
    </div>
  )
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

/** "/" Trang chủ (PWA start page): Nghe tiếp, every module, and Cài đặt. */
export default function HomePage() {
  const { t, i18n } = useTranslation()
  const install = useInstallState()
  const { data: stats } = useQuery({ queryKey: ['stats'], queryFn: fetchStats, staleTime: 5 * 60_000 })
  const n = new Intl.NumberFormat(i18n.language === 'en' ? 'en' : 'vi')
  const h = new Date().getHours()
  const greeting = h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening'

  return (
    <div className="home">
      <PageHeader
        title={t(`hub.greeting_${greeting}`)}
        sub={stats ? t('home.stats', { artists: n.format(stats.artists), albums: n.format(stats.albums), tracks: n.format(stats.tracks) }) : undefined}
      />
      <ResumeCard />

      <section className="home-sec" aria-labelledby="home-modules">
        <h2 id="home-modules" className="ui-h2">{t('home.modules')}</h2>
        <h3 className="home-group ui-eyebrow">{t('shell.group_music')}</h3>
        <Tiles group="music" />
        <h3 className="home-group ui-eyebrow">{t('shell.group_other')}</h3>
        <Tiles group="other" />
      </section>

      <section className="home-sec" aria-labelledby="home-settings">
        <h2 id="home-settings" className="ui-h2">{t('home.settings')}</h2>
        <div className="home-card">
          <SettingRow icon="sun" title={t('settings.theme')}><ThemeSwitch /></SettingRow>
          <SettingRow icon="language" title={t('settings.language')}><LanguageSwitch /></SettingRow>
          <SettingRow icon="lastfm" title={t('settings.lastfm')} hint={t('settings.lastfm_hint')}><LastfmSettings /></SettingRow>
          <SettingRow icon="sound" title={t('settings.bg')} hint={t('settings.bg_hint')}><BgSoundsList /></SettingRow>
          {install !== 'none' && <SettingRow icon="install" title={t('settings.install')}><InstallHint /></SettingRow>}
        </div>
      </section>
    </div>
  )
}
