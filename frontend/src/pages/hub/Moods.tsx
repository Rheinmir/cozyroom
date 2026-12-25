import { useId, type CSSProperties, type ReactNode } from 'react'
import { useBgSounds } from '../../BgSoundsContext'
import { CLOTH, GLASS } from './things.gen'
import './Moods.css'

/* What the background sound shows in the room as long as it is heard (FE-A39): the weather and the water stand outside the window,
 * the fire burns on the screen, and a noise is the snow of a television without a station. All of it moves in steps (FE-P10). */
const at = (i: number) => ({ '--i': i }) as CSSProperties
const list = (n: number) => Array.from({ length: n }, (_, i) => i)

/** Outside the window: 160 x 180, seen along the wall. */
const OUTSIDE: Record<string, () => ReactNode> = {
  night: () => <>
    <rect className="m-dark" x="-10" y="-10" width="180" height="200" /><path className="m-dusk" d="M-10 100H170V190H-10Z" />
    <circle className="m-halo" cx="104" cy="38" r="30" /><path className="m-moon" d="M110 18A21 21 0 1 0 124 47A17 17 0 0 1 110 18Z" />
    {[[14, 24], [40, 58], [58, 16], [76, 70], [22, 84], [138, 78], [50, 96], [146, 20], [92, 88], [8, 56]].map(([x, y], i) => <path key={i} className="m-star" style={at(i % 3)} d={`M${x} ${y - 4}l1.1 2.9 2.9 1.1-2.9 1.1-1.1 2.9-1.1-2.9-2.9-1.1 2.9-1.1Z`} />)}
    <path className="m-hill" d="M-10 128Q26 100 66 124T170 112V190H-10Z" /><path className="m-near" d="M-10 150L4 150 12 122 20 150 34 146 43 112 52 147 76 152 100 150 108 124 116 150 128 148 138 108 148 148 170 150V190H-10Z" />
    {[[30, 134], [66, 142], [92, 130], [122, 140], [54, 128], [84, 158]].map(([x, y], i) => <circle key={i} className="m-fly" style={at(i % 3)} cx={x} cy={y} r="2.4" />)}
  </>,
  ocean: () => <>
    <rect className="m-air" x="-10" y="-10" width="180" height="110" /><circle className="m-sun" cx="100" cy="74" r="20" />
    <path className="m-cloud" d="M14 40Q18 28 30 32Q38 20 50 30Q62 28 62 40ZM112 24Q116 16 124 19Q132 12 139 19Q147 18 147 24Z" />
    <rect className="m-sea" x="-10" y="82" width="180" height="110" /><path className="m-glint" d="M84 90H116M90 98H110M80 108H104M94 118H122" />
    <g className="m-boat"><path className="m-hull" d="M28 96H58L52 104H34Z" /><path className="m-sail" d="M42 93V64L58 93ZM39 93V70L28 93Z" /></g>
    {[104, 122, 142, 162].map((y, i) => <path key={y} className={`m-wave m-wave${i}`} style={at(i)} d={`M-60 ${y}${'q10 -9 20 0t20 0'.repeat(7)}V200H-60Z`} />)}
  </>,
  rain: () => <>
    <rect className="m-grey" x="-10" y="-10" width="180" height="200" /><path className="m-storm" d="M-10 -10H170V34Q152 48 134 36Q118 54 96 40Q78 58 56 42Q36 56 18 40Q4 50 -10 40Z" />
    <path className="m-far" d="M-10 130Q30 104 74 128T170 116V190H-10Z" /><path className="m-wet" d="M-10 152Q40 138 90 152T170 146V190H-10Z" />
    {[0, 1].map(i => <path key={i} className={`m-rain m-rain${i}`} d={list(44).map(k => `M${(k * 37 + i * 13) % 176 - 6} ${Math.floor(k / 5.5) * 30 - 60 + (k * 11) % 27}l-3 ${i ? 11 : 17}`).join('')} />)}
    {[[22, 158], [66, 164], [106, 156], [140, 166]].map(([x, y], i) => <ellipse key={x} className="m-drop" style={at(i % 2)} cx={x} cy={y} rx="9" ry="3" />)}
  </>,
  stream: () => <>
    <rect className="m-air" x="-10" y="-10" width="180" height="90" /><path className="m-far" d="M-10 70Q26 34 64 62T170 50V120H-10Z" /><path className="m-field" d="M-10 74Q60 60 170 76V190H-10Z" />
    <path className="m-water" d="M92 70C70 86 118 98 92 116C62 136 40 148 22 190H140C132 158 148 142 136 122C128 104 92 90 104 70Z" />
    {['M97 74C84 90 124 100 106 120C84 142 72 158 66 190', 'M100 74C96 90 132 104 120 126C104 148 104 164 104 190', 'M94 112C72 134 52 152 40 190', 'M126 112C136 134 120 158 126 190'].map((d, i) => <path key={i} className="m-run" style={at(i % 2)} d={d} />)}
    <path className="m-stone" d="M70 142Q72 132 82 134Q92 134 92 143ZM108 162Q112 150 122 153Q132 153 132 164ZM54 172Q56 164 64 166Q71 166 71 173Z" />
    <path className="m-reed" d="M18 134Q14 116 20 100M24 134Q24 114 32 104M12 136Q6 122 6 112M150 128Q148 108 154 96M144 128Q138 114 138 104" />
  </>,
}

/** A square of grey points, made once. `lift`: how bright it is on the whole, `gap`: how many of its points stay empty. */
const snows = new Map<string, string>()
function snow(kind: string, n: number, lift: number, spread: number): string {
  if (!snows.has(kind)) {
    const c = document.createElement('canvas'); c.width = c.height = n
    const x = c.getContext('2d'), d = x?.createImageData(n, n)
    if (!x || !d) return ''
    for (let i = 0; i < d.data.length; i += 4) { const v = lift + (Math.random() - .5) * spread; d.data[i] = d.data[i + 1] = v; d.data[i + 2] = v * 1.04; d.data[i + 3] = 255 }
    x.putImageData(d, 0, 0); snows.set(kind, c.toDataURL())
  }
  return snows.get(kind)!
}
/** A noise looks as it sounds. Balanced: the snow everybody knows. Bright (high): fine, light and quick. Dark (low): large, dark and slow, with a heavy band that rolls down. */
const Snow = ({ kind, n, cell, lift, spread }: { kind: string; n: number; cell: number; lift: number; spread: number }) => <>
  <image className={`m-snow m-snow-${kind}`} href={snow(kind, n, lift, spread)} x="-70" y="-70" width={n * cell} height={n * cell} preserveAspectRatio="none" />
  {kind === 'bright' && <path className="m-lines" d={list(26).map(i => `M-10 ${i * 5}H140`).join('')} />}
  {kind === 'dark' && <rect className="m-band" x="-10" y="-44" width="150" height="40" />}
</>
const FLAMES = ['M60 92C32 92 30 66 44 52C44 62 50 62 50 54C48 38 60 30 62 14C74 28 72 40 78 48C82 46 82 40 80 36C94 50 92 92 60 92Z', 'M60 92C30 92 34 68 40 58C44 66 48 64 48 52C48 40 54 34 52 20C68 28 68 42 74 50C80 50 82 44 84 40C92 60 88 92 60 92Z', 'M60 92C34 92 28 72 38 54C40 60 46 62 48 56C50 42 66 34 68 18C76 32 70 42 76 52C78 50 80 48 80 42C96 58 88 92 60 92Z']
/** On the screen: 120 x 102, seen along the wall. */
const SCREEN: Record<string, () => ReactNode> = {
  fire: () => <>
    <rect className="m-brick" x="-10" y="-10" width="140" height="130" /><path className="m-joint" d={list(9).map(i => `M-10 ${i * 13}H130`).join('') + list(40).map(i => `M${(i % 5) * 28 + (Math.floor(i / 5) % 2) * 14} ${Math.floor(i / 5) * 13}v13`).join('')} />
    <path className="m-hole" d="M16 110V36Q16 6 60 6T104 36V110Z" /><ellipse className="m-heat" cx="60" cy="76" rx="42" ry="40" />
    {FLAMES.map((d, i) => <g key={i} className="m-flame" style={at(i)}><path className="m-f1" d={d} /><path className="m-f2" d={d} transform="translate(24 38) scale(.6)" /><path className="m-f3" d={d} transform="translate(40 63) scale(.34)" /></g>)}
    <path className="m-log" d="M28 86L88 98M90 84L32 100" /><path className="m-cut" d="M28 86h.1M32 100h.1M90 84h.1M88 98h.1" />
    {[[46, 40], [72, 30], [58, 18], [82, 52]].map(([x, y], i) => <circle key={x} className="m-spark" style={at(i % 3)} cx={x} cy={y} r="1.8" />)}
  </>,
  'balanced-noise': () => <Snow kind="balanced" n={96} cell={2.6} lift={128} spread={255} />,
  'bright-noise': () => <Snow kind="bright" n={180} cell={1.4} lift={196} spread={170} />,
  'dark-noise': () => <Snow kind="dark" n={48} cell={6} lift={58} spread={120} />,
}

export function Moods() {
  const { sounding } = useBgSounds(), id = useId()
  const out = sounding ? OUTSIDE[sounding] : undefined, on = sounding ? SCREEN[sounding] : undefined
  if (!out && !on) return null
  return (
    <svg className="moods" viewBox="0 0 1000 1000" aria-hidden="true" data-mood={sounding}>
      <clipPath id={id}><path d={out ? GLASS : CLOTH} /></clipPath>
      {on && <path className="m-beam" d="M384 528L313 281L196 344V442Z" />}
      <g clipPath={`url(#${id})`}><g transform={out ? 'matrix(1 .56 0 1 618 188)' : 'matrix(1 -.56 0 1 195 344)'}>{(out ?? on)!()}</g></g>
    </svg>
  )
}
