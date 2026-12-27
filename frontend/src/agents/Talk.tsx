import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { useDialogs } from '../DialogContext'
import { lazyPage } from '../staleChunk'
import { Button, IconButton, PageHeader, Segmented, Skeleton } from '../ui'
import { call, close, folder, listKey, nameOf, standing, typeInto, useHear, type AgentsError, type Group, type Item, type Page, type Session, type State } from './api'
import { Asking, type Reply } from './Asking'
import { useKind } from './Sessions'
import { already, bitsOf, stepLine, waiting } from './talk'

const Term = lazyPage(() => import('./Term'))
const MD = { a: ({ node: _n, ...p }: any) => <a {...p} target="_blank" rel="noopener noreferrer" /> }
const Md = ({ children }: { children: string }) => <div className="as-md"><ReactMarkdown remarkPlugins={[remarkGfm]} components={MD}>{children}</ReactMarkdown></div>

/** One session: the talk with the agent, or its command line. The same session both ways. */
export function Talk({ g, s, line, setLine, onBack }: { g: Group; s: Session; line: boolean; setLine: (on: boolean) => void; onBack?: () => void }) {
  const { t } = useTranslation(), kind = useKind(), dialogs = useDialogs(), qc = useQueryClient(), talks = s.agent !== 'shell', cli = !talks || line
  const name = nameOf(s, g.names), [err, setErr] = useState(''), how = standing(s)
  const end = async () => {
    if (s.alive && !await dialogs.confirm({ title: t('agents.close'), message: t(s.busy ? 'agents.close_busy' : 'agents.close_line'), confirmLabel: t('agents.close_yes'), danger: true })) return
    try { if (s.alive) await close(g.id, s.id); setLine(false); await qc.invalidateQueries({ queryKey: listKey }); onGone() } catch { setErr(t('agents.down')) }
  }
  const onGone = () => history.length > 1 && onBack ? onBack() : setLine(false)
  // one talk is one process: going to its command line hands it over, which only a resting agent can do
  const swap = async (v: string) => {
    setErr('')
    if (v === 'cli' && s.structured && s.rmode !== 'term') {
      if (s.busy) { setErr(t('agents.cli_busy')); return }
      try { await call(g.id, 'runner.to_term', { session: s.id }) } catch { setErr(t('agents.down')); return }
      qc.invalidateQueries({ queryKey: listKey })
    }
    setLine(v === 'cli')
  }
  return (
    <div className={cli ? 'as-chat ag-one ag-one--cli' : 'as-chat ag-one'}>
      <PageHeader className="ag-head" title={name} onBack={onBack} sub={[(talks || how === 'gone') && t(`agents.is_${how}`), g.name, folder(s.cwd) !== name && folder(s.cwd), talks && kind(s.agent)].filter(Boolean).join(' · ')}
        actions={<IconButton icon="close" label={t('agents.close')} variant="soft" onClick={end} />} />
      {talks && <Segmented className="ag-tabs" label={t('agents.view')} value={cli ? 'cli' : 'talk'} onChange={swap} options={[{ value: 'talk', label: t('agents.talk') }, { value: 'cli', label: t('agents.cli') }]} />}
      {err && <p className="mu-pw-err ag-err" role="alert">{err}</p>}
      {cli ? <Suspense fallback={<Skeleton height={320} />}><Term m={g.id} s={s.id} gone={!s.alive} /></Suspense> : <Words g={g} s={s} />}
    </div>
  )
}

function Words({ g, s }: { g: Group; s: Session }) {
  const { t } = useTranslation(), m = g.id, sid = s.id
  const [items, setItems] = useState<Item[] | null>(null), [st, setSt] = useState<State | null>(null), [live, setLive] = useState(''), [older, setOlder] = useState(false), [sent, setSent] = useState<{ text: string; at: number }[]>([]), [text, setText] = useState(''), [err, setErr] = useState('')
  const at = useRef({ next: 0, first: 0, busy: false, again: false }), box = useRef<HTMLDivElement>(null), field = useRef<HTMLTextAreaElement>(null), conv = useRef(s.conv); conv.current = s.conv
  const target = () => conv.current ? { kind: s.agent, id: conv.current } : { session: sid }

  const read = useCallback(async () => {
    const a = at.current
    if (a.busy) { a.again = true; return }
    a.busy = true
    try {
      do {
        a.again = false
        const fresh = a.next === 0, p = await call<Page>(m, 'chat.read', { ...target(), after: a.next })
        if (fresh) { a.first = p.first; setOlder(p.more) }
        a.next = p.next
        setItems(l => [...(fresh ? [] : l ?? []), ...p.items])
      } while (a.again)
    } catch (e) { const x = (e as AgentsError).status; if (!x || x >= 502) setErr(t('agents.down')); setItems(l => l ?? []) }   // a new session has nothing written yet
    finally { a.busy = false }
  }, [m, sid])   // eslint-disable-line react-hooks/exhaustive-deps
  const look = useCallback(() => { if (s.structured) call<State>(m, 'runner.state', { session: sid }).then(setSt, () => {}) }, [m, sid, s.structured])
  const soon = useRef(0)
  useHear(m, sid, useCallback(ev => {
    if (ev.type === 'state' && ev.state) setSt(ev.state)
    if (ev.type === 'delta') setLive(l => ev.reset ? '' : l + (ev.text ?? ''))
    if (ev.type === 'changed') { clearTimeout(soon.current); soon.current = window.setTimeout(() => { read(); look() }, 120) }
    if (ev.type === 'turn') window.setTimeout(() => read().finally(() => setLive('')), 200)
  }, [read, look]))
  useEffect(() => { read(); look(); return () => clearTimeout(soon.current) }, [read, look])
  // an agent without a live line of its own words is asked now and then
  useEffect(() => { if (s.structured || !s.alive) return; const i = window.setInterval(() => { if (!document.hidden) read() }, 4000); return () => clearInterval(i) }, [read, s.structured, s.alive])

  const bits = useMemo(() => bitsOf(items ?? []), [items]), mine = waiting(sent, items ?? []), busy = st ? st.busy : s.busy, writing = live && !already(live, items ?? []) ? live : '', asks = st?.pending ?? []
  // keep the end in sight, unless the reader went up
  const near = useRef(true)
  useEffect(() => {
    const main = box.current?.closest('.app-main'); if (!main) return
    const on = () => { near.current = main.scrollHeight - main.scrollTop - main.clientHeight < 160 }
    main.addEventListener('scroll', on, { passive: true }); return () => main.removeEventListener('scroll', on)
  }, [])
  useLayoutEffect(() => { const main = box.current?.closest('.app-main'); if (main && near.current) main.scrollTop = main.scrollHeight }, [bits, mine.length, writing, asks.length, busy])

  const say = async () => {
    const v = text.trim(); if (!v || !s.alive) return
    setText(''); setErr(''); near.current = true; const one = { text: v, at: Date.now() }; setSent(l => [...l, one])
    // a message that begins with a path would be taken for a command
    try { await (s.structured ? call(m, 'runner.send', { session: sid, text: /^\/[^\s/]+\//.test(v) ? `Xem tệp:\n${v}` : v }) : typeInto(m, sid, v)); look() }
    catch { setSent(l => l.filter(x => x !== one)); setText(v); setErr(t('agents.not_sent')) }
  }
  const stop = () => call(m, 'runner.interrupt', { session: sid }).then(look, () => setErr(t('agents.down')))
  const reply = (id: string) => (r: Reply) => call<State>(m, 'runner.answer', { session: sid, id, ...r }).then(x => { if (x) setSt(x) }, () => setErr(t('agents.down')))
  const before = async () => {
    const main = box.current?.closest('.app-main'), h = main?.scrollHeight ?? 0
    try { const p = await call<Page>(m, 'chat.read', { ...target(), after: 0, before: at.current.first }); near.current = false; at.current.first = p.first; setOlder(p.more && p.items.length > 0); setItems(l => [...p.items, ...l ?? []]); requestAnimationFrame(() => { if (main) main.scrollTop += main.scrollHeight - h }) } catch { setErr(t('agents.down')) }
  }
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); say() } }

  return (
    <>
      <div className="as-msgs" role="log" aria-label={t('assistant.conversation')} ref={box}>
        {older && <Button variant="ghost" className="ag-older" onClick={before}>{t('agents.older')}</Button>}
        {items === null && <><Skeleton height={48} /><Skeleton height={96} /></>}
        {items?.length === 0 && !mine.length && !busy && <p className="as-hint">{t(s.alive ? 'agents.begin' : 'agents.empty')}</p>}
        {bits.map((b, i) => b.as === 'work'
          ? <details key={b.k} className="ag-work"><summary>{busy && i === bits.length - 1 ? stepLine(b.steps[b.steps.length - 1]) : t('agents.steps', { count: b.steps.length })}</summary><ol>{b.steps.map((x, n) => <li key={n}>{stepLine(x)}</li>)}</ol></details>
          : <div key={b.k} className={`as-msg as-msg--${b.as === 'me' ? 'user' : 'assistant'}`}><div className="as-msg-col">{b.as === 'me' ? <div className="as-bubble">{b.text}</div> : b.as === 'agent' ? <Md>{b.text}</Md> : <p className="as-hint" data-bad={b.as === 'error' || undefined}>{b.text}</p>}</div></div>)}
        {mine.map(x => <div key={x.at} className="as-msg as-msg--user"><div className="as-msg-col"><div className="as-bubble">{x.text}</div></div></div>)}
        {writing && <div className="as-msg as-msg--assistant"><div className="as-msg-col"><Md>{writing}</Md></div></div>}
        {asks[0] ? <Asking key={asks[0].id} p={asks[0]} reply={reply(asks[0].id)} /> : busy && !writing && <div className="as-typing" role="status"><span className="as-dots" aria-hidden="true"><i /><i /><i /></span><span>{t('agents.is_busy')}</span></div>}
      </div>
      <div className="as-composer">
        {(err || st?.stall || st?.err) && <p className="mu-pw-err ag-err" role="alert">{err || t('agents.stuck')}</p>}
        {s.alive ? <div className="as-field">
          <div className="as-field-box"><textarea ref={field} className="as-input" rows={Math.min(6, text.split('\n').length)} value={text} placeholder={t('agents.say')} aria-label={t('agents.say')} onChange={e => setText(e.target.value)} onKeyDown={onKey} /></div>
          {busy && s.structured && !text.trim() ? <IconButton icon="pause" label={t('agents.stop')} variant="solid" className="as-send" onClick={stop} /> : <IconButton icon="send" label={t('agents.send')} variant="solid" className="as-send" disabled={!text.trim()} onClick={say} />}
        </div> : <p className="as-hint" role="status">{t('agents.gone')}</p>}
      </div>
    </>
  )
}
