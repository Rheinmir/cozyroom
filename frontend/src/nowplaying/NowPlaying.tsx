import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { usePlayer, type RepeatMode, type ShuffleMode } from '../PlayerContext'
import { trackArt } from '../api'
import type { Track } from '../types'
import FavoritePill from '../components/FavoritePill'
import { pickLine } from '../components/lyricLine'
import { Cover, IconButton, Segmented, coverToneStyle, coverWidth, useCoverTone, type CoverTone } from '../ui'
import { scriptOf } from '../ui/coverColor'
import { fmtTime } from '../shell/format'
import { useDesktop } from '../shell/useDesktop'
import { NpLyrics } from './NpLyrics'
import { NpQueue } from './NpQueue'
import { NpMenu } from './NpMenu'
import { useNpLyrics, type NpLyrics as Lyr } from './useNpLyrics'
import { findOpener, takeOpener, type Opener } from './opener'
import './NowPlaying.css'

// Now Playing (A1 "Bìa"). Open/close = usePlayer().setNpoOpen (URL ?np=1|lyrics|queue, so Back closes it).
// Phone: a full-screen sheet that grows out of the mini player (FLIP of the cover, reversed on close), drag
// handle + swipe down to close, Bìa · Lời · Hàng chờ at the bottom, transport in the lower half (thumb).
// Desktop: cover + transport left, lyrics centre, queue right.
// Closed = UNMOUNTED (FE-S01/S02); while the close animation runs the sheet is inert + pointer-events:none.
// Esc closes and focus goes back to the control that opened it (FE-S03).

type Tab = 'player' | 'lyrics' | 'queue'
const NEXT_SHUFFLE: Record<ShuffleMode, ShuffleMode> = { off: 'smart', smart: 'shuffle', shuffle: 'off' }
const NEXT_REPEAT: Record<RepeatMode, RepeatMode> = { off: 'all', all: 'one', one: 'off' }
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const EASE = 'cubic-bezier(.16,1,.3,1)'
const langOf = (s?: string) => { const k = scriptOf(s ?? ''); return k === 'other' ? undefined : k }

export default function NowPlaying() {
  const { track, npoOpen } = usePlayer()
  const [phase, setPhase] = useState<'closed' | 'open' | 'closing'>(() => (npoOpen ? 'open' : 'closed'))
  const opener = useRef<Opener | null>(null)
  const swiped = useRef(false)

  useLayoutEffect(() => {
    if (npoOpen && phase !== 'open') { if (phase === 'closed') { opener.current = takeOpener(); swiped.current = false } setPhase('open') }
    else if (!npoOpen && phase === 'open') setPhase(swiped.current || reduced() ? 'closed' : 'closing')
  }, [npoOpen]) // eslint-disable-line react-hooks/exhaustive-deps

  // closed: give focus back to the opener (or its re-mounted twin: the mini player is re-created on close)
  const wasShown = useRef(phase !== 'closed')
  useEffect(() => {
    if (phase !== 'closed') { wasShown.current = true; return }
    if (!wasShown.current) return
    wasShown.current = false
    const el = findOpener(opener.current) ?? document.querySelector<HTMLElement>('.mini-open, .pbar-open')
    el?.focus({ preventScroll: true })
  }, [phase])

  if (!track || phase === 'closed') return null
  return (
    <NpSheet
      track={track} closing={phase === 'closing'} opener={opener.current}
      onClosed={() => setPhase(p => (p === 'closing' ? 'closed' : p))}
      onSwiped={() => { swiped.current = true }}
    />
  )
}

/** The cover with its record: the disc slides out and turns only while the music plays (FE-P10). */
function Sleeve({ track, size, fluid, playing }: { track: Track; size: number; fluid?: boolean; playing: boolean }) {
  return (
    <div className={'np-sleeve' + (playing ? ' is-playing' : '') + (fluid ? ' np-sleeve--fluid' : '')} style={fluid ? undefined : { width: size, height: size }}>
      <span className="np-vinyl" aria-hidden="true" />
      <Cover src={trackArt(track, coverWidth(size))} seed={track.album_id || track.id} label={track.title} size={size} fluid={fluid} eager depth className="np-cv" />
    </div>
  )
}

function Controls() {
  const { t } = useTranslation()
  const { isPlaying, progress, duration, repeat, shuffleMode, toggle, seek, prev, next, setRepeat, setShuffleMode } = usePlayer()
  const pct = duration > 0 ? Math.min(100, (progress / duration) * 100) : 0
  const shuffleLabel = shuffleMode === 'off' ? t('player.smart_radio_hint') : shuffleMode === 'smart' ? t('player.smart_radio_active') : t('player.shuffle_active')
  const repeatLabel = `${t('player.repeat')}: ${t(`player.repeat_${repeat}`)}`
  return (
    <>
      <div className="npo-seek">
        <input
          type="range" className="npo-range" min={0} max={duration || 1} step={0.5} value={Math.min(progress, duration || 1)}
          aria-label={t('np.position')} aria-valuetext={t('shell.progress', { pos: fmtTime(progress), dur: fmtTime(duration) })}
          style={{ '--p': `${pct}%` } as CSSProperties} onChange={e => seek(Number(e.target.value))}
        />
        <div className="npo-times u-num"><span>{fmtTime(progress)}</span><span>-{fmtTime(Math.max(0, duration - progress))}</span></div>
      </div>
      <div className="npo-ctrls">
        <IconButton icon={shuffleMode === 'smart' ? 'sparkle' : 'shuffle'} label={shuffleLabel} pressed={shuffleMode !== 'off'} onClick={() => setShuffleMode(NEXT_SHUFFLE[shuffleMode])} />
        <IconButton icon="prev" label={t('player.previous')} size="lg" onClick={prev} />
        <IconButton icon={isPlaying ? 'pause' : 'play'} label={isPlaying ? t('player.pause') : t('player.play')} size="xl" variant="solid" className="npo-pp" onClick={toggle} />
        <IconButton icon="next" label={t('player.next')} size="lg" onClick={next} />
        <IconButton icon={repeat === 'one' ? 'repeat-one' : 'repeat'} label={repeatLabel} pressed={repeat !== 'off'} onClick={() => setRepeat(NEXT_REPEAT[repeat])} />
      </div>
    </>
  )
}

/** Bìa: the big cover, and the line being sung under it (tap = Lời). */
function CoverPanel({ track, lyr, onLyrics }: { track: Track; lyr: Lyr; onLyrics: () => void }) {
  const { t } = useTranslation()
  const { progress, isPlaying } = usePlayer()
  const line = lyr.synced.length ? pickLine(lyr.synced, progress) : null
  return (
    <div className="npo-big np-grab">
      <Sleeve track={track} size={320} fluid playing={isPlaying} />
      {line ? (
        <button type="button" className="npo-line" onClick={onLyrics} aria-label={t('np.open_lyrics')}>
          <span className="npo-line-cur" lang={langOf(line.cur)}>{line.cur}</span>
          {line.next && <span className="npo-line-next" lang={langOf(line.next)}>{line.next}</span>}
        </button>
      ) : lyr.status !== 'loading' && (
        <p className="npo-line-none">{lyr.status === 'ready' ? t('np.lyrics_unsynced') : t('np.no_synced')}</p>
      )}
    </div>
  )
}

/** Title, artist, favourite (+ the small sleeve on Lời / Hàng chờ). Memoised: not re-rendered by progress ticks. */
const Hero = memo(function Hero({ track, sleeve, playing }: { track: Track; sleeve: boolean; playing: boolean }) {
  const { t } = useTranslation()
  return (
    <div className="npo-hero np-grab">
      {sleeve && <Sleeve track={track} size={92} playing={playing} />}
      <div className="npo-ttl">
        <h2 className="npo-t" lang={langOf(track.title)}>{track.title}</h2>
        <p className="npo-a" lang={langOf(track.artist_name)}>{track.artist_name || t('np.unknown_artist')}</p>
      </div>
      <FavoritePill key={track.id} trackId={track.id} variant="heart" className="npo-fav" />
    </div>
  )
})

/** Paint the governed 6×6 cover grid; CSS blurs and scales it into the ambient light. */
function Ambient({ tone }: { tone: CoverTone }) {
  const cv = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const g = cv.current?.getContext('2d')
    if (!g) return
    const img = g.createImageData(6, 6)
    tone.npo.forEach((h, i) => img.data.set([parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255], i * 4))
    g.putImageData(img, 0, 0)
  }, [tone.npo])
  return <div className="npo-bg" aria-hidden="true"><canvas ref={cv} width={6} height={6} /></div>
}

type SheetProps = { track: Track; closing: boolean; opener: Opener | null; onClosed: () => void; onSwiped: () => void }

function NpSheet({ track, closing, opener, onClosed, onSwiped }: SheetProps) {
  const { t } = useTranslation()
  const { isPlaying, npoTab, npoQueue, setNpoOpen, setNpoTab, setNpoQueue } = usePlayer()
  const desktop = useDesktop()
  const tab: Tab = npoQueue ? 'queue' : npoTab
  const tone = useCoverTone(track.album_id || null, track.album_id || track.id)
  const lyr = useNpLyrics(track)
  const root = useRef<HTMLDivElement>(null)
  const closeBtn = useRef<HTMLButtonElement>(null)
  const moreBtn = useRef<HTMLButtonElement>(null)
  const [menu, setMenu] = useState(false)
  const close = useCallback(() => setNpoOpen(false), [setNpoOpen])
  const setTab = (v: Tab) => (v === 'queue' ? setNpoQueue(true) : setNpoTab(v))

  // ── the app behind is inert while the sheet is up (no Tab, no clicks, no screen reader) ──
  useEffect(() => {
    if (closing) return
    const kids = [...(root.current?.parentElement?.children ?? [])].filter(k => k !== root.current && !k.classList.contains('app-toast')) as HTMLElement[]
    const set = kids.filter(k => !k.hasAttribute('inert'))
    set.forEach(k => k.setAttribute('inert', ''))
    return () => set.forEach(k => k.removeAttribute('inert'))
  }, [closing])

  // closing: inert at once (no focus, no clicks) while the exit animation plays; CSS adds pointer-events:none
  useLayoutEffect(() => { if (closing) root.current?.setAttribute('inert', ''); else root.current?.removeAttribute('inert') }, [closing])

  // ── Esc closes (a sheet opened from ⋯ catches its own Esc first, in the capture phase) ──
  useEffect(() => {
    if (closing) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); close() } }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [closing, close])

  // ── open: the opener's small cover grows into the big one (FLIP), the rest rises in ──
  const target = () => [...(root.current?.querySelectorAll<HTMLElement>('.np-sleeve .ui-cover') ?? [])].find(e => e.getBoundingClientRect().width > 0) ?? null
  useLayoutEffect(() => {
    const r = root.current
    if (!r) return
    // focus moves into the dialog: the close button when a control opened it, the sheet itself on a deep link
    ;(opener ? closeBtn.current : r)?.focus({ preventScroll: true })
    if (!opener || reduced()) return              // deep link / Back / PWA restore: no entrance
    const cv = target()
    const anims = rise(r, cv, 'in')
    if (cv && opener.rect && opener.rect.width > 0) {
      const to = cv.getBoundingClientRect(), from = opener.rect
      cv.style.transformOrigin = '0 0'
      anims.push(cv.animate([
        { transform: `translate(${from.left - to.left}px,${from.top - to.top}px) scale(${from.width / to.width},${from.height / to.height})`, borderRadius: `${11 * to.width / from.width}px` },
        { transform: 'none' },
      ], { duration: 560, easing: EASE }))
    }
    return () => anims.forEach(a => a.cancel())
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // ── close: reverse — the big cover shrinks back into the mini player / player bar, the rest sinks ──
  useLayoutEffect(() => {
    const r = root.current
    if (!r || !closing) return
    const cv = target()
    const dest = (findOpener(opener) ?? document.querySelector<HTMLElement>('.mini-open, .pbar-open'))?.querySelector('.ui-cover')?.getBoundingClientRect()
    const anims = rise(r, cv, 'out')
    if (cv && dest && dest.width > 0) {
      const from = cv.getBoundingClientRect()
      cv.style.transformOrigin = '0 0'
      anims.push(cv.animate([
        { transform: 'none' },
        { transform: `translate(${dest.left - from.left}px,${dest.top - from.top}px) scale(${dest.width / from.width},${dest.height / from.height})`, borderRadius: `${11 * from.width / dest.width}px` },
      ], { duration: 340, easing: 'cubic-bezier(.3,0,.2,1)', fill: 'forwards' }))
    } else if (cv) anims.push(cv.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(40px)' }], { duration: 260, easing: 'ease-in', fill: 'forwards' }))
    let done = false
    const finish = () => { if (!done) { done = true; onClosed() } }
    Promise.all(anims.map(a => a.finished)).then(finish, () => {})
    const safety = setTimeout(finish, 600)   // a cancelled / never-started animation must not leave the sheet up
    return () => { clearTimeout(safety); anims.forEach(a => a.cancel()) }
  }, [closing]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── swipe down to close (phone): from the handle bar, the title or the big cover ──
  const drag = useRef<{ id: number; x0: number; y0: number; dy: number; t: number; v: number; on: boolean } | null>(null)
  const onDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (desktop || closing || e.button > 0 || menu) return
    const el = e.target as Element
    if (!el.closest('.np-grab') || el.closest('input, textarea, select')) return
    drag.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dy: 0, t: e.timeStamp, v: 0, on: false }
  }
  const onMove = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current, r = root.current
    if (!d || !r || e.pointerId !== d.id) return
    const dy = e.clientY - d.y0, dx = e.clientX - d.x0
    if (!d.on) {
      if (Math.abs(dy) < 8 || Math.abs(dy) < Math.abs(dx)) return
      if (dy < 0) { drag.current = null; return }   // an upward start is not a close gesture
      d.on = true
      r.setPointerCapture(e.pointerId)
      r.classList.add('is-dragging')
    }
    const dt = e.timeStamp - d.t
    if (dt > 0) d.v = 0.7 * ((dy - d.dy) / dt) + 0.3 * d.v
    d.dy = dy; d.t = e.timeStamp
    // follows the finger downwards; upwards past the start it resists (rubber band)
    const y = dy >= 0 ? dy : -28 * (1 - Math.exp(dy / 90))
    r.style.transform = `translate3d(0,${y}px,0)`
  }
  const onUp = (e: RPointerEvent<HTMLDivElement>) => {
    const d = drag.current, r = root.current
    if (!d || e.pointerId !== d.id) return
    drag.current = null
    if (!d.on || !r) return
    r.classList.remove('is-dragging')
    // the release must not also "click" the control the drag started on (only the click that follows at once)
    const swallow = (ev: Event) => { ev.stopPropagation(); ev.preventDefault() }
    r.addEventListener('click', swallow, { capture: true, once: true })
    setTimeout(() => r.removeEventListener('click', swallow, { capture: true }), 350)
    const cur = r.style.transform
    const away = e.type === 'pointerup' && (d.dy > Math.min(150, innerHeight * 0.2) || (d.v > 0.5 && d.dy > 24))
    if (away) {
      const a = r.animate([{ transform: cur }, { transform: 'translate3d(0,100%,0)' }], { duration: reduced() ? 1 : 220, easing: 'cubic-bezier(.3,0,.8,.6)', fill: 'forwards' })
      a.finished.then(() => { onSwiped(); close() }, () => {})
    } else {
      r.style.transform = ''
      if (!reduced()) r.animate([{ transform: cur }, { transform: 'none' }], { duration: 420, easing: EASE })
    }
  }

  const albumTitle = track.album_title || t('np.unknown_album')
  const hero = <Hero track={track} sleeve={!desktop && tab !== 'player'} playing={isPlaying} />
  const lyricsPanel = <NpLyrics lyr={lyr} onQueue={desktop ? undefined : () => setTab('queue')} />

  return (
    <div
      ref={root} className={'npo ui-tone' + (closing ? ' is-closing' : '')} data-panel={desktop ? 'desktop' : tab}
      data-tone={tone.fromCover ? 'cover' : 'fallback'} tabIndex={-1} role="dialog" aria-modal="true" aria-label={t('player.now_playing')}
      style={coverToneStyle(tone) as CSSProperties}
      onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
    >
      <Ambient tone={tone} />
      <div className="npo-top np-grab">
        <IconButton ref={closeBtn} icon="chevron-down" label={t('np.close')} variant="soft" className="npo-close" onClick={close} />
        <div className="npo-src">
          <span className="npo-handle" aria-hidden="true" />
          <small>{t('np.from_album')}</small>
          <span lang={langOf(albumTitle)}>{albumTitle}</span>
        </div>
        <IconButton ref={moreBtn} icon="more" label={t('ui.more_options')} variant="soft" className="npo-more" aria-haspopup="menu" aria-expanded={menu} onClick={() => setMenu(true)} />
      </div>

      {desktop ? (
        <>
          <div className="npo-left">
            <Sleeve track={track} size={340} fluid playing={isPlaying} />
            {hero}
            <Controls />
          </div>
          <div className="npo-panel">{lyricsPanel}</div>
          <aside className="npo-side" aria-label={t('shell.queue')}><NpQueue /></aside>
        </>
      ) : (
        <>
          {hero}
          <div className="npo-panel">
            {tab === 'player' ? <CoverPanel track={track} lyr={lyr} onLyrics={() => setTab('lyrics')} />
              : tab === 'queue' ? <div className="npo-q"><NpQueue showCurrent={false} /></div>
              : lyricsPanel}
          </div>
          <Controls />
          <Segmented<Tab>
            label={t('np.panels')} value={tab} onChange={setTab} className="npo-seg"
            options={[
              { value: 'player', label: t('np.tab_cover'), icon: 'disc' },
              { value: 'lyrics', label: t('np.tab_lyrics'), icon: 'lyrics' },
              { value: 'queue', label: t('np.tab_queue'), icon: 'queue' },
            ]}
          />
        </>
      )}
      <NpMenu open={menu} onClose={() => setMenu(false)} anchor={desktop ? moreBtn.current : null} lyr={lyr} />
    </div>
  )
}

/** Entrance / exit of everything except the flying cover: rise in (or sink out) + fade, the ambient fades. */
function rise(r: HTMLElement, keep: HTMLElement | null, dir: 'in' | 'out'): Animation[] {
  const out: Animation[] = []
  const from = { opacity: 0, transform: dir === 'in' ? 'translateY(18px)' : 'translateY(28px)' }, to = { opacity: 1, transform: 'none' }
  const frames = dir === 'in' ? [from, to] : [to, from]
  const opts = (k: number): KeyframeAnimationOptions => dir === 'in'
    ? { duration: 340, delay: Math.min(k, 3) * 35, easing: EASE, fill: 'backwards' }
    : { duration: 240, easing: 'cubic-bezier(.3,0,.8,.6)', fill: 'forwards' }
  let k = 0
  const walk = (node: Element) => {
    for (const c of node.children) {
      if (!(c instanceof HTMLElement)) continue
      if (c.classList.contains('npo-bg')) { out.push(c.animate(dir === 'in' ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0 }], { duration: dir === 'in' ? 380 : 300, easing: 'ease', fill: dir === 'in' ? 'backwards' : 'forwards' })); continue }
      if (keep && c === keep) continue
      if (keep && c.contains(keep)) { walk(c); continue }
      // the record behind a flying cover appears once the cover has nearly landed (and goes first on close)
      if (keep && c.classList.contains('np-vinyl')) {
        out.push(c.animate(dir === 'in' ? [{ opacity: 0 }, { opacity: 0, offset: .55 }, { opacity: 1 }] : [{ opacity: 1 }, { opacity: 0, offset: .3 }, { opacity: 0 }], { duration: dir === 'in' ? 640 : 340, easing: 'ease-out', fill: dir === 'in' ? 'backwards' : 'forwards' }))
        continue
      }
      out.push(c.animate(frames, opts(k++)))
    }
  }
  walk(r)
  return out
}
