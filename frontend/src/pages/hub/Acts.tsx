import type { CSSProperties, ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { LIBRARY_STALE_TIME, fetchVideos } from '../../api'
import { MEDIA } from '../../endpoints'
import { usePlayer } from '../../PlayerContext'
import type { DoorKey } from '../../shell/rooms'
import './Acts.css'

/* What each thing of the room does when it is used (FE-A36), drawn over the picture in its thousandths: the rooms of all looks share one layout.
 * It happens once and is over, except for what goes on by itself: the gramophone while a song plays. */
type Way = { x: number; y: number; dx?: number; dy?: number; i?: number; s?: number }
const css = (o: Record<string, string | number>) => o as CSSProperties
/** Comes up at a point, goes its way, is gone. */
const Rise = ({ x, y, dx = 0, dy = -50, i = 0, s = 1, children }: Way & { children: ReactNode }) =>
  <g transform={`translate(${x} ${y}) scale(${s})`}><g className="act-rise" style={css({ '--dx': `${dx}px`, '--dy': `${dy}px`, '--i': i })}>{children}</g></g>
/** Pops up where it is. */
const Pop = ({ x, y, i = 0, s = 1, children }: Way & { children: ReactNode }) =>
  <g transform={`translate(${x} ${y}) scale(${s})`}><g className="act-pop" style={css({ '--i': i })}>{children}</g></g>

const NOTE = 'M9 -3V-38C12 -29 24 -28 23 -14C19 -21 13 -22 13 -22V1C13 8 5 12 -2 11C-9 10 -11 3 -6 -1C-2 -5 4 -6 9 -3Z'
const NOTES = 'M9 -3V-36L36 -42V-7C36 0 28 4 21 3C14 2 13 -5 18 -8C22 -11 27 -12 32 -10V-30L13 -26V1C13 8 5 12 -2 11C-9 10 -11 3 -6 -1C-2 -5 4 -6 9 -3Z'
const STAR = 'M0 -17L5 -5.5L17 -5L7.5 3L11 15L0 8L-11 15L-7.5 3L-17 -5L-5 -5.5Z'
const SPARK = 'M0 -22C2 -6 6 -2 22 0C6 2 2 6 0 22C-2 6 -6 2 -22 0C-6 -2 -2 -6 0 -22Z'
const BURST = 'M0 -34L9 -18L26 -27L22 -9L40 -3L24 8L31 25L12 19L4 36L-6 20L-24 28L-20 10L-38 4L-22 -7L-29 -24L-11 -17Z'
const TICK = 'M-11 0L-3 9L13 -12'

const ACTS: Record<DoorKey, (still?: string) => ReactNode> = {
  music: () => <>
    {[0, 1].map(i => <ellipse key={i} className="act-ring" cx="284" cy="486" rx="52" ry="54" style={css({ '--i': i })} />)}
    <Rise x={250} y={446} dx={-38} dy={-62} s={1.35}><path d={NOTE} /></Rise>
    <Rise x={306} y={440} dx={26} dy={-46} i={1} s={1.35}><path d={NOTES} /></Rise>
    <Rise x={232} y={486} dx={-56} dy={-26} i={2} s={1.2}><path d={NOTE} /></Rise>
  </>,
  films: still => <>
    <path className="act-beam" d="M384 528L316 276L197 345V442Z" />
    <g className="act-screen" transform="matrix(1 -.58 0 1 197 345)"><rect width="119" height="100" />{still && <image href={still} width="119" height="100" preserveAspectRatio="xMidYMid slice" />}</g>
    {[[391, 509], [416, 523]].map(([x, y]) => <g key={x} transform={`translate(${x} ${y})`}><path className="act-reel" d="M0 -12V12M-10.4 -6L10.4 6M-10.4 6L10.4 -6" /></g>)}
  </>,
  books: () => <>
    <Rise x={394} y={250} dy={-44} s={1.15}><path d="M0 0C-8 -8 -22 -9 -32 -4V19C-22 14 -8 15 0 22C8 15 22 14 32 19V-4C22 -9 8 -8 0 0Z" /><path className="act-line" d="M0 1V21M-24 3C-18 1 -12 2 -7 5M24 3C18 1 12 2 7 5" /></Rise>
    <Pop x={352} y={222} i={1} s={.6}><path d={SPARK} /></Pop><Pop x={440} y={196} i={2} s={.7}><path d={SPARK} /></Pop>
  </>,
  comics: () => <>
    <Pop x={536} y={440}><path d={BURST} /><path className="act-line" d="M0 -14V5M0 13V14" /></Pop>
    <Pop x={478} y={520} i={1} s={.7}><path d={BURST} /></Pop>
  </>,
  github: () => <>
    <Rise x={640} y={232} dx={76} dy={64} s={1.4}><path d={STAR} /><path className="act-tail" d="M-20 -17L-52 -44M-10 -24L-32 -43" /></Rise>
    <Rise x={672} y={226} dx={66} dy={54} i={2} s={1.05}><path d={STAR} /><path className="act-tail" d="M-20 -17L-52 -44" /></Rise>
  </>,
  arxiv: () => <>
    <Pop x={655} y={332}><path d={SPARK} /></Pop><Pop x={694} y={300} i={1} s={.6}><path d={SPARK} /></Pop><Pop x={628} y={290} i={2} s={.75}><path d={SPARK} /></Pop>
  </>,
  news: () => [0, 1].map(i => <Rise key={i} x={634} y={578} dx={i ? 34 : -32} dy={-46 - i * 14} i={i} s={1.3}><path d="M-24 -4L10 -20L28 -2L-6 15Z" /><path className="act-line" d="M-13 -2L9 -12M-7 4L15 -6" /></Rise>),
  top: () => [2, 1, 3].map((n, i) => <Pop key={n} x={696 + i * 42} y={n === 1 ? 470 : 492} i={3 - n}><circle r="19" /><text className="act-n" y="8">{n}</text></Pop>),
  notes: () => <>
    <path className="act-write" d="M176 588Q183 580 189 588T202 591T215 594M184 601Q190 594 196 601T209 604" pathLength={1} />
    <g className="act-pen"><path d="M176 586L170 560L182 552L190 578Z" /></g>
  </>,
  forms: () => [[78, 443], [116, 412], [146, 398]].map(([x, y], i) => <Pop key={x} x={x} y={y} i={i}><circle r="17" /><path className="act-line" d={TICK} transform="scale(.8) translate(-1 1)" /></Pop>),
  ai: () => <>
    {[0, 1].map(i => <circle key={i} className="act-ring" cx="361" cy="604" r="20" style={css({ '--i': i })} />)}
    <Pop x={424} y={600}><path d="M-36 -21Q-36 -27 -30 -27H30Q36 -27 36 -21V9Q36 15 30 15H-14L-34 29L-29 15H-30Q-36 15 -36 9Z" />{[-16, 0, 16].map((x, i) => <circle key={x} className="act-dot" cx={x} cy="-6" r="5" style={css({ '--i': i })} />)}</Pop>
  </>,
  system: () => <>
    {[[847, 556], [857, 560], [867, 564], [877, 568]].map(([x, y], i) => <circle key={x} className="act-led" cx={x} cy={y} r="6" style={css({ '--i': i })} />)}
    {[0, 1, 2].map(i => <Rise key={i} x={900 + i * 7} y={392} dx={14} dy={-40} i={i} s={1.1 + i * .25}><path d="M-9 -10H9L-3 6H10V12H-11L2 -4H-9Z" /></Rise>)}
  </>,
}

/** lit: the thing whose card is pointed at. just: the one that was pressed, or whose room one has come back from. */
export function Acts({ lit, just }: { lit: string | null; just: string | null }) {
  const { isPlaying } = usePlayer(), { data: videos } = useQuery({ queryKey: ['videos'], queryFn: fetchVideos, staleTime: LIBRARY_STALE_TIME })
  const film = videos?.[0], now = new Set([lit, just, isPlaying ? 'music' : null])
  return (
    <svg className="acts" viewBox="0 0 1000 1000" aria-hidden="true">
      {(Object.keys(ACTS) as DoorKey[]).filter(k => now.has(k)).map(k => (
        <g key={k} data-act={k} data-goes-on={(k === 'music' && isPlaying) || undefined}>{ACTS[k](film && (film.poster_url || `${MEDIA}/video-posters/${film.id}`))}</g>
      ))}
    </svg>
  )
}
