import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useBgSounds } from '../BgSoundsContext'
import { useDialogs } from '../DialogContext'
import { usePlayer } from '../PlayerContext'
import { issuesQuery } from '../paper/paper'
import { ROUTES, isRoute } from '../routes'
import { ALL_THEMES, followsDay, hearsDay, meetHouse, sharedDay, startDay, stopDay, wearDay } from '../theme'
import { Button, useThemeName } from '../ui'

/** The look of the newest issue that has one. A look this version of the app does not know yet is left out. */
function useDay(on = true) {
  const { data } = useQuery({ ...issuesQuery, enabled: on })
  const day = data?.find(i => i.look), key = ALL_THEMES.find(t => t === day?.look?.key)
  return key && day?.look ? { ...day.look, key, date: day.date } : undefined
}

/** In the shell: puts the look and the background sound of the day on, for those who follow the paper. Asked again when the app comes back to the front. */
export function DayLookKeeper() {
  useThemeName()   // a look chosen by hand ends both: look again then
  const day = useDay(followsDay()), key = day?.key, date = day?.date, sound = (hearsDay() && day?.sound) || null
  const { setDay, hush } = useBgSounds()
  const { isPlaying } = usePlayer(), film = isRoute(useLocation().pathname, ROUTES.video)
  // another app of the house may have a newer issue than the list kept here: that one stays
  useEffect(() => { if (key && date && followsDay() && date >= sharedDay()) wearDay(key, date) }, [key, date])
  useEffect(() => {
    const back = () => { if (!document.hidden) meetHouse() }
    document.addEventListener('visibilitychange', back); window.addEventListener('pageshow', back); window.addEventListener('focus', back)
    return () => { document.removeEventListener('visibilitychange', back); window.removeEventListener('pageshow', back); window.removeEventListener('focus', back) }
  }, [])
  useEffect(() => { setDay(sound) }, [sound, setDay])
  useEffect(() => { hush(isPlaying || film) }, [isPlaying, film, hush])
  return null
}

/** One button: follows the paper every day, or goes back to the own look. Nothing else is said here: the look itself shows it (FE-A27). */
export function DayLookButton() {
  const { t } = useTranslation(), { toast } = useDialogs()
  const theme = useThemeName(), day = useDay(), { setDay } = useBgSounds(), [, seen] = useState(0)
  if (!day) return null
  const on = followsDay() && theme === day.key
  const act = () => { (on ? stopDay() : startDay(day.key, day.date)).then(ok => { if (!ok) toast(t('settings.theme_fail')); setDay((ok && hearsDay() && day.sound) || null); seen(n => n + 1) }) }
  return <Button className="day-look" variant={on ? 'solid' : 'soft'} aria-pressed={on} onClick={act}>{t('settings.day_on')}</Button>
}
