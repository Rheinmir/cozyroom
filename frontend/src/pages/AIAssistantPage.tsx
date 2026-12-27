import { useState, useRef, useEffect, useCallback, useSyncExternalStore, type ChangeEvent, type KeyboardEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { useLocation, useNavigate } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { usePlayer } from '../PlayerContext'
import { useBgSounds } from '../BgSoundsContext'
import { useDialogs } from '../DialogContext'
import type { RepeatMode, ShuffleMode } from '../PlayerContext'
import type { Track } from '../types'
import { MCP_TOOLS } from '../data/mcpTools'
import { ROUTES } from '../routes'
import { API } from '../endpoints'
import { Button, EmptyState, IconButton, Menu, MenuItem, PageHeader, Sheet, Skeleton } from '../ui'
import { providerLogo } from './assistant/providerLogo'
import { AiTable, MediaCard, ReactionBar, type Action } from './assistant/parts'
import './AIAssistantPage.css'

type Role = 'user' | 'assistant'

interface Message {
  id: number
  role: Role
  text: string
  actions?: Action[]
  model?: string
  provider?: string
  tokensIn?: number
  tokensOut?: number
  logId?: string
}

interface ChatTurn {
  role: Role
  content: string
}

interface MemoryFact {
  key: string
  value: string
  updated_at: string
}

interface SessionEntry {
  session_id: string
  preview: string
  last_at: string
  turns: number
}

let msgSeq = 0

const MD_COMPONENTS = {
  table: ({ node }: any) => <AiTable node={node} />,
  // links in an answer open beside the app (an installed PWA would otherwise leave the chat)
  a: ({ node: _n, ...p }: any) => <a {...p} target="_blank" rel="noopener noreferrer" />,
}

// crypto.randomUUID exists only in secure contexts (HTTPS/localhost); fall back
// so plain-HTTP access doesn't crash the whole AI page. (Mirrors PlayerContext.)
function safeUUID(): string {
  try { return crypto.randomUUID() } catch { return `${Date.now()}-${Math.random().toString(36).slice(2)}` }
}

// Wide desktop: the chat history is a column beside the chat; narrower screens open it in a sheet.
const WIDE = typeof window !== 'undefined' ? window.matchMedia('(min-width: 1180px)') : null
export const useWide = () => useSyncExternalStore(f => { WIDE?.addEventListener('change', f); return () => WIDE?.removeEventListener('change', f) }, () => !!WIDE?.matches, () => false)

/** The music assistant. On its own it is a whole page; `bare`: one session beside the list of Agents, which has the side then. `foot` stands under the title. */
export default function AIAssistantPage({ bare, foot, onBack }: { bare?: boolean; foot?: ReactNode; onBack?: () => void } = {}) {
  const { t } = useTranslation()
  const player = usePlayer()
  const bgSounds = useBgSounds()
  const dialogs = useDialogs()
  const location = useLocation()
  const navigate = useNavigate()
  const wide = useWide() && !bare
  const [messages, setMessages] = useState<Message[]>([
    { id: msgSeq++, role: 'assistant', text: t('ai.greeting') },
  ])
  // a prompt handed over by the Tools page (router state) starts in the field
  const [input, setInput] = useState((location.state as any)?.prompt ?? '')
  const [model, setModel] = useState('')
  const [loading, setLoading] = useState(false)
  const [statusText, setStatusText] = useState('')
  const [history, setHistory] = useState<ChatTurn[]>([])
  const [memoryOpen, setMemoryOpen] = useState(false)
  const [facts, setFacts] = useState<MemoryFact[]>([])
  const [memoryLoading, setMemoryLoading] = useState(false)
  const [sessions, setSessions] = useState<SessionEntry[]>([])
  const [sessionsLoading, setSessionsLoading] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [optionsOpen, setOptionsOpen] = useState(false)
  const sessionIdRef = useRef<string>(safeUUID())
  const [currentSessionId, setCurrentSessionId] = useState(sessionIdRef.current)
  const pageRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const importRef = useRef<HTMLInputElement>(null)
  const lastUserTextRef = useRef<string>('')
  const [slashSuggestions, setSlashSuggestions] = useState<typeof MCP_TOOLS>([])
  const [slashIdx, setSlashIdx] = useState(0)
  const [multiline, setMultiline] = useState(false)

  // keep the newest message in view (the page scrolls inside the app's <main>)
  useEffect(() => {
    const main = pageRef.current?.closest('.app-main')
    if (main && main.scrollHeight > main.clientHeight) main.scrollTo({ top: main.scrollHeight, behavior: 'smooth' })
  }, [messages, loading])

  const loadMemory = useCallback(async () => {
    setMemoryLoading(true)
    try {
      const res = await fetch(`${API}/ai/memory`)
      if (res.ok) {
        const data = await res.json()
        setFacts(data.facts || [])
      }
    } finally {
      setMemoryLoading(false)
    }
  }, [])

  useEffect(() => {
    if (memoryOpen) loadMemory()
  }, [memoryOpen, loadMemory])

  const loadSessions = useCallback(async () => {
    setSessionsLoading(true)
    try {
      const res = await fetch(`${API}/ai/sessions`)
      if (res.ok) {
        const data = await res.json()
        setSessions(data.sessions || [])
      }
    } finally {
      setSessionsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadSessions()
  }, [loadSessions])

  const deleteFact = async (key: string) => {
    await fetch(`${API}/ai/memory/${encodeURIComponent(key)}`, { method: 'DELETE' })
    setFacts(prev => prev.filter(f => f.key !== key))
  }

  const exportMemory = () => {
    const json = JSON.stringify({ facts: facts.map(f => ({ key: f.key, value: f.value })) }, null, 2)
    const blob = new Blob([json], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'agent-memory.json'
    a.click()
    URL.revokeObjectURL(url)
  }

  const clearMemory = async () => {
    const ok = await dialogs.confirm({
      title: t('assistant.clear_memory_q'),
      message: t('assistant.clear_memory_msg', { n: facts.length }),
      confirmLabel: t('assistant.clear_all'),
      danger: true,
    })
    if (!ok) return
    await fetch(`${API}/ai/memory`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: '{"facts":[]}' })
    setFacts([])
  }

  const focusInput = () => setTimeout(() => inputRef.current?.focus(), 100)

  const restoreSession = async (sessionId: string) => {
    const res = await fetch(`${API}/ai/sessions/${sessionId}/messages`)
    if (!res.ok) return
    const data = await res.json()
    const msgs: typeof data.messages = data.messages || []
    if (msgs.length === 0) return
    const restored: Message[] = [{ id: msgSeq++, role: 'assistant', text: t('ai.greeting') }]
    const hist: ChatTurn[] = []
    for (const m of msgs) {
      const actions: Action[] = (() => { try { const r = JSON.parse(m.actions); return Array.isArray(r) ? r : [] } catch { return [] } })()
      restored.push({ id: msgSeq++, role: 'user', text: m.user_msg })
      restored.push({ id: msgSeq++, role: 'assistant', text: m.ai_msg, actions, model: m.model, provider: m.provider, tokensIn: m.tokens_in, tokensOut: m.tokens_out })
      hist.push({ role: 'user', content: m.user_msg })
      hist.push({ role: 'assistant', content: m.ai_msg })
    }
    setMessages(restored)
    setHistory(hist)
    sessionIdRef.current = sessionId  // continue appending to same session
    setCurrentSessionId(sessionId)
    setHistoryOpen(false)
    focusInput()
  }

  const startNewChat = () => {
    setMessages([{ id: msgSeq++, role: 'assistant', text: t('ai.greeting') }])
    setHistory([])
    setInput('')
    sessionIdRef.current = safeUUID()
    setCurrentSessionId(sessionIdRef.current)
    setHistoryOpen(false)
    focusInput()
  }

  const importMemory = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    try {
      const text = await file.text()
      const data = JSON.parse(text)
      const res = await fetch(`${API}/ai/memory`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })
      if (res.ok) loadMemory()
    } catch {}
    if (importRef.current) importRef.current.value = ''
  }

  // MCP tool results the server hands back as "frontend actions": play music, change modes, ambient sounds
  const executeAction = (action: Action) => {
    if (action.type === 'play_track' && action.id) {
      const tr: Track = {
        id: action.id,
        album_id: action.album_id || '',
        title: action.title || action.id,
        track_num: 0,
        duration_s: action.duration_s || 0,
        artist_name: action.artist || '',
      }
      player.setShuffleMode('smart')
      player.play(tr, [tr])
    } else if (action.type === 'download_youtube' && action.id) {
      fetch(`${API}/youtube/download`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: action.id, title: action.title || '', artist: action.artist || '' }),
      }).catch(() => {})
    } else if (action.type === 'set_shuffle_mode' && action.mode) {
      player.setShuffleMode(action.mode as ShuffleMode)
    } else if (action.type === 'set_repeat' && action.mode) {
      player.setRepeat(action.mode as RepeatMode)
    } else if (action.type === 'next_track') {
      player.next()
    } else if (action.type === 'prev_track') {
      player.prev()
    } else if (action.type === 'toggle_play') {
      player.toggle()
    } else if (action.type === 'play_queue' && action.tracks && action.tracks.length > 0) {
      player.play(action.tracks[0], action.tracks)
    } else if (action.type === 'play_ambient_sound' && action.name) {
      bgSounds.setActive(action.name)
      if (typeof action.volume === 'number') bgSounds.setVolume(action.volume)
    } else if (action.type === 'stop_ambient_sound') {
      bgSounds.setActive(null)
    }
  }

  const retry = () => {
    const text = lastUserTextRef.current
    if (!text || loading) return
    setMessages(prev => prev.filter(m => !(m.role === 'assistant' && m.text.startsWith('⚠️'))))
    sendMessage(text)
  }

  const send = () => {
    const text = input.trim()
    if (!text || loading) return
    setInput('')
    setMultiline(false)
    setSlashSuggestions([])
    sendMessage(text)
  }

  const sendMessage = async (text: string, attempt = 1) => {
    if (!text || loading) return
    lastUserTextRef.current = text

    if (attempt === 1) {
      const userMsg: Message = { id: msgSeq++, role: 'user', text }
      setMessages(prev => [...prev, userMsg])
    }
    setLoading(true)
    setStatusText(attempt > 1 ? t('assistant.retrying', { n: attempt - 1 }) : '')

    const MAX_RETRIES = 1

    try {
      const res = await fetch(`${API}/ai/chat/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history,
          model,
          session_id: sessionIdRef.current,
          now_playing: player.track ? { id: player.track.id, title: player.track.title, artist: player.track.artist_name || '' } : undefined,
        }),
      })
      if (!res.ok || !res.body) {
        const err = await res.text()
        if (attempt <= MAX_RETRIES) {
          setLoading(false)
          await new Promise(r => setTimeout(r, 2000))
          return sendMessage(text, attempt + 1)
        }
        setMessages(prev => [...prev, { id: msgSeq++, role: 'assistant', text: `⚠️ ${err}` }])
        return
      }

      const reader = res.body.getReader()
      const dec = new TextDecoder()
      let buf = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buf += dec.decode(value, { stream: true })
        const lines = buf.split('\n')
        buf = lines.pop() ?? ''
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          try {
            const ev = JSON.parse(line.slice(6))
            if (ev.status) {
              setStatusText(ev.status)
            } else if (ev.error) {
              setMessages(prev => [...prev, { id: msgSeq++, role: 'assistant', text: `⚠️ ${ev.error}` }])
              return
            } else if (ev.text !== undefined) {
              const actions: Action[] = ev.actions || []
              setMessages(prev => [...prev, {
                id: msgSeq++,
                role: 'assistant',
                text: ev.text || t('assistant.done'),
                actions,
                model: ev.model || '',
                provider: ev.provider || '',
                tokensIn: ev.tokens_in || 0,
                tokensOut: ev.tokens_out || 0,
                logId: ev.log_id || undefined,
              }])
              actions.forEach(executeAction)
              setHistory(prev => [
                ...prev,
                { role: 'user', content: text },
                { role: 'assistant', content: ev.text || '' },
              ])
              if (memoryOpen) loadMemory()
            }
          } catch {}
        }
      }
    } catch (e: any) {
      if (attempt <= MAX_RETRIES) {
        setLoading(false)
        setStatusText(t('assistant.reconnecting'))
        await new Promise(r => setTimeout(r, 2000))
        return sendMessage(text, attempt + 1)
      }
      setMessages(prev => [...prev, { id: msgSeq++, role: 'assistant', text: `⚠️ ${e.message}` }])
    } finally {
      setLoading(false)
      setStatusText('')
      inputRef.current?.focus()
    }
  }

  const pickSlash = (i: number) => {
    const tool = slashSuggestions[i]
    if (!tool) return
    setInput(tool.prompt)
    setSlashSuggestions([])
    inputRef.current?.focus()
  }

  const onInput = (v: string) => {
    setInput(v)
    const slashMatch = v.match(/^\/(\S*)$/)
    if (slashMatch) {
      const q = slashMatch[1].toLowerCase()
      setSlashSuggestions(MCP_TOOLS.filter(x => x.name.includes(q) || x.description.toLowerCase().includes(q)).slice(0, 8))
      setSlashIdx(0)
    } else {
      setSlashSuggestions([])
    }
  }

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (slashSuggestions.length > 0) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setSlashIdx(i => Math.min(i + 1, slashSuggestions.length - 1)); return }
      if (e.key === 'ArrowUp') { e.preventDefault(); setSlashIdx(i => Math.max(i - 1, 0)); return }
      if (e.key === 'Tab' || e.key === 'Enter') { e.preventDefault(); pickSlash(slashIdx); return }
      if (e.key === 'Escape') { setSlashSuggestions([]); return }
    }
    if (e.key === 'Enter' && e.shiftKey) { setMultiline(true); return }
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() }
  }

  // the rest of "/tool_name" after what is typed, shown faintly in the field (Tab completes it)
  const ghost = (() => {
    const top = slashSuggestions[slashIdx]
    if (!top) return ''
    const full = '/' + top.name
    return full.startsWith(input) ? full.slice(input.length) : ''
  })()

  const historyList = (
    <div className="as-hist">
      <Button variant="solid" icon="plus" block onClick={startNewChat}>{t('assistant.new_chat')}</Button>
      <h2 className="ui-eyebrow as-hist-h">{t('assistant.history')}</h2>
      {sessionsLoading ? (
        <div className="as-hist-sk" aria-hidden="true">{[0, 1, 2, 3].map(i => <Skeleton key={i} height={44} />)}</div>
      ) : sessions.length === 0 ? (
        <p className="as-hint">{t('assistant.no_history')}</p>
      ) : (
        <ul className="as-hist-list">
          {sessions.map(s => (
            <li key={s.session_id}>
              <button
                type="button" className="as-hist-item" aria-current={s.session_id === currentSessionId || undefined}
                onClick={() => restoreSession(s.session_id)}
              >
                <span className="as-hist-title">{(s.preview || '').slice(0, 80) || '…'}</span>
                <span className="as-hist-meta u-num">{(s.last_at || '').slice(5, 16)} · {t('assistant.turns', { count: s.turns })}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )

  return (
    <div className={bare ? 'as-bare' : wide ? 'as-page as-page--wide' : 'as-page'} ref={pageRef}>
      {wide && <aside className="as-side" aria-label={t('assistant.history')}>{historyList}</aside>}
      <div className="as-chat">
        <PageHeader
          title={t(bare || onBack ? 'agents.music' : 'shell.ai')}
          onBack={onBack}
          sub={model ? t('assistant.model_is', { model }) : t('assistant.model_auto')}
          actions={<>
            {!wide && <IconButton icon="history" label={t('assistant.history')} variant="soft" onClick={() => setHistoryOpen(true)} />}
            {!wide && <IconButton icon="plus" label={t('assistant.new_chat')} variant="soft" onClick={startNewChat} />}
            <IconButton icon="settings" label={t('assistant.options')} variant="soft" onClick={() => setOptionsOpen(true)} />
          </>}
        />
        {foot}

        <div className="as-msgs" role="log" aria-live="polite" aria-label={t('assistant.conversation')}>
          {messages.map(msg => (
            <div key={msg.id} className={`as-msg as-msg--${msg.role}`}>
              {msg.role === 'assistant' && <span className="as-avatar">{providerLogo(msg.provider, msg.model)}</span>}
              <div className="as-msg-col">
                {msg.role === 'assistant' && msg.model && (
                  <div className="as-meta">
                    {msg.provider && <span className="as-meta-prov">{msg.provider}</span>}
                    <span className="as-meta-model">{msg.model}</span>
                    {(msg.tokensIn || msg.tokensOut) ? (
                      <span className="u-num" title={t('assistant.tokens')}>↑{msg.tokensIn?.toLocaleString()} ↓{msg.tokensOut?.toLocaleString()}</span>
                    ) : null}
                  </div>
                )}
                <div className={msg.role === 'user' ? 'as-bubble' : msg.text.startsWith('⚠️') ? 'as-md as-md--err' : 'as-md'}>
                  {msg.role === 'assistant'
                    ? <ReactMarkdown remarkPlugins={[remarkGfm]} components={MD_COMPONENTS}>{msg.text}</ReactMarkdown>
                    : msg.text}
                </div>
                {msg.actions && msg.actions.some(a => a.type === 'play_track') && (
                  <div className="as-cards">
                    {msg.actions.map((a, i) => a.type === 'play_track' ? (
                      <MediaCard key={i} action={a} onPlay={() => executeAction(a)} onNext={() => player.next()} onPrev={() => player.prev()} />
                    ) : null)}
                  </div>
                )}
                {msg.role === 'assistant' && msg.text.startsWith('⚠️') && lastUserTextRef.current && (
                  <Button variant="soft" icon="refresh" className="as-retry" onClick={retry} disabled={loading}>{t('assistant.retry')}</Button>
                )}
                {msg.role === 'assistant' && msg.logId && <ReactionBar logId={msg.logId} />}
              </div>
            </div>
          ))}
          {loading && (
            <div className="as-msg as-msg--assistant">
              <span className="as-avatar">{providerLogo(model ? undefined : 'deepseek', model || undefined)}</span>
              <div className="as-msg-col">
                <div className="as-typing" role="status">
                  <span className="as-dots" aria-hidden="true"><i /><i /><i /></span>
                  <span>{statusText || t('assistant.thinking')}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="as-composer">
          {slashSuggestions.length > 0 && (
            <ul className="as-slash" role="listbox" id="as-slash" aria-label={t('assistant.tools_list')}>
              {slashSuggestions.map((tool, i) => (
                <li
                  key={tool.name} id={`as-slash-${i}`} role="option" aria-selected={i === slashIdx}
                  className={i === slashIdx ? 'as-slash-item is-on' : 'as-slash-item'}
                  onMouseDown={e => { e.preventDefault(); pickSlash(i) }}
                >
                  <span className="as-slash-name">/{tool.name}</span>
                  <span className="as-slash-desc">{tool.description}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="as-field">
            <div className="as-field-box">
              {ghost && (
                <div className="as-ghost" aria-hidden="true">
                  <span className="as-ghost-typed">{input}</span><span className="as-ghost-rest">{ghost}</span><kbd className="as-ghost-key">{t('assistant.tab_key')}</kbd>
                </div>
              )}
              <textarea
                ref={inputRef}
                className="as-input"
                rows={multiline ? 3 : 1}
                placeholder={t('ai.placeholder')}
                aria-label={t('assistant.message')}
                value={input}
                aria-controls={slashSuggestions.length > 0 ? 'as-slash' : undefined}
                aria-activedescendant={slashSuggestions.length > 0 ? `as-slash-${slashIdx}` : undefined}
                aria-autocomplete="list"
                onChange={e => onInput(e.target.value)}
                onKeyDown={onKeyDown}
                disabled={loading}
              />
            </div>
            <IconButton icon="send" label={t('ai.send')} variant="solid" className="as-send" onClick={send} disabled={loading || !input.trim()} />
          </div>
        </div>
      </div>

      {!wide && (
        <Sheet open={historyOpen} onClose={() => setHistoryOpen(false)} label={t('assistant.history')} cancelLabel={t('ui.close')}>
          {historyList}
        </Sheet>
      )}

      <Sheet open={optionsOpen} onClose={() => setOptionsOpen(false)} label={t('assistant.options')} cancelLabel={t('ui.close')}>
        <h2 className="as-sheet-h as-opts-h">{t('assistant.options')}</h2>
        <Menu label={t('assistant.options')}>
          <MenuItem icon="sparkle" onSelect={() => { setOptionsOpen(false); setMemoryOpen(true) }}>
            {t('assistant.memory')}{facts.length > 0 ? ` · ${facts.length}` : ''}
          </MenuItem>
          <MenuItem icon="tools" onSelect={() => { setOptionsOpen(false); navigate(ROUTES.tools) }}>{t('shell.tools')}</MenuItem>
          <MenuItem icon="stats" onSelect={() => { setOptionsOpen(false); navigate(ROUTES.aiStats) }}>{t('shell.ai_stats')}</MenuItem>
        </Menu>
        <div className="as-opts">
          <label className="as-lab">
            <span>{t('assistant.model')}</span>
            <input className="as-text" value={model} placeholder={t('ai.model_placeholder')} disabled={loading} onChange={e => setModel(e.target.value)} />
          </label>
        </div>
      </Sheet>

      <Sheet open={memoryOpen} onClose={() => setMemoryOpen(false)} label={t('assistant.memory')} cancelLabel={t('ui.close')} className="as-mem-sheet">
        <div className="as-mem">
          <h2 className="as-sheet-h">{t('assistant.memory')}</h2>
          <p className="as-hint">{t('assistant.memory_hint')}</p>
          <div className="as-mem-tools">
            <Button variant="soft" icon="download" onClick={exportMemory} disabled={!facts.length}>{t('assistant.export')}</Button>
            <Button variant="soft" icon="plus" onClick={() => importRef.current?.click()}>{t('assistant.import')}</Button>
            <input ref={importRef} type="file" accept=".json" hidden onChange={importMemory} />
            <Button variant="ghost" icon="trash" className="as-danger" onClick={clearMemory} disabled={!facts.length}>{t('assistant.clear_all')}</Button>
          </div>
          {memoryLoading ? (
            <div className="as-hist-sk" aria-hidden="true">{[0, 1, 2].map(i => <Skeleton key={i} height={52} />)}</div>
          ) : facts.length === 0 ? (
            <EmptyState icon="sparkle" title={t('assistant.memory_empty')}>{t('assistant.memory_empty_hint')}</EmptyState>
          ) : (
            <ul className="as-facts">
              {facts.map(f => (
                <li key={f.key} className="as-fact">
                  <span className="as-fact-txt">
                    <span className="as-fact-k">{f.key}</span>
                    <span className="as-fact-v">{f.value}</span>
                  </span>
                  <IconButton icon="trash" label={t('assistant.forget', { key: f.key })} onClick={() => deleteFact(f.key)} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </Sheet>
    </div>
  )
}

