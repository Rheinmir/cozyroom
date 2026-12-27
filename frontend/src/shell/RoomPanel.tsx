import { useQuery } from '@tanstack/react-query'
import { Link, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { usePlayer } from '../PlayerContext'
import { linksQuery, picUrl } from '../links/links'
import { thingsIn } from '../pages/hub/things'
import { ROUTES } from '../routes'
import { passLook, roomFace, roomPic, type Theme } from '../theme'
import { Sheet } from '../ui'
import { doorFor } from './recent'
import { PLACES } from './rooms'

/** The screen and the projector stand far apart: the screen alone says it, and can be made out. */
const PART: Record<string, number[]> = { films: [176, 244, 330, 462] }
/** One thing, cut out of the picture of the room along its own outline. */
function Thing({ of, pic, look }: { of: string; pic: string; look: Theme }) {
  const { box, d } = thingsIn(look)[of], [l, t, r, b] = PART[of] ?? box, id = `cut-${of}`
  return <svg className="rp-pic" viewBox={`${l} ${t} ${r - l} ${b - t}`} aria-hidden="true"><clipPath id={id}><path d={d} /></clipPath><image href={pic} width="1000" height="1000" clipPath={`url(#${id})`} /></svg>
}

/** What the bubble opens: Trang chủ, every card of the four corners in their order, then the cards the owner added. */
export default function RoomPanel({ anchor, look, onClose }: { anchor: HTMLElement | null; look: Theme; onClose: () => void }) {
  const { t } = useTranslation(), { pathname } = useLocation(), { isPlaying } = usePlayer()
  const { data: links } = useQuery(linksQuery)
  const pic = roomPic(look), here = doorFor(pathname)
  return (
    <Sheet open onClose={onClose} anchor={anchor} popWidth={400} label={t('rooms.choose')} className="room-panel">
      <Link to={ROUTES.home} className="rp-home" onClick={onClose}><img src={roomFace(look)} alt="" width={76} height={76} /><span>{t('shell.home')}</span></Link>
      <nav className="rp-grid" aria-label={t('rooms.choose')}>
        {PLACES.flatMap(p => p.doors).map(d => (
          <Link key={d.key} to={d.to} className="rp-item" data-door={d.key} aria-current={d === here ? 'page' : undefined} onClick={onClose}><Thing look={look} of={d.key} pic={pic} /><span>{t(d.label)}</span></Link>
        ))}
        {links?.map(l => (
          // as its card on Trang chủ (LinkTile): beside the app while a song plays
          <a key={l.id} href={l.url} rel="noopener noreferrer" target={isPlaying ? '_blank' : undefined} className="rp-item" onClick={e => { e.currentTarget.href = passLook(l.url); onClose() }}>
            <span className="rp-pic rp-sign" style={l.pic && l.tone ? { background: l.tone } : undefined}>{l.pic ? <img src={picUrl(l.pic)} alt="" data-fit={l.fit} decoding="async" /> : <b>{[...l.name.trim()][0]?.toLocaleUpperCase()}</b>}</span><span>{l.name}</span>
          </a>
        ))}
      </nav>
    </Sheet>
  )
}
