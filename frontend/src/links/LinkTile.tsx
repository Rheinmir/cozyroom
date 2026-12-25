import type { CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { usePlayer } from '../PlayerContext'
import { Icon } from '../ui'
import { passLook } from '../theme'
import { hostOf, picUrl, type LinkCard } from './links'
import './LinkTile.css'

/** What a card shows: the picture over the whole card, the icon of the page on its own colour, or the first letter of its name. */
export function LinkFace({ link, src }: { link: Pick<LinkCard, 'name' | 'url' | 'fit' | 'tone'>; src?: string }) {
  return (
    <>
      <i className="hub-crest" aria-hidden="true" style={{ '--pic': src ? `url("${src}")` : 'none', '--ground': link.tone || 'var(--c-accent)' } as CSSProperties} />
      <span className="hub-art" aria-hidden="true">
        {src && link.fit === 'cover' ? <img className="hub-pic" src={src} alt="" decoding="async" />
          : <span className="link-ground" style={src && link.tone ? { background: link.tone } : undefined}>{src ? <img src={src} alt="" decoding="async" /> : <b>{[...link.name.trim()][0]?.toLocaleUpperCase()}</b>}</span>}
      </span>
      <span className="hub-name">{link.name}</span>
    </>
  )
}

/** One added card. It leaves the app; while a song plays it opens beside it, or the song would stop. With `onEdit` it is opened for changes instead. */
export function LinkTile({ link, wears, onEdit }: { link: LinkCard; wears: string; onEdit?: () => void }) {
  const { t } = useTranslation(), { isPlaying } = usePlayer()
  const face = <LinkFace link={link} src={link.pic && picUrl(link.pic)} />, cls = `home-tile ${wears} link-tile`
  if (onEdit) return <button type="button" className={cls} aria-label={t('links.edit_one', { name: link.name })} onClick={onEdit}>{face}<span className="link-pen" aria-hidden="true"><Icon name="edit" /></span></button>
  return <a className={cls} href={link.url} rel="noopener noreferrer" target={isPlaying ? '_blank' : undefined} title={`${link.name} · ${hostOf(link.url)}`} onClick={e => { e.currentTarget.href = passLook(link.url) }}>{face}</a>
}
