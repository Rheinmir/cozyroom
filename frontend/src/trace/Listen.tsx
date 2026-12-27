import { useState, useSyncExternalStore } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Button, Icon, SkeletonRows } from '../ui'
import { loadHeard, loadHeardOne } from './api'
import { AHEAD_TOP, bars, cuts, songs, type Heard, type Whole } from './heard'
import { listening, onListen, setListening } from './listen'
import type { Words } from './TracePage'

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

/** What came out second by second: how loud it was, where it broke off, and how much of the song lay ready under it. */
function Sound({ v, w }: { v: Whole; w: Words }) {
  const { t } = w, l = bars(v), broke = cuts(v), names = songs(v), deaf = names.length > 0 && l.every(b => b.loud < 0), [on, setOn] = useState<number | null>(null)
  const b = on === null ? null : l[on]
  const note = b ? [w.at(v.heard.t + b.s * 1000), b.cut ? t('trace.l_cut', { s: w.took(b.cut) }) : t('trace.l_ready', { s: b.ahead >= AHEAD_TOP ? `${AHEAD_TOP}+` : w.n(Math.round(b.ahead)) })].join(', ') : ''
  return (
    <div className="tr-sound">
      <figure>
        <figcaption><span><i className="tr-key" />{t('trace.l_heard')}</span>{broke.length > 0 && <span><i className="tr-key tr-key--bad" />{t('trace.l_off')}</span>}<span className="tr-note u-num">{note}</span></figcaption>
        <div className="tr-wave" aria-hidden="true" onPointerLeave={() => setOn(null)}>
          {l.map((x, i) => (
            <div key={x.s} data-cut={x.cut > 0 || undefined} data-on={i === on || undefined} onPointerEnter={() => setOn(i)} onPointerDown={() => setOn(i)}>
              <span><i style={{ height: x.cut ? '100%' : x.loud > 0 || deaf ? `${Math.max(3, deaf ? 40 : x.loud)}%` : '2px' }} /></span>
              <span><i style={{ height: `${Math.min(1, x.ahead / AHEAD_TOP) * 100}%` }} /></span>
            </div>
          ))}
        </div>
        <div className="tr-names" aria-hidden="true">{names.map(x => <span key={x.s} style={{ width: `${(x.to - x.from) * 100}%` }}>{x.say}</span>)}</div>
        <p className="tr-none">{t(deaf ? 'trace.l_deaf' : 'trace.l_line', { n: AHEAD_TOP })}</p>
      </figure>
      {broke.length > 0 && <ol className="tr-plain">{broke.map((c, i) => <li key={i}><b>{t('trace.l_cut_at', { at: new Date(v.heard.t + c.s * 1000).toLocaleTimeString('vi-VN'), s: w.took(c.ms) })}</b><span>{t(`trace.l_${c.cause}`)}{c.song && `, ${t('trace.l_where', { song: c.song, at: clock(c.pos) })}`}</span></li>)}</ol>}
      <details className="tr-more">
        <summary>{t('trace.l_all')}</summary>
        <div className="tr-scroll"><table>
          <thead><tr><th scope="col">{t('trace.col_hour')}</th><th scope="col">{t('trace.l_col_what')}</th><th scope="col">{t('trace.l_col_n')}</th></tr></thead>
          <tbody>{v.notes.map((x, i) => <tr key={i}><th scope="row">{new Date(v.heard.t + x.s * 1000).toLocaleTimeString('vi-VN')}</th><td><code>{[x.do, x.do === 'song' ? x.say : x.on].filter(Boolean).join(' ')}</code></td><td>{x.n !== undefined && w.n(x.n)}</td></tr>)}</tbody>
        </table></div>
      </details>
    </div>
  )
}

function Time({ h, pw, w }: { h: Heard; pw: string; w: Words }) {
  const { t } = w, [open, setOpen] = useState(false)
  const q = useQuery({ queryKey: ['trace', 'heard', h.id, h.secs], queryFn: () => loadHeardOne(pw, h.id), enabled: open, retry: 1, placeholderData: old => old })
  return (
    <li className="tr-row">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span><b>{!h.songs ? t('trace.l_silent') : h.cuts ? t('trace.l_bad', { count: h.cuts, n: w.n(h.cuts), s: w.took(h.lost) }) : t('trace.l_good')}</b><small>{[w.at(h.t), new Date(h.t).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric' }), h.kind, t('trace.l_songs', { count: h.songs, n: h.songs })].filter(Boolean).join(', ')}</small></span>
        <span className="tr-n u-num">{w.took(h.secs * 1000)}</span>
        <Icon name="chevron-down" />
      </button>
      {open && <div className="tr-open">{q.data ? <Sound v={q.data} w={w} /> : q.isError ? <Button variant="soft" onClick={() => q.refetch()}>{t('forms.retry')}</Button> : <SkeletonRows count={3} />}</div>}
    </li>
  )
}

/** The watch over the music: a switch for this device, and what the devices heard while it was on. */
export function Listen({ pw, w }: { pw: string; w: Words }) {
  const { t } = w, on = useSyncExternalStore(onListen, listening), [all, setAll] = useState(false)
  const q = useQuery({ queryKey: ['trace', 'heard'], queryFn: () => loadHeard(pw), retry: false, refetchInterval: on ? 10_000 : false })
  const l = q.data ?? []
  return (
    <section aria-labelledby="tr-listen" className="tr-listen">
      <label className="tr-switch">
        <span><h2 id="tr-listen">{t('trace.listen')}</h2><small>{t(on ? 'trace.listen_on' : 'trace.listen_off')}</small></span>
        <input type="checkbox" role="switch" checked={on} onChange={e => setListening(e.target.checked)} aria-labelledby="tr-listen" />
      </label>
      {l.length > 0 && <ul className="tr-list">{l.slice(0, all ? undefined : 3).map(h => <Time key={h.id} h={h} pw={pw} w={w} />)}</ul>}
      {!all && l.length > 3 && <button type="button" className="tr-all" onClick={() => setAll(true)}>{t('trace.newest_all', { n: l.length })}</button>}
    </section>
  )
}
