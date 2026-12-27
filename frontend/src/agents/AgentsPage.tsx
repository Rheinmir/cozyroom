import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useLocation, useSearchParams } from 'react-router-dom'
import AIAssistantPage, { useWide } from '../pages/AIAssistantPage'
import { Button, EmptyState, PageHeader, Skeleton } from '../ui'
import { logout, meKey, useMe, useSessions } from './api'
import { useAgsGate } from './gate'
import { NewSession } from './NewSession'
import { Sessions } from './Sessions'
import { Talk } from './Talk'
import './agents.css'

/** /ai: every agent of the house. A visitor finds the music assistant here as always and one quiet button; whoever logged in to AGs
 *  sees the sessions beside it (on a phone: first the list, then one of them). The address keeps what is open: m, s, xem=lenh; s=nhac is the assistant. */
export default function AgentsPage() {
  const { t } = useTranslation(), qc = useQueryClient(), wide = useWide(), { data: me } = useMe(), { ask, sheet } = useAgsGate(), [params, setParams] = useSearchParams(), handed = !!(useLocation().state as { prompt?: string } | null)?.prompt
  const inside = !!me?.in, { data: groups, isError } = useSessions(inside), [making, setMaking] = useState(false)
  const m = params.get('m') ?? '', s = params.get('s') ?? '', g = groups?.find(x => x.id === m), one = g?.sessions.find(x => x.id === s), broken = isError || inside && !me.up
  const go = (m: string, s: string, line = false) => setParams({ ...(m ? { m, s } : { s: 'nhac' }), ...(line ? { xem: 'lenh' } : {}) })
  const leave = () => logout().catch(() => {}).then(() => { qc.removeQueries({ queryKey: ['agents'] }); setParams({}); qc.invalidateQueries({ queryKey: meKey }) })
  // a link to one session, opened by somebody who is not in yet
  useEffect(() => { if (m && me && !me.in && me.up) ask() }, [m, me, ask])

  if (!inside) return <>{sheet}<AIAssistantPage foot={me?.up && <Button variant="ghost" icon="lock" className="ag-door" onClick={ask}>{t('agents.come')}</Button>} /></>
  const list = <Sessions groups={groups} broken={broken} at={m ? `${m}/${s}` : wide ? '' : '-'} go={go} onNew={() => setMaking(true)} onLeave={leave} />
  const main = !m ? null : one && g ? <Talk key={`${m}/${s}`} g={g} s={one} line={params.get('xem') === 'lenh'} setLine={on => go(m, s, on)} onBack={wide ? undefined : () => setParams({})} />
    : groups || broken ? <div className="as-chat"><EmptyState icon="ai" title={t(broken ? 'agents.off' : 'agents.lost')} action={<Button variant="solid" onClick={() => setParams({})}>{t('agents.back')}</Button>} /></div> : <div className="as-chat ag-wait"><Skeleton height={64} /><Skeleton height={220} /></div>
  const page = wide
    ? <div className="as-page as-page--wide"><aside className="as-side" aria-label={t('agents.title')}>{list}</aside>{main ?? <AIAssistantPage bare />}</div>
    : main ? <div className="as-page">{main}</div>
    : s === 'nhac' || handed ? <AIAssistantPage onBack={() => setParams({})} />
    : <div className="as-page ag-first"><div className="as-chat"><PageHeader title={t('agents.title')} />{list}</div></div>
  return <>{page}{making && <NewSession shown groups={groups ?? []} onClose={() => setMaking(false)} onOpen={(m, s) => { setMaking(false); qc.invalidateQueries({ queryKey: ['agents', 'list'] }).then(() => go(m, s)) }} />}</>
}
