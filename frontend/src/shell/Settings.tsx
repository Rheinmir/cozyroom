import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchLastfmStatus, type LastfmStatus } from '../api'
import { API } from '../endpoints'
import { ALL_THEMES, lookShot, ready, setTheme, themeName, THEMES, type Theme } from '../theme'
import { setLanguage, type Lang } from '../i18n/i18n'
import { useBgSounds } from '../BgSoundsContext'
import { Button, Chip, Icon, Segmented, useThemeName } from '../ui'
import { useInstallState, promptInstall } from './installPrompt'
import { DayLookButton } from './DayLook'
import './Settings.css'

// Settings as small pieces: Trang chủ shows them all in the sheet behind "Tùy chỉnh".

/** One look: a photograph of Trang chủ in it, and its name. It is marked at once; the screen changes when the whole look is there (FE-A31). */
export function ThemeCard({ look, onPick }: { look: Theme; onPick?: () => Promise<unknown> }) {
  const theme = useThemeName()
  const [busy, setBusy] = useState(false)
  const pick = () => { setBusy(true); (onPick ?? (() => setTheme(look)))().finally(() => setBusy(false)) }
  return (
    <button type="button" className="set-theme" data-look={look} aria-pressed={look === theme} aria-busy={busy || undefined} onClick={pick}>
      <img src={lookShot(look)} width={400} height={250} loading="lazy" fetchPriority="low" decoding="async" alt="" /><span>{themeName(look)}</span>
    </button>
  )
}

/** The short choice in "Tùy chỉnh": six looks, the one in use always among them; the rest is one click further (FE-A13). */
export function ThemeSwitch({ onAll }: { onAll: () => void }) {
  const { t } = useTranslation()
  const theme = useThemeName()
  // fixed while the sheet is open, so nothing moves under the pointer after a choice
  const [list] = useState(() => { const six = THEMES.slice(0, 6); return six.includes(theme) ? six : [...six.slice(0, 5), theme] })
  useEffect(() => { list.forEach(ready) }, [list])   // these six change without a wait
  return (
    <>
      <div role="group" aria-label={t('settings.theme')} className="set-themes">{list.map(n => <ThemeCard key={n} look={n} />)}</div>
      <div className="set-more"><DayLookButton /><Button className="set-all" onClick={onAll}>{t('settings.theme_all', { n: ALL_THEMES.length })}</Button></div>
    </>
  )
}

/** VI · EN. Also keeps <html lang> in sync (i18n.ts, FE-I03). */
export function LanguageSwitch() {
  const { t, i18n } = useTranslation()
  return (
    <Segmented<Lang>
      label={t('settings.language')} value={i18n.language === 'en' ? 'en' : 'vi'} onChange={setLanguage}
     
      options={[
        { value: 'vi', label: t('settings.lang_vi') },
        { value: 'en', label: t('settings.lang_en') },
      ]}
    />
  )
}

/** Last.fm status / connect / disconnect: same endpoints and flow as before. Nothing is written until the user acts. */
export function LastfmSettings() {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const { data: lfm } = useQuery({ queryKey: ['lastfm-status'], queryFn: fetchLastfmStatus, staleTime: 60_000 })
  const [form, setForm] = useState(false)
  const [user, setUser] = useState('')
  const [pass, setPass] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const passRef = useRef<HTMLInputElement>(null)
  const update = (p: Partial<LastfmStatus>) => qc.setQueryData<LastfmStatus>(['lastfm-status'], s => s ? { ...s, ...p } : s)

  const login = async () => {
    if (!user || !pass) return
    setBusy(true); setErr('')
    try {
      const r = await fetch(`${API}/lastfm/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: user, password: pass }),
      })
      if (!r.ok) { setErr(await r.text()); return }
      const { username } = await r.json()
      update({ connected: true, username })
      setForm(false); setUser(''); setPass('')
    } catch { setErr(t('auth.network_error')) }
    finally { setBusy(false) }
  }
  const disconnect = () => {
    fetch(`${API}/lastfm/disconnect`, { method: 'DELETE' })
      .then(() => update({ connected: false, username: '' }))
      .catch(() => {})
  }

  if (!lfm) return null
  if (!lfm.configured) return <p className="set-note">{t('settings.lastfm_off')}</p>
  if (lfm.connected) {
    return (
      <div className="set-line">
        <span className="set-status"><span className="set-dot" aria-hidden="true" />{t('settings.lastfm_connected', { user: lfm.username })}</span>
        <Button variant="ghost" onClick={disconnect}>{t('auth.disconnect')}</Button>
      </div>
    )
  }
  if (!form) return <Button icon="lastfm" onClick={() => setForm(true)}>{t('auth.connect_lastfm')}</Button>
  return (
    <form className="set-form" onSubmit={e => { e.preventDefault(); login() }}>
      <input className="set-input" placeholder={t('auth.username')} aria-label={t('auth.username')} autoComplete="username"
        value={user} onChange={e => setUser(e.target.value)} autoFocus
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); passRef.current?.focus() } }} />
      <input ref={passRef} className="set-input" type="password" placeholder={t('auth.password')} aria-label={t('auth.password')}
        autoComplete="current-password" value={pass} onChange={e => setPass(e.target.value)} />
      {err && <p className="set-err" role="alert">{err}</p>}
      <div className="set-line">
        <Button type="submit" variant="solid" disabled={busy}>{busy ? t('ui.loading') : t('auth.login')}</Button>
        <Button variant="ghost" onClick={() => { setForm(false); setErr('') }}>{t('auth.cancel')}</Button>
      </div>
    </form>
  )
}

/** Background sounds: one-of-N (or off) + volume. Used inline on Trang chủ and in the desktop bar's sheet. */
export function BgSoundsList() {
  const { t } = useTranslation()
  const { sounds, active, volume, setActive, setVolume } = useBgSounds()
  return (
    <div className="set-bg">
      <div className="set-chips" role="group" aria-label={t('settings.bg')}>
        <Chip pressed={!active} onClick={() => setActive(null)}>{t('settings.bg_off')}</Chip>
        {sounds.map(s => (
          <Chip key={s.name} pressed={active === s.name} onClick={() => setActive(active === s.name ? null : s.name)}>{t(`settings.sound_${s.name}`, { defaultValue: s.label })}</Chip>
        ))}
      </div>
      <label className="set-vol">
        <Icon name="sound" />
        <input type="range" min={0} max={1} step={0.01} value={volume} aria-label={t('settings.bg_volume')}
          style={{ '--pct': `${volume * 100}%` } as CSSProperties} onChange={e => setVolume(parseFloat(e.target.value))} />
      </label>
    </div>
  )
}

/** "Cài app": the browser's install button where there is one, the Share → Add to Home Screen steps on iPhone. */
export function InstallHint() {
  const { t } = useTranslation()
  const state = useInstallState()
  if (state === 'none') return null
  if (state === 'installed') return <p className="set-note">{t('settings.install_done')}</p>
  if (state === 'ios') return <p className="set-note">{t('settings.install_ios')}</p>
  return (
    <div className="set-line">
      <p className="set-note">{t('install.description')}</p>
      <Button icon="install" variant="solid" onClick={() => { promptInstall() }}>{t('install.action')}</Button>
    </div>
  )
}
