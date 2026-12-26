import type { CSSProperties } from 'react'
import { useBgSounds } from '../../BgSoundsContext'
import { roomActs, roomView } from '../../theme'
import { useThemeName } from '../../ui'
import { FRAMES } from './frames.gen'
import { GAP, MOODS } from './moods.gen'
import './Moods.css'

const K = 1.28   // a room is 1280 points wide, 1000 here

/** Weather or water stands outside the window: the telescope then stays where it is, its frames hold the view of every day. */
export const useWeather = () => { const { sounding } = useBgSounds(); return !!sounding && MOODS[sounding]?.[2] === false }

/** What the background sound shows in the room as long as it is heard (FE-A39): the weather and the water outside the window, the fire and the snow of a television on the screen.
 * Nothing is drawn here. The room's own renderer has drawn every view with the room, frame by frame, in the look that is worn (scripts/room-art/moods.sh). */
export function Moods() {
  const { sounding } = useBgSounds(), theme = useThemeName(), view = sounding ? MOODS[sounding] : undefined
  if (!sounding || !view) return null
  const [many, ms, screen, x, y, w, h] = view, [last, fx, fy, fw, fh] = FRAMES.films, all = many * (w + GAP)
  return (
    <svg key={theme + sounding} className="moods" viewBox="0 0 1000 1000" aria-hidden="true" data-mood={sounding}>
      {/* the projector is on: the last frame of its own movement */}
      {screen && <svg x={fx / K} y={fy / K} width={fw / K} height={fh / K} viewBox={`0 0 ${fw} ${fh}`}><image href={roomActs(theme, 'films')} x={(1 - last) * (fw + GAP)} /></svg>}
      <svg x={x / K} y={y / K} width={w / K} height={h / K} viewBox={`0 0 ${w} ${h}`}>
        <image className="mood-run" href={roomView(theme, sounding)} style={{ '--to': `${-all}px`, '--n': many, '--ms': `${many * ms}ms` } as CSSProperties} />
      </svg>
    </svg>
  )
}
