import { useEffect, useId, useState, type CSSProperties, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { LIBRARY_STALE_TIME, fetchVideos } from '../../api'
import { MEDIA } from '../../endpoints'
import { usePlayer } from '../../PlayerContext'
import type { DoorKey } from '../../shell/rooms'
import { roomPic } from '../../theme'
import { useThemeName } from '../../ui'
import { SHELF } from './shelf.gen'
import { GLASS, THINGS } from './things.gen'
import './Acts.css'

/* What each thing of the room does when it is used (FE-A36): the thing itself moves. A book leans out of the shelf, the comic
 * on the stool opens, the cat breathes. Where it can, the part that moves is cut out of the picture that is worn, so it fits every look.
 * Drawn in thousandths of the picture. It happens once and is over, except for the gramophone while a song plays. */
type Kit = { pic: string; id: string; theme: string; still?: string }
const css = (o: Record<string, string | number>) => o as CSSProperties
/** A piece of the picture that is worn, cut out along `d`, to be moved by the class around it. */
const Piece = ({ d, name, pic, id }: { d: string; name: string } & Pick<Kit, 'pic' | 'id'>) =>
  <><clipPath id={`${id}${name}`}><path d={d} /></clipPath><g clipPath={`url(#${id}${name})`}><image href={pic} width="1000" height="1000" /></g></>

const HORN = 'M291 430Q302 431 308 440Q321 444 325 455Q327 466 330 476Q334 487 329 498Q322 508 320 518Q314 528 302 530Q295 542 285 544Q275 542 267 537Q254 538 250 529Q247 519 242 511Q234 503 237 493Q240 484 238 474Q240 462 249 456Q256 447 259 438Q267 431 278 434Q285 431 291 430Z'
const CAT = 'M862 385Q880 385 893 393Q906 404 907 420Q907 436 899 442Q889 447 880 440L872 434Q862 434 853 430Q849 438 839 435Q826 424 821 411Q824 397 838 391Q850 386 862 385Z'
const NOTE = 'M9 -3V-38C12 -29 24 -28 23 -14C19 -21 13 -22 13 -22V1C13 8 5 12 -2 11C-9 10 -11 3 -6 -1C-2 -5 4 -6 9 -3Z'
const NOTES = 'M9 -3V-36L36 -42V-7C36 0 28 4 21 3C14 2 13 -5 18 -8C22 -11 27 -12 32 -10V-30L13 -26V1C13 8 5 12 -2 11C-9 10 -11 3 -6 -1C-2 -5 4 -6 9 -3Z'
const STAR = 'M0 -17L5 -5.5L17 -5L7.5 3L11 15L0 8L-11 15L-7.5 3L-17 -5L-5 -5.5Z'
const SPARK = 'M0 -22C2 -6 6 -2 22 0C6 2 2 6 0 22C-2 6 -6 2 -22 0C-6 -2 -2 -6 0 -22Z'
/** A melody: a soft line that swells and falls, 480 long, so that it can flow by one of its waves. */
const TUNE = 'M-80 0' + 'q20 -17 40 0t40 0'.repeat(6)

/** A book of the shelf that is worn leans out of it, standing on the lower edge of its back. Three faces, all in its own colours: the cover (a line of its back drawn wide), the pages on top, the back itself. */
const Lean = ({ theme, ...kit }: Kit) => {
  const book = SHELF[theme]; if (!book) return null
  const [x, y, w, h] = book, at = x + w * .45
  return (
    <g className="act-book" transform={`translate(${x} ${y})`} style={css({ '--h': h })}>
      <clipPath id={`${kit.id}o`}><path d={`M0 9V${-h * 1.3}H${h}V9Z`} /></clipPath><clipPath id={`${kit.id}c`}><path d={`M0 0V${-h}H27V0Z`} /></clipPath>
      <g clipPath={`url(#${kit.id}o)`}><g className="act-side"><g clipPath={`url(#${kit.id}c)`}><image href={kit.pic} width="1000" height="1000" preserveAspectRatio="none" transform={`matrix(12 0 0 1 ${-12 * at} ${-(y - .56 * (at - x))})`} /></g><path className="act-shade" d={`M0 0V${-h}H27V0Z`} /></g></g>
      <path className="act-pages" d={`M0 0H${h * .577}V${w}H0Z`} />
      <g className="act-spine"><g transform={`translate(${-x} ${-y})`}><Piece {...kit} name="b" d={`M${x} ${y}V${y - h}l${w} ${-.56 * w}V${y - .56 * w}Z`} /></g><path className="act-edge" d={`M0 0V${-h}l${w} ${-.56 * w}V${-.56 * w}Z`} /></g>
    </g>
  )
}
/** One page of the comic: frames and a shout. `k` tells the pages apart. */
const Page = ({ k }: { k: number }) => <>
  <rect width="42" height="56" rx="1.5" className="act-paper" />
  <path className="act-ink" d={k % 2 ? 'M4 5H38V24H4ZM4 28H19V51H4ZM23 28H38V51H23Z' : 'M4 5H19V30H4ZM23 5H38V30H23ZM4 34H38V51H4Z'} />
  <path className="act-pop" d={k % 2 ? 'M21 8L24 12L30 10L27 15L31 19L24 18L21 22L18 18L11 19L15 15L12 10L18 12Z' : 'M21 36L24 40L31 38L28 43L32 47L24 46L21 50L18 46L10 47L14 43L11 38L18 40Z'} />
</>

/** What turns over the back of the comic. A leaf comes twice, for what lies on top changes as it turns: closed, the cover hides all; open, the last one turned does. */
const Leaf = ({ cls, i = 0, children }: { cls: string; i?: number; children: ReactNode }) => <g className={`act-turn ${cls}`} style={css({ '--i': i })}>{children}</g>

const ACTS: Record<DoorKey, (kit: Kit) => ReactNode> = {
  // the horn breathes, a melody flows out of it, three small notes drift along
  music: kit => <>
    <g className="act-horn"><Piece {...kit} name="h" d={HORN} /></g>
    <linearGradient id={`${kit.id}f`}><stop offset=".14" stopColor="#fff" stopOpacity="0" /><stop offset=".36" stopColor="#fff" /><stop offset=".6" stopColor="#fff" stopOpacity=".8" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
    <mask id={`${kit.id}m`} maskUnits="userSpaceOnUse" x="0" y="-60" width="250" height="120"><rect y="-60" width="250" height="120" fill={`url(#${kit.id}f)`} /></mask>
    <g transform="translate(288 474) rotate(-31)"><g mask={`url(#${kit.id}m)`}>{[3, 0, 1, 2].map(i => <path key={i} className="act-tune" style={css({ '--i': i % 3 })} d={TUNE} />)}</g>
      {[NOTE, NOTES, NOTE].map((d, i) => <g key={i} className="act-drift" style={css({ '--i': i })}><path d={d} transform={`rotate(31) scale(${[.8, .72, .66][i]})`} /></g>)}</g>
  </>,
  films: ({ still }) => <>
    <path className="act-beam" d="M384 528L316 276L197 345V442Z" />
    <g className="act-screen" transform="matrix(1 -.58 0 1 197 345)"><rect width="119" height="100" />{still && <image href={still} width="119" height="100" preserveAspectRatio="xMidYMid slice" />}</g>
    {[[393, 508], [414, 520]].map(([x, y]) => <g key={x} transform={`matrix(.78 .45 0 1 ${x} ${y})`}><g className="act-reel">{[0, 120, 240].map(a => <circle key={a} transform={`rotate(${a}) translate(0 -9.5)`} r="3.1" />)}</g></g>)}
  </>,
  books: kit => <Lean {...kit} />,
  // the red comic on the stool: its cover opens, two pages turn, and it lies open. In the comic's own plane: 42 wide, 56 high, its back at 0
  comics: kit => (
    <g transform="translate(497.1 542.3)">
      <Leaf cls="act-lies"><Page k={1} /></Leaf>
      <Leaf cls="act-lid act-under"><Page k={0} /></Leaf>{[0, 1].map(i => <Leaf key={i} cls="act-leaf act-under" i={i}><Page k={i + 1} /></Leaf>)}
      {[1, 0].map(i => <Leaf key={i} cls="act-leaf act-over" i={i}><Page k={i} /></Leaf>)}
      <Leaf cls="act-lid act-over"><g transform="matrix(1.7279 -.0875 .1618 2.9881 0 0) translate(-497.1 -542.3)"><Piece {...kit} name="k" d="M497.1 542.3L521.3 543L519.6 561.7L495.3 561Z" /></g></Leaf>
    </g>
  ),
  // behind the panes, not over them
  github: ({ id }) => <><clipPath id={`${id}g`}><path d={GLASS} /></clipPath><g clipPath={`url(#${id}g)`}>{[[628, 214, 1.15], [676, 226, .8]].map(([x, y, s], i) =>
    <g key={x} transform={`translate(${x} ${y}) scale(${s})`}><g className="act-fall" style={css({ '--i': i })}><path className="act-tail" d="M-16 -10L-92 -58" /><path d={STAR} /></g></g>)}</g></>,
  arxiv: ({ id }) => <>
    <clipPath id={`${id}t`}><path d={THINGS.arxiv.d} /></clipPath><g clipPath={`url(#${id}t)`}><path className="act-glint" d="M590 356L690 380V398L590 374Z" /></g>
    {[[655, 326, .8], [690, 300, .5], [630, 288, .6]].map(([x, y, s], i) => <g key={x} transform={`translate(${x} ${y}) scale(${s})`}><path className="act-glow" style={css({ '--i': i })} d={SPARK} /></g>)}
  </>,
  news: kit => [1, 0].map(i => <g key={i} className="act-sheet" style={css({ '--i': i })}><Piece {...kit} name={`n${i}`} d="M602 584L649 569.5L668 590L624 601.5Z" /></g>),
  top: kit => [['M699.5 520.5L732 526.5L735.5 545.5L701 539Z', 716, 531], ['M740 528L774 533L773 551L745 545.5Z', 757, 539], ['M698 544L729.5 550.5L732.5 568.5L699 562Z', 714, 556]].map(([d, x, y], i) =>
    <g key={i} className="act-lift" style={css({ '--i': i })}><Piece {...kit} name={`l${i}`} d={d as string} /><g transform={`translate(${x} ${(y as number) - 15})`}><circle r="10" /><text className="act-n" y="4.6">{i + 1}</text></g></g>),
  notes: () => <>
    {['M199 591L226 602', 'M194 596L221 607'].map((d, i) => <path key={d} className="act-write" style={css({ '--i': i })} d={d} pathLength={1} />)}
    <g className="act-pen"><path d="M199 591L200 584L215 555L221 558L206 587Z" /><path className="act-line" d="M203 580L208 583" /></g>
  </>,
  forms: () => [[80, 440], [105, 424], [134, 408]].map(([x, y], i) => <path key={x} className="act-tick" style={css({ '--i': i })} d={`M${x - 11} ${y + 3}L${x - 3} ${y + 9}L${x + 12} ${y - 14}`} pathLength={1} />),
  // it blinks with what lies between its eyes, and has something to say
  ai: kit => <>
    <circle className="act-halo" cx="360.5" cy="604" r="14" />
    <g className="act-blink">{[[345.7, 656], [370.6, 657.3]].map(([x, y], i) => <g key={x} transform={`translate(${x} ${y}) scale(1.55 1) translate(-358 -651)`}><Piece {...kit} name={`e${i}`} d="M353.5 643H362.5V659H353.5Z" /></g>)}</g>
    <g transform="translate(424 598)"><g className="act-say"><path d="M-34 -19Q-34 -26 -27 -26H27Q34 -26 34 -19V6Q34 13 27 13H-13L-32 26L-27 13Q-34 13 -34 6Z" />{[-15, 0, 15].map((x, i) => <circle key={x} className="act-dot" cx={x} cy="-6.5" r="4.4" style={css({ '--i': i })} />)}</g></g>
  </>,
  system: kit => <>
    <g className="act-cat"><Piece {...kit} name="c" d={CAT} /></g>
    {[[846, 555.5], [855.5, 560.5], [864.8, 565.8], [874.4, 571.5]].map(([x, y], i) => <circle key={x} className="act-led" cx={x} cy={y} r="5" style={css({ '--i': i })} />)}
    {[0, 1, 2].map(i => <g key={i} transform={`translate(${902 + i * 6} 396) scale(${.7 + i * .2})`}><path className="act-doze" style={css({ '--i': i })} d="M-9 -10H9L-3 6H10V12H-11L2 -4H-9Z" /></g>)}
  </>,
}

/** These keep their pose while they are pointed at, and go back into it when one leaves. */
const POSED = ['books', 'comics']
const BACK = 700   // ms, longer than the way back in Acts.css

/** lit: the thing whose card is pointed at. just: the one that was pressed, or whose room one has come back from. */
export function Acts({ lit, just }: { lit: string | null; just: string | null }) {
  const { isPlaying } = usePlayer(), { data: videos } = useQuery({ queryKey: ['videos'], queryFn: fetchVideos, staleTime: LIBRARY_STALE_TIME })
  const theme = useThemeName(), pic = roomPic(theme), id = useId()
  const film = videos?.[0], still = film && (film.poster_url || `${MEDIA}/video-posters/${film.id}`), now = [lit, just, isPlaying ? 'music' : null]
  const [posed, setPosed] = useState<string[]>([]), more = POSED.filter(k => now.includes(k) && !posed.includes(k)), gone = posed.filter(k => !now.includes(k)).join()
  if (more.length) setPosed([...posed, ...more])
  useEffect(() => { if (!gone) return; const t = setTimeout(() => setPosed(p => p.filter(k => !gone.split(',').includes(k))), BACK); return () => clearTimeout(t) }, [gone])
  return (
    <svg className="acts" viewBox="0 0 1000 1000" aria-hidden="true">
      {(Object.keys(ACTS) as DoorKey[]).filter(k => now.includes(k) || posed.includes(k)).map(k => <g key={k} data-act={k} className={now.includes(k) ? undefined : 'is-back'}>{ACTS[k]({ pic, id, theme, still })}</g>)}
    </svg>
  )
}
