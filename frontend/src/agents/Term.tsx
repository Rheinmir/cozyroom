import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useThemeName } from '../ui'
import { lineTo } from './api'

type Xterm = { open(e: HTMLElement): void; write(d: string | Uint8Array): void; onData(f: (d: string) => void): void; loadAddon(a: unknown): void; dispose(): void; focus(): void; reset(): void; cols: number; rows: number; options: { theme?: object } }
declare global { interface Window { Terminal?: new (o: object) => Xterm; FitAddon?: { FitAddon: new () => { fit(): void } } } }

// xterm.js (MIT), 290 kB: only fetched when a command line is opened
let kit: Promise<void> | null = null
const script = (src: string) => new Promise<void>((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = () => ok(); s.onerror = () => no(new Error(src)); document.head.append(s) })
const load = () => kit ??= (async () => {
  const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/vendor/xterm/xterm.css'; document.head.append(l)
  await script('/vendor/xterm/xterm.js'); await script('/vendor/xterm/addon-fit.js')
})().catch(e => { kit = null; throw e })

/** The colours of the look in use; the sixteen of the command line stay near their usual ones and are made readable by the terminal itself. */
const dress = (el: HTMLElement) => {
  const c = getComputedStyle(el), v = (n: string) => { const p = document.createElement('i'); p.style.color = `var(${n})`; el.append(p); const x = getComputedStyle(p).color; p.remove(); return x }
  const ink = v('--c-ink')
  return { background: c.backgroundColor, foreground: ink, cursor: ink, cursorAccent: c.backgroundColor, selectionBackground: 'rgba(128,128,128,.4)' }
}
const KEYS: [string, string][] = [['Esc', '\x1b'], ['Tab', '\t'], ['Ctrl C', '\x03'], ['↑', '\x1b[A'], ['↓', '\x1b[B'], ['←', '\x1b[D'], ['→', '\x1b[C']]

/** The command line of one session. The line comes back by itself after a break and shows what stood there. */
export default function Term({ m, s, gone }: { m: string; s: string; gone: boolean }) {
  const { t } = useTranslation(), box = useRef<HTMLDivElement>(null), term = useRef<Xterm | null>(null), send = useRef<(d: string) => void>(() => {}), [state, setState] = useState<'wait' | 'on' | 'off' | 'none'>('wait'), look = useThemeName()
  useEffect(() => {
    let dead = false, ws: WebSocket | null = null, again = 0, x: Xterm | null = null, seen: ResizeObserver | null = null
    load().then(async () => {
      if (dead || !box.current) return
      const mono = getComputedStyle(box.current).fontFamily
      await document.fonts?.load(`13px ${mono}`).catch(() => {})
      if (dead || !box.current) return
      x = term.current = new window.Terminal!({ fontFamily: mono, fontSize: 13, lineHeight: 1.25, cursorBlink: false, scrollback: 5000, minimumContrastRatio: 4.5, theme: dress(box.current) })
      const fit = new window.FitAddon!.FitAddon(); x.loadAddon(fit); x.open(box.current)
      const say = (o: object) => { if (ws?.readyState === 1) ws.send(JSON.stringify(o)) }
      const size = () => { if (!x || !box.current?.clientWidth) return; fit.fit(); say({ type: 'resize', cols: x.cols, rows: x.rows }) }
      send.current = data => say({ type: 'input', data }); x.onData(send.current)
      seen = new ResizeObserver(size); seen.observe(box.current)
      const go = () => {
        ws = lineTo(`/term?m=${m}&s=${s}`); ws.binaryType = 'arraybuffer'
        ws.onopen = () => { x!.reset(); size(); setState('on') }
        ws.onmessage = e => { if (typeof e.data !== 'string') x!.write(new Uint8Array(e.data)) }
        ws.onclose = () => { if (!dead) { setState('off'); again = window.setTimeout(go, 2500) } }
      }
      go(); if (matchMedia('(pointer: fine)').matches) x.focus()
    }, () => setState('none'))
    return () => { dead = true; clearTimeout(again); seen?.disconnect(); ws?.close(); x?.dispose(); term.current = null }
  }, [m, s])
  useEffect(() => { requestAnimationFrame(() => { if (term.current && box.current) term.current.options.theme = dress(box.current) }) }, [look])
  const note = gone ? 'term_gone' : state === 'none' ? 'term_none' : state === 'off' ? 'term_off' : ''
  return (
    <div className="ag-term">
      <div ref={box} className="ag-screen" data-state={state} />
      {note && <p className="as-hint" role="status">{t(`agents.${note}`)}</p>}
      {/* a phone has no such keys; the press must not take the focus from the terminal, or its keyboard closes */}
      <div className="ag-keys" role="group" aria-label={t('agents.keys')}>{KEYS.map(([n, d]) => <button key={n} type="button" onPointerDown={e => e.preventDefault()} onClick={() => send.current(d)}>{n}</button>)}</div>
    </div>
  )
}
