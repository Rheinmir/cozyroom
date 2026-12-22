import { useRef, useState, type PointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { BUCKETS, rankOf } from './sections'
import './Scrubber.css'

/**
 * Right-edge index for the long lists: A–C … V–Z, 中, 日, # — 11 targets of 44×44 px (letters are
 * bucketed so every target stays thumb-sized). Tap one, or slide a finger along it: the list jumps to the
 * first section of that bucket (or the next section that exists). A bubble shows the bucket while sliding.
 * Hook for checks: [data-scrubber] on the nav, data-bucket on each button.
 */
export function Scrubber({ secs, onJump }: { secs: string[]; onJump: (sec: string) => void }) {
  const { t } = useTranslation()
  const nav = useRef<HTMLElement>(null)
  const [active, setActive] = useState<{ i: number; top: number } | null>(null)
  const last = useRef(-1)
  const present = new Set(secs)

  const target = (i: number) => {
    const b = BUCKETS[i]
    const hit = b.secs.find(s => present.has(s))
    if (hit) return hit
    const from = rankOf(b.secs[0])
    return secs.find(s => rankOf(s) > from) ?? secs[secs.length - 1]
  }
  const jump = (i: number) => { const s = target(i); if (s) onJump(s) }

  const pick = (y: number) => {
    const kids = [...(nav.current?.children ?? [])] as HTMLElement[]
    const i = kids.findIndex(k => { const r = k.getBoundingClientRect(); return y >= r.top && y < r.bottom })
    return i < 0 ? null : { i, top: kids[i].getBoundingClientRect().top }
  }
  const slide = (e: PointerEvent) => {
    const p = pick(e.clientY)
    if (!p || p.i === last.current) return
    last.current = p.i
    setActive(p)
    jump(p.i)
  }
  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (e.pointerType === 'mouse') return   // mouse: plain clicks
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    last.current = -1
    slide(e)
  }
  const end = () => { last.current = -1; setActive(null) }

  const label = (l: string) => l === '中' ? t('music.jump_zh') : l === '日' ? t('music.jump_ja') : l === '#' ? t('music.jump_other') : t('music.jump_to', { l })
  return (
    <>
      <nav
        ref={nav} className="mu-scrub" aria-label={t('music.jump')} data-scrubber=""
        onPointerDown={onPointerDown} onPointerMove={e => { if (active || last.current >= 0) slide(e) }} onPointerUp={end} onPointerCancel={end}
      >
        {BUCKETS.map((b, i) => (
          <button
            key={b.label} type="button" data-bucket={b.label} aria-label={label(b.label)}
            className={[b.secs.some(s => present.has(s)) && 'has', active?.i === i && 'on'].filter(Boolean).join(' ') || undefined}
            lang={b.label === '中' ? 'zh' : b.label === '日' ? 'ja' : undefined}
            onClick={() => jump(i)}
          >
            {b.label}
          </button>
        ))}
      </nav>
      {active && <div className="mu-scrub-bubble" style={{ top: active.top - 16 }} aria-hidden="true">{BUCKETS[active.i].label}</div>}
    </>
  )
}
