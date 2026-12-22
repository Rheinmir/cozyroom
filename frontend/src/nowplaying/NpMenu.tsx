import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { usePlayer } from '../PlayerContext'
import { getOwnerPw } from '../ownerAuth'
import { trackArt } from '../api'
import { Cover, Menu, MenuItem, Sheet, coverWidth } from '../ui'
import { sourceLabel } from './NpLyrics'
import type { NpLyrics } from './useNpLyrics'

/**
 * The ⋯ of Now Playing: playback options (Smart Radio, Lossless) and the lyrics tools that used to hide
 * behind the old overlay's dots — auto-translate, source picker, re-search, and the owner-only "save to
 * server" (owner password asked once per tab, kept in sessionStorage by ownerAuth.ts).
 */
export function NpMenu({ open, onClose, anchor, lyr }: { open: boolean; onClose: () => void; anchor: HTMLElement | null; lyr: NpLyrics }) {
  const { t } = useTranslation()
  const { track, shuffleMode, setShuffleMode, quality, setQuality } = usePlayer()
  const [pwAsk, setPwAsk] = useState(false)
  const [pw, setPw] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [monitor, setMonitor] = useState(false)
  if (!track) return null

  const doSave = async () => {
    setBusy(true); setMsg('')
    const r = await lyr.save(pwAsk ? pw : undefined)
    setBusy(false)
    if (r === 'need_password') { setPwAsk(true); return }
    if (r === 'saved') { setMsg(t('lyrics.saved')); setPwAsk(false); setPw(''); return }
    if (r === 'wrong_password') { setPwAsk(true); setMsg(t('lyrics.wrong_password')); return }
    setMsg(r === 'none_selected' ? t('lyrics.none_selected') : r)
  }
  const close = () => { setPwAsk(false); setPw(''); setMsg(''); setMonitor(false); onClose() }
  const found = lyr.sources.filter(s => s.found).length

  return (
    <Sheet
      open={open} onClose={close} label={t('ui.more_options')} cancelLabel={t('ui.close')} anchor={anchor} className="np-menu"
      header={<>
        <Cover src={trackArt(track, coverWidth(48))} seed={track.album_id || track.id} label={track.title} size={48} />
        <span className="np-menu-head"><b>{track.title}</b><span>{track.artist_name ?? ''}</span></span>
      </>}
    >
      <Menu label={t('ui.more_options')}>
        <MenuItem icon="sparkle" checked={shuffleMode === 'smart'} onSelect={() => setShuffleMode(shuffleMode === 'smart' ? 'off' : 'smart')}>
          {t('np.smart_radio')}
        </MenuItem>
        <MenuItem icon="sound" checked={quality === 'lossless'} onSelect={() => setQuality(quality === 'lossless' ? '320' : 'lossless')}>
          {t('np.lossless')}
        </MenuItem>
        <MenuItem icon="language" checked={lyr.autoOn} onSelect={() => lyr.setAutoOn(!lyr.autoOn)}>
          {t('np.auto_translate')}
        </MenuItem>
      </Menu>

      {lyr.results.length > 0 && (
        <>
          <h3 className="np-menu-h">{t('np.lyrics_source_pick')}</h3>
          <Menu label={t('np.lyrics_source_pick')}>
            {lyr.results.map((r, i) => (
              <MenuItem key={r.source} icon="lyrics" checked={i === lyr.selected} onSelect={() => lyr.select(i)}>
                {sourceLabel(r.source)}{(r.synced?.length ?? 0) > 0 ? ' · ' + t('np.synced') : ''}
              </MenuItem>
            ))}
          </Menu>
        </>
      )}

      <h3 className="np-menu-h">{t('np.lyrics_tools')}</h3>
      <Menu label={t('np.lyrics_tools')}>
        <MenuItem icon="search" onSelect={() => { lyr.refresh(); close() }}>{t('lyrics.refetch')}</MenuItem>
        {lyr.results.length > 0 && !pwAsk && (
          <MenuItem icon="download" disabled={busy} onSelect={() => { if (getOwnerPw()) doSave(); else setPwAsk(true) }}>
            {lyr.hasSaved ? t('lyrics.overwrite_title') : t('lyrics.save_title')}
          </MenuItem>
        )}
        {lyr.sources.length > 0 && (
          <MenuItem icon="stats" checked={monitor} onSelect={() => setMonitor(v => !v)}>
            {t('lyrics.source_monitor')} · {found}/{lyr.sources.length}{lyr.serverCached ? ' · ' + t('lyrics.cached') : ''}
          </MenuItem>
        )}
      </Menu>
      {pwAsk && (
        <form className="np-menu-pw" onSubmit={e => { e.preventDefault(); doSave() }}>
          <input
            className="np-menu-input" type="password" autoComplete="current-password" autoFocus
            placeholder={t('auth.password')} aria-label={t('auth.password')} value={pw} onChange={e => setPw(e.target.value)}
          />
          <button type="submit" className="np-chip is-solid" disabled={busy || !pw}>{busy ? '…' : t('lyrics.save')}</button>
        </form>
      )}
      {msg && <p className="np-menu-msg" role="status">{msg}</p>}
      {monitor && (
        <ul className="np-menu-mon">
          {lyr.sources.map(s => (
            <li key={s.source} className={s.found ? 'is-ok' : undefined}>
              <b>{sourceLabel(s.source)}</b>
              <span>{s.found ? (s.lines > 0 ? t('np.mon_lines', { count: s.lines }) : t('lyrics.plain')) : (s.err ? s.err.slice(0, 48) : t('lyrics.not_found_source'))}</span>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  )
}
