import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { usePlayer } from '../../PlayerContext'
import type { DoorKey } from '../../shell/rooms'
import { trackArt } from '../../api'
import { roomActs, roomFace, type Theme } from '../../theme'
import { useThemeName } from '../../ui'
import { DISC, LIGHT, SEEN } from './disc.gen'
import { BOOK, FRAMES, GAP, TUNE } from './frames.gen'
import { useWeather } from './Moods'
import './Acts.css'

/* What each thing of the room does when it is used (FE-A36): the thing itself moves. Nothing is drawn here. Every picture comes from
 * the room's own renderer, which has moved the thing and drawn that piece of the room anew, frame by frame, in the look that is worn
 * (scripts/room-art/acts.sh). A new thing learns its movement there. Laid out in thousandths of the picture. */
type Name = keyof typeof FRAMES
const FILMS: Record<DoorKey, readonly Name[]> = {
  music: ['music'], films: ['films'], books: ['books'], comics: ['comics'], github: ['github', 'github2'], arxiv: ['arxiv'],
  news: ['news'], top: ['top'], notes: ['notes'], forms: ['forms'], ai: ['ai'], system: ['system', 'cat'], diagrams: ['diagrams'], colors: ['colors'],
}
const HOLD = 900   // ms its last pose is kept when it is not pointed at
const K = 1.28   // a room is 1280 points wide, 1000 here
const place = (name: Name, theme: Theme) => { const [, x, y, w, h] = FRAMES[name], at = name === 'books' ? BOOK[theme] : [x, y]; return at && { x: at[0] / K, y: at[1] / K, width: w / K, height: h / K, viewBox: `0 0 ${w} ${h}` } }

/** Plays to its last frame while it is on, and back from wherever it is when it is not. The frame is a whole number: half of one and half of the next can never be seen. Frame 0 is the picture itself. */
const Film = ({ name, theme, on, onEnd }: { name: Name; theme: Theme; on: boolean; onEnd: (name: Name, on: boolean) => void }) => {
  const [many, , , w, , ms] = FRAMES[name], src = roomActs(theme, name), [ready, setReady] = useState(false), film = useRef<SVGImageElement>(null), at = useRef(0)
  useEffect(() => { let here = true; const i = new Image(); i.src = src; i.decode().then(() => { if (here) setReady(true) }, () => { if (here) onEnd(name, true) }); return () => { here = false } }, [src, name, onEnd])
  useEffect(() => {
    const to = on ? many : 0, show = () => { film.current?.setAttribute('x', String((1 - at.current) * (w + GAP))); film.current?.setAttribute('data-at', String(at.current)) }
    if (at.current === to) { if (!on) onEnd(name, on); return }
    if (!ready) return
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { at.current = to; show(); onEnd(name, on); return }
    const t = setInterval(() => { at.current += on ? 1 : -1; show(); if (at.current === to) { clearInterval(t); onEnd(name, on) } }, on ? ms : ms / 2)
    return () => clearInterval(t)
  }, [on, ready, name, many, w, ms, onEnd])
  const box = place(name, theme)
  return box ? <svg {...box}><image ref={film} data-film={name} href={src} x={w + GAP} /></svg> : null
}
const Thing = ({ k, theme, on, onEnd }: { k: DoorKey; theme: Theme; on: boolean; onEnd: (k: DoorKey, on: boolean) => void }) => {
  const done = useRef({ was: true, names: new Set<Name>() })
  const end = useCallback((name: Name, was: boolean) => { const d = done.current; if (d.was !== was) { d.was = was; d.names.clear() } d.names.add(name); if (d.names.size === FILMS[k].length) onEnd(k, was) }, [k, onEnd])
  return <g data-act={k}>{FILMS[k].map(n => <Film key={theme + n} name={n} theme={theme} on={on} onEnd={end} />)}</g>
}

/** The label of the record: the cover of the song lies on it and turns. The light of the room stays where it is, worked out by the renderer for this very spot (scripts/room-art/disc.sh): first what it does to a colour, then what lies over it. Without a cover the room itself is on it. */
const Disc = ({ theme, turns }: { theme: Theme; turns: boolean }) => {
  const { track } = usePlayer(), art = track ? trackArt(track, 200) : '', [lost, setLost] = useState(''), [x, y, w, h, gap] = LIGHT
  if (!track) return null
  const light = (at: number, kind: string) => <svg className={kind} x={x / K} y={y / K} width={w / K} height={h / K} viewBox={`${at} 0 ${w} ${h}`}><image href={roomActs(theme, 'disc')} /></svg>
  return (
    <g data-disc={turns ? 'on' : 'off'} className="act-label" clipPath="url(#label)">
      <clipPath id="label"><path d={SEEN} /></clipPath>
      <g transform={DISC}><image className="act-turn" href={art && lost !== art ? art : roomFace(theme)} x={-1} y={-1} width={2} height={2} preserveAspectRatio="xMidYMid slice" onError={() => setLost(art)} /></g>
      {light(0, 'act-light')}{light(w + gap, 'act-haze')}
    </g>
  )
}

/** As long as a song plays: the horn breathes, and notes of the same metal drift out of it. */
const Gramophone = ({ theme }: { theme: Theme }) => {
  const [many, , , w] = FRAMES.music
  return (
    <g data-act="music">
      <svg {...place('music', theme)}><image className="act-horn" data-film="music" href={roomActs(theme, 'music')} style={{ '--to': `${(1 - many) * (w + GAP)}px` } as CSSProperties} /></svg>
      <g transform="translate(288 474) rotate(-31)">{[0, 1, 0].map((n, i) => { const [x, nw, nh] = TUNE[n], s = [.8, .72, .62][i] / K
        return <g key={i} className="act-drift" style={{ '--i': i } as CSSProperties}><g transform={`rotate(31) scale(${s})`}><svg x={-nw / 2} y={-nh / 2} width={nw} height={nh} viewBox={`${x} 0 ${nw} ${nh}`}><image href={roomActs(theme, 'tune')} /></svg></g></g> })}</g>
    </g>
  )
}

/** lit: the thing whose card is pointed at. just: the one that was pressed, or whose room one has come back from. near: those of the corner under the mouse, fetched ahead. children: the lines around the things; the frames are part of the picture and lie under them. */
export function Acts({ lit, just, near, children }: { lit: string | null; just: string | null; near: readonly string[]; children: ReactNode }) {
  const { isPlaying } = usePlayer(), theme = useThemeName(), [spent, setSpent] = useState<string | null>(null), [up, setUp] = useState<DoorKey[]>([])
  const weather = useWeather(), now = (Object.keys(FILMS) as DoorKey[]).filter(k => (k === lit || k === just && k !== spent) && !(weather && k === 'arxiv')), more = now.filter(k => !up.includes(k))
  if (more.length) setUp([...up, ...more])
  if (spent && spent !== just) setSpent(null)
  const ahead = near.join()
  useEffect(() => { for (const k of ahead.split(',')) for (const n of FILMS[k as DoorKey] ?? []) new Image().src = roomActs(theme, n) }, [ahead, theme])
  const wait = useRef(0), end = useCallback((k: DoorKey, on: boolean) => { if (on) wait.current = window.setTimeout(() => setSpent(k), HOLD); else setUp(l => l.filter(x => x !== k)) }, [])
  useEffect(() => () => clearTimeout(wait.current), [])
  return <><svg className="acts" viewBox="0 0 1000 1000" aria-hidden="true">
    <Disc theme={theme} turns={isPlaying || now.includes('music')} />
    {isPlaying && <Gramophone theme={theme} />}
    {up.map(k => k === 'music' && isPlaying ? null : <Thing key={k} k={k} theme={theme} on={now.includes(k)} onEnd={end} />)}
  </svg>{children}</>
}
