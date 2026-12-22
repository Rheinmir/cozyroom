import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { paths } from '../routes'
import { Cover, Icon, Skeleton } from '../ui'
import type { Album, Artist } from '../types'
import { MEDIA } from '../endpoints'
import type { Playlist } from '../api'
import { langOf, useNames } from './text'

/** Album card of the grids: square cover (designed tile when there is none) + title (2 lines) + artist. */
export function AlbumTile({ al, style, sub }: { al: Album; style?: CSSProperties; sub?: ReactNode }) {
  const names = useNames()
  const title = names.album(al.title)
  return (
    <Link to={paths.album(al.id)} className="mu-alb" style={style} data-album-tile="">
      <Cover src={al.cover_url} seed={al.id} label={title} size={170} fluid depth />
      <span className="mu-alb-txt">
        <span className="mu-alb-t" lang={langOf(title)}>{title}</span>
        <span className="mu-alb-a">{sub ?? names.artist(al.artist_name)}</span>
      </span>
    </Link>
  )
}

/** Round artist portrait + name (library home row). */
export function ArtistBubble({ a }: { a: Artist }) {
  const names = useNames()
  const name = names.artist(a.name)
  return (
    <Link to={paths.artist(a.id)} className="mu-art">
      <Cover src={a.image_url} seed={a.id} label={name} size={78} round />
      <span className="mu-art-n" lang={langOf(name)}>{name}</span>
    </Link>
  )
}

/** One-line list row (artists list, search results): cover + title + sub, the whole row is the link. */
export function LinkRow({ to, cover, title, sub, style, round }: { to: string; cover: ReactNode; title: ReactNode; sub?: ReactNode; style?: CSSProperties; round?: boolean }) {
  return (
    <Link to={to} className={round ? 'mu-lrow mu-lrow--round' : 'mu-lrow'} style={style}>
      {cover}
      <span className="mu-lrow-txt">
        <span className="mu-lrow-t">{title}</span>
        {sub && <span className="mu-lrow-s">{sub}</span>}
      </span>
      <Icon name="chevron-right" className="mu-lrow-go" />
    </Link>
  )
}

/** Placeholder of an album / playlist card, exactly the card's size (no layout shift when data arrives). */
export function TileSkeleton() {
  return (
    <span className="mu-alb" aria-hidden="true">
      <Skeleton shape="block" style={{ aspectRatio: '1', width: '100%' }} />
      <span className="mu-alb-txt"><Skeleton width="80%" style={{ marginTop: 4 }} /><Skeleton width="50%" height={10} style={{ marginTop: 10 }} /></span>
    </span>
  )
}

/** Section heading with an optional "Xem tất cả ›" link (44 px tall). */
export function SectionHead({ id, title, to }: { id?: string; title: ReactNode; to?: string }) {
  const { t } = useTranslation()
  return (
    <div className="mu-sec-h">
      <h2 id={id} className="ui-h2">{title}</h2>
      {to && <Link to={to} className="mu-sec-link">{t('music.see_all')}<Icon name="chevron-right" /></Link>}
    </div>
  )
}

/** Playlist cover: its first album cover, or 2×2 of the first four different ones; designed tile when empty. */
export function PlaylistCover({ pl, size, className }: { pl: Playlist; size: number; className?: string }) {
  const ids = [...new Set((pl.cover_ids ?? []).filter(x => x && x.trim()))]
  if (ids.length < 4) return <Cover src={ids[0] ? `${MEDIA}/covers/${ids[0]}` : ''} seed={pl.id} label={pl.name} size={size} fluid className={className} />
  return (
    <span className={className ? `mu-mosaic ${className}` : 'mu-mosaic'}>
      {ids.slice(0, 4).map(id => <Cover key={id} src={`${MEDIA}/covers/${id}`} seed={id} size={size / 2} fluid />)}
    </span>
  )
}

/** Playlist card: cover + name + "12 bài · Trên máy này". */
export function PlaylistTile({ pl, to, local }: { pl: Playlist; to: string; local: boolean }) {
  const { t } = useTranslation()
  return (
    <Link to={to} className="mu-alb mu-pl" data-playlist-tile="">
      <PlaylistCover pl={pl} size={170} />
      <span className="mu-alb-txt">
        <span className="mu-alb-t" lang={langOf(pl.name)}>{pl.name}</span>
        <span className="mu-alb-a">{t('library.tracks_count', { n: pl.track_ids.length })} · {local ? t('music.kind_local') : t('music.kind_shared')}</span>
      </span>
    </Link>
  )
}
