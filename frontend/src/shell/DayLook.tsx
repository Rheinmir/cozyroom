import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useBgSounds } from '../BgSoundsContext'
import { usePlayer } from '../PlayerContext'
import { issuesQuery } from '../paper/paper'
import { ROUTES, isRoute } from '../routes'
import { ALL_THEMES, followsDay, getTheme, hearsDay, startDay, stopDay, themeName, wearDay } from '../theme'
import { Button, useThemeName } from '../ui'
import './DayLook.css'

/** The look of the newest issue that has one. A look this version of the app does not know yet is left out. */
function useDay(on = true) {
  const { data } = useQuery({ ...issuesQuery, enabled: on })
  const day = data?.find(i => i.look), key = ALL_THEMES.find(t => t === day?.look?.key)
  return key && day?.look ? { ...day.look, key } : undefined
}

/** In the shell: puts the look and the background sound of the day on, for those who follow the paper. Asked again when the app comes back to the front. */
export function DayLookKeeper() {
  useThemeName()   // a look chosen by hand ends both: look again then
  const day = useDay(followsDay()), key = day?.key, sound = (hearsDay() && day?.sound) || null
  const { setDay, hush } = useBgSounds()
  const { isPlaying } = usePlayer(), film = isRoute(useLocation().pathname, ROUTES.video)
  useEffect(() => { if (key && followsDay() && key !== getTheme()) wearDay(key) }, [key])
  useEffect(() => { setDay(sound) }, [sound, setDay])
  useEffect(() => { hush(isPlaying || film) }, [isPlaying, film, hush])
  return null
}

/** What today is about, the look and the sound the paper chose for it, and the button that follows the paper from now on, or stops. */
export function DayLookCard() {
  const { t } = useTranslation()
  const theme = useThemeName(), day = useDay(), { setDay } = useBgSounds()
  const [failed, setFailed] = useState(false), [, seen] = useState(0)
  if (!day) return null
  const on = followsDay() && theme === day.key
  const act = () => { (on ? stopDay() : startDay(day.key)).then(ok => { setFailed(!ok); setDay((ok && hearsDay() && day.sound) || null); seen(n => n + 1) }) }
  return (
    <section className="day-look" aria-label={t('settings.day')} data-day={day.key} data-on={on || undefined}>
      <img src={`/looks/t/${day.key}.webp`} width={400} height={250} loading="lazy" decoding="async" alt="" />
      <div className="day-look-say">
        {day.topic && <h3 lang="vi">{day.topic}</h3>}
        <p className="day-look-is">{t('settings.day')}: <b>{themeName(day.key)}</b>{day.sound && <><br />{t('settings.day_sound', { name: t(`settings.sound_${day.sound}`, { defaultValue: day.sound }) })}</>}</p>
        <p lang="vi">{day.why}</p>
      </div>
      <Button variant={on ? 'ghost' : 'solid'} onClick={act}>{t(on ? 'settings.day_off' : 'settings.day_on')}</Button>
      {failed && <p className="day-look-fail" role="alert">{t('settings.theme_fail')}</p>}
    </section>
  )
}
