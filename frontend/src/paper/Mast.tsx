import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { motion } from './motion'
import { dayOf } from './paper'
import './paper.css'

export const useStill = () => useSyncExternalStore(motion.subscribe, motion.still)

const TICKS = Array.from({ length: 60 }, (_, i) => {
  const a = i * Math.PI / 30, r = i % 5 ? 37 : 34, p = (q: number) => `${(50 + Math.sin(a) * q).toFixed(1)} ${(50 - Math.cos(a) * q).toFixed(1)}`
  return `M${p(r)}L${p(40)}`
}).join('')

function Clock({ still }: { still: boolean }) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => { if (!document.hidden) setNow(new Date()) }, still ? 30_000 : 1000)
    return () => clearInterval(id)
  }, [still])
  const s = now.getSeconds(), m = now.getMinutes() + s / 60, h = now.getHours() % 12 + m / 60
  return (
    <svg className="np-eng" viewBox="0 0 100 100" aria-hidden="true">
      <circle cx="50" cy="50" r="47" /><circle cx="50" cy="50" r="43" /><path d={TICKS} strokeWidth="1" />
      <path d="M50 56V29" strokeWidth="4" transform={`rotate(${h * 30} 50 50)`} />
      <path d="M50 58V17" strokeWidth="2.4" transform={`rotate(${m * 6} 50 50)`} />
      {!still && <path d="M50 62V14" strokeWidth="1" transform={`rotate(${s * 6} 50 50)`} />}
      <circle cx="50" cy="50" r="2.6" fill="currentColor" />
    </svg>
  )
}

const Cup = () => (
  <svg className="np-eng" viewBox="0 0 100 100" aria-hidden="true">
    <g className="np-steam"><path d="M36 40c-6-7 6-11 0-18s4-10 1-14" /><path d="M49 38c-6-7 6-11 0-18s4-10 1-14" /><path d="M62 40c-6-7 6-11 0-18s4-10 1-14" /></g>
    <path d="M20 47h58v13c0 15-11 25-29 25S20 75 20 60z" /><ellipse cx="49" cy="47" rx="29" ry="5" />
    <path d="M78 52c12-3 17 4 14 12s-13 11-20 9M78 58c6-2 9 2 7 6s-6 6-10 6M8 88c12 7 70 7 82 0M14 88h70" />
    <path strokeWidth="1" d="M25 58c0 12 6 20 15 23M29 56c0 12 6 19 15 26M33 57c1 11 7 19 16 26M38 58c1 10 6 18 13 25M44 58c1 9 5 17 10 24" />
  </svg>
)

/** The top of every page of the paper: nameplate, day of the issue, and the switch that stops all movement. */
export function Mast({ date, left, right }: { date?: string; left: ReactNode; right?: ReactNode }) {
  const { t, i18n } = useTranslation()
  const still = useStill()
  const day = date && dayOf(date).toLocaleDateString(i18n.language === 'en' ? 'en' : 'vi', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  return (
    <header className="np-mast">
      <div className="np-ear"><Cup /><p>{left}</p></div>
      <h1>{t('rooms.paper_plate')}</h1>
      <div className="np-ear np-ear--r"><p>{right}</p><Clock still={still} /></div>
      <div className="np-folio">
        <span>{day}</span>
        {!motion.forced() && <button type="button" className="np-motion" onClick={() => motion.set(!still)}>{t(still ? 'paper.move' : 'paper.still')}</button>}
      </div>
    </header>
  )
}

/** Copies a job sheet, so the owner can paste it to any agent. */
export function CopyJob({ sheet, label }: { sheet: string; label: string }) {
  const { t } = useTranslation()
  const [done, setDone] = useState<boolean | null>(null)
  useEffect(() => { if (done === null) return; const id = setTimeout(() => setDone(null), 2500); return () => clearTimeout(id) }, [done])
  const copy = async () => {
    try { await navigator.clipboard.writeText(sheet); setDone(true) } catch { setDone(false) }
  }
  return <button type="button" className="np-copy" onClick={copy} aria-live="polite">{done === null ? label : t(done ? 'paper.copied' : 'paper.copy_failed')}</button>
}
