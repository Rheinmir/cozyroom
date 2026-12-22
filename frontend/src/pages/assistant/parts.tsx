import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { usePlayer } from '../../PlayerContext'
import { paths } from '../../routes'
import { API, MEDIA } from '../../endpoints'
import { Button, Chip, Cover, IconButton } from '../../ui'
import { useTrackMenu } from '../../music/TrackMenu'
import type { Track } from '../../types'

export interface Action {
  type: string
  id?: string
  title?: string
  artist?: string
  album_id?: string
  album_title?: string
  year?: number
  duration_s?: number
  mode?: string
  tracks?: Track[]
  name?: string
  volume?: number
}

/** The track an AI "play_track" action points at (same fields the page plays). */
export const actionTrack = (a: Action): Track => ({
  id: a.id || '', album_id: a.album_id || '', title: a.title || a.id || '', track_num: 0,
  duration_s: a.duration_s || 0, artist_name: a.artist || '',
})

/** A song the assistant found or started: cover, play / prev / next, Smart Mix / Shuffle, download (YouTube), ⋯ menu. */
export function MediaCard({ action, onPlay, onNext, onPrev }: {
  action: Action
  onPlay: () => void
  onNext: () => void
  onPrev: () => void
}) {
  const { t } = useTranslation()
  const player = usePlayer()
  const menu = useTrackMenu()
  const [activeMode, setActiveMode] = useState<'smart' | 'shuffle' | null>(null)
  const [dlState, setDlState] = useState<'idle' | 'loading' | 'done'>('idle')

  const ytId = action.id?.startsWith('yt:') ? action.id.slice(3) : null
  const localAlbumId = action.album_id && !action.album_id.startsWith('yt:') ? action.album_id : null
  const coverUrl = localAlbumId
    ? `${MEDIA}/covers/${localAlbumId}`
    : ytId ? `https://img.youtube.com/vi/${ytId}/mqdefault.jpg` : null

  const handleDownload = async () => {
    if (!ytId || dlState !== 'idle') return
    setDlState('loading')
    try {
      await fetch(`${API}/youtube/download`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: ytId, title: action.title || '', artist: action.artist || '' }),
      })
      setDlState('done')
    } catch {
      setDlState('idle')
    }
  }

  const handleSmartMix = () => { player.setShuffleMode('smart'); onPlay(); setActiveMode('smart') }
  const handleShuffle = () => { player.setShuffleMode('shuffle'); onPlay(); setActiveMode('shuffle') }

  const nextTrack = activeMode ? (player.queue[player.queueIdx + 1] ?? null) : null
  const sub = [action.artist, action.album_title, action.year || null].filter(Boolean).join(' · ')

  return (
    <div className="as-media" data-ai-media="">
      <div className="as-media-top">
        <Cover src={coverUrl} seed={action.album_id || action.id || action.title || 'ai'} label={action.title} size={64} />
        <div className="as-media-txt">
          <span className="as-media-title">{action.title}</span>
          {sub && <span className="as-media-sub">{sub}</span>}
        </div>
        {action.id && <IconButton icon="more" label={t('ui.more_options')} onClick={e => menu.open(actionTrack(action), e)} />}
      </div>
      <div className="as-media-ctl">
        <IconButton icon="prev" label={t('player.previous')} onClick={onPrev} />
        <Button variant="solid" icon="play" onClick={onPlay}>{t('assistant.play')}</Button>
        <IconButton icon="next" label={t('player.next')} onClick={onNext} />
      </div>
      <div className="as-media-modes">
        <Chip icon="sparkle" pressed={activeMode === 'smart'} onClick={handleSmartMix} title={t('assistant.smart_mix_hint')}>{t('assistant.smart_mix')}</Chip>
        <Chip icon="shuffle" pressed={activeMode === 'shuffle'} onClick={handleShuffle}>{t('assistant.shuffle')}</Chip>
        {ytId && (
          <Chip icon={dlState === 'done' ? 'check' : 'download'} pressed={dlState === 'done'} onClick={handleDownload} disabled={dlState === 'loading'}>
            {dlState === 'loading' ? t('assistant.downloading') : dlState === 'done' ? t('assistant.saved') : t('assistant.download')}
          </Chip>
        )}
        {localAlbumId && <Link to={paths.album(localAlbumId)} className="ui-chip">{t('assistant.album')}</Link>}
      </div>
      {activeMode && nextTrack && (
        <p className="as-media-next">{t('assistant.up_next', { title: nextTrack.title + (nextTrack.artist_name ? ` — ${nextTrack.artist_name}` : '') })}</p>
      )}
      {menu.element}
    </div>
  )
}

const REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '👎']

/** "Thả cảm xúc" under an answer; 👎 tells the server the answer was bad (same POST as before). */
export function ReactionBar({ logId }: { logId: string }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<string | null>(null)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const away = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('mousedown', away)
    document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc) }
  }, [open])

  const pick = async (emoji: string) => {
    const prev = selected
    setSelected(prev === emoji ? null : emoji)
    setOpen(false)
    if (emoji === '👎' && prev !== emoji) {
      await fetch(`${API}/ai/logs/${logId}/dislike`, { method: 'POST' }).catch(() => {})
    }
  }

  return (
    <div className="as-react" ref={ref}>
      {selected && !open && (
        <button type="button" className="as-react-btn is-on" onClick={() => setSelected(null)} aria-label={t('assistant.remove_reaction', { emoji: selected })} title={t('assistant.remove_reaction', { emoji: selected })}>
          {selected}
        </button>
      )}
      {open ? (
        <div className="as-react-pick" role="group" aria-label={t('assistant.react')}>
          {REACTIONS.map(e => (
            <button key={e} type="button" className={selected === e ? 'as-react-btn is-on' : 'as-react-btn'} aria-pressed={selected === e} onClick={() => pick(e)}>{e}</button>
          ))}
        </div>
      ) : (
        <button type="button" className="as-react-add" onClick={() => setOpen(true)} aria-expanded={false}>
          <span aria-hidden="true">☺</span>{t('assistant.react')}
        </button>
      )}
    </div>
  )
}

/** Plain text of a markdown (hast) node. */
function hastText(n: any): string {
  if (!n) return ''
  if (n.type === 'text') return n.value || ''
  if (Array.isArray(n.children)) return n.children.map(hastText).join('')
  return ''
}

/** A markdown table in an answer = the trending-repos ranking: one row per repo, tap to see stack / flow / GitHub. */
export function AiTable({ node }: { node: any }) {
  const { t } = useTranslation()
  const [expanded, setExpanded] = useState<number | null>(null)
  const tbody = node?.children?.find((c: any) => c.tagName === 'tbody')
  if (!tbody) return null
  const rows: string[][] = (tbody.children || [])
    .filter((c: any) => c.tagName === 'tr')
    .map((row: any) =>
      (row.children || [])
        .filter((c: any) => c.tagName === 'td' || c.tagName === 'th')
        .map(hastText)
    )
  if (rows.length === 0) return null
  return (
    <div className="as-lb">
      <div className="as-lb-head">
        <span className="ui-eyebrow">{t('assistant.ranking')}</span>
        <h3 className="as-lb-title">{t('assistant.trending')}</h3>
      </div>
      <ol className="as-lb-list">
        {rows.map((cells, i) => {
          const name = cells[1] ?? cells[0] ?? ''
          const stars = cells[2] ?? ''
          const rawDesc = cells[4] ?? ''
          const tech = cells[5] ?? ''
          const flow = cells[6] ?? ''
          const isOpen = expanded === i
          const desc = (rawDesc && rawDesc !== '—') ? rawDesc : tech
          const starCount = parseInt((stars.match(/[\d,]+/)?.[0] ?? '0').replace(/,/g, ''), 10)
          const trend = stars.includes('🚀') || starCount > 2000 ? 'up' : starCount < 400 ? 'down' : 'neutral'
          const starsLabel = stars.replace(' 🚀', '').trim()
          const ghUrl = name.includes('/') ? `https://github.com/${name}` : null
          return (
            <li key={i} className={isOpen ? 'as-lb-row is-open' : 'as-lb-row'}>
              <button type="button" className="as-lb-main" aria-expanded={isOpen} onClick={() => setExpanded(isOpen ? null : i)}>
                <span className="as-lb-rank u-num">{i + 1}</span>
                <span className="as-lb-body">
                  <span className="as-lb-name">{name}</span>
                  {desc && <span className="as-lb-desc">{desc}</span>}
                </span>
                <span className={`as-lb-trend as-lb-trend--${trend}`}>
                  <span aria-hidden="true">{trend === 'up' ? '▲' : trend === 'down' ? '▼' : '–'}</span> {starsLabel}
                </span>
              </button>
              {isOpen && (
                <div className="as-lb-detail">
                  {tech && <p><span className="as-lb-k">{t('assistant.stack')}</span>{tech}</p>}
                  {flow && <p><span className="as-lb-k">{t('assistant.flow')}</span>{flow}</p>}
                  {ghUrl && <a href={ghUrl} target="_blank" rel="noopener noreferrer" className="as-lb-gh">{t('assistant.open_github')}</a>}
                </div>
              )}
            </li>
          )
        })}
      </ol>
    </div>
  )
}
