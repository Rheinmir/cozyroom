import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, SkeletonRows } from '../ui'
import { folder, nameOf, standing, type Group, type Session } from './api'

const KIND: Record<string, string> = { claude: 'Claude', codex: 'Codex', agy: 'Antigravity' }
export const useKind = () => { const { t } = useTranslation(); return (a: string) => KIND[a] ?? t('agents.shell') }

/** Every session, by machine; the ones that wait for you stand first of all. The music assistant is always the first line. */
export function Sessions({ groups, broken, at, go, onNew, onLeave }: { groups?: Group[]; broken: boolean; at: string; go: (m: string, s: string) => void; onNew: () => void; onLeave: () => void }) {
  const { t } = useTranslation(), kind = useKind()
  const live = (groups ?? []).map(g => ({ ...g, sessions: g.sessions.filter(s => s.alive).sort((a, b) => Number(b.busy) - Number(a.busy) || b.created - a.created) }))
  const calling = live.flatMap(g => g.sessions.filter(s => s.ask).map(s => [g, s] as const))
  const row = (g: Group, s: Session, where = false) => {
    const how = standing(s), name = nameOf(s, g.names)
    return line(`${g.id}/${s.id}`, () => go(g.id, s.id), name, [s.agent !== 'shell' && t(`agents.is_${how}`), kind(s.agent), where && g.name, folder(s.cwd) !== name && folder(s.cwd)].filter(Boolean).join(' · '), how)
  }
  const line = (key: string, press: () => void, name: string, sub: string, how?: string): ReactNode => (
    <li key={key}><button type="button" className="as-hist-item" data-is={how} aria-current={at === key || undefined} onClick={press}>
      <span className="as-hist-title">{name}</span><span className="as-hist-meta">{sub}</span>
    </button></li>
  )
  return (
    <div className="as-hist ag-list">
      <Button variant="solid" icon="plus" block onClick={onNew} disabled={!live.some(g => g.online)}>{t('agents.new')}</Button>
      <ul className="as-hist-list">{line('', () => go('', ''), t('agents.music'), t('agents.music_line'))}</ul>
      {broken ? <p className="as-hint ag-off" role="status">{t('agents.off')}</p> : !groups ? <SkeletonRows count={4} /> : <>
        {calling.length > 0 && <section><h2 className="ui-eyebrow as-hist-h">{t('agents.calling')}</h2><ul className="as-hist-list">{calling.map(([g, s]) => row(g, s, true))}</ul></section>}
        {live.map(g => {
          const rest = g.sessions.filter(s => !s.ask)
          return (rest.length > 0 || !g.sessions.length) && (
            <section key={g.id}><h2 className="ui-eyebrow as-hist-h">{g.name}</h2>{rest.length ? <ul className="as-hist-list">{rest.map(s => row(g, s))}</ul> : <p className="as-hint">{t(g.online ? 'agents.none' : 'agents.asleep')}</p>}</section>
          )
        })}
      </>}
      <Button variant="ghost" icon="logout" className="ag-door" onClick={onLeave}>{t('agents.leave')}</Button>
    </div>
  )
}
