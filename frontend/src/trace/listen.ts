// Watching a song while it is heard (Theo dấu, "Theo dõi khi nghe nhạc"). Off until somebody switches it on, on that device
// only, and it switches itself off after an hour. While it is on, this device writes down every second what its player really
// did: where the song is, how much of it lies ready, how loud the sound is, and every time the sound broke off, with the cause.
// It only looks: nothing of the player changes, nothing waits for it, and nothing here may throw.
import { deviceId, traceKey } from './send.ts'

export type Row = [s: number, pos: number, ahead: number, ready: number, lag: number, loud: number]   // loud: 0–100, -1 = this browser does not let us hear
export type Note = { s: number; do: string; on?: string; n?: number; say?: string }
export type Cause = 'net' | 'busy' | 'song' | 'other' | 'start'

const TICK = 250, SEND = 10_000, LASTS = 3_600_000
const KEY = 'cozyroom_listen'      // until when it is on, ms
export const CUT_MS = 120          // a shorter hole is within what the clock of a player can tell
const START_MS = 1500              // a song pressed must sound by then
const HOLE_MS = 30                 // silence in the middle of a loud passage

/** Seconds of the song that lie ready after the place now heard. */
export function reserve(el: { currentTime: number; duration: number; buffered: TimeRanges }): number {
  const { buffered: b, currentTime: t } = el
  for (let i = 0; i < b.length; i++) if (b.start(i) <= t + .1 && b.end(i) >= t) return b.end(i) >= el.duration - .5 ? Infinity : b.end(i) - t
  return 0
}

// ── did the sound break off? ─────────────────────────────────────────────────────────────────────────
export type Look = { now: number; pos: number; rate: number; on: boolean; ready: number; ahead: number; lag: number }
type Hold = { now: number; pos: number; going: boolean; from: number; miss: number; cause: Cause }
export const fresh = (): Hold => ({ now: 0, pos: 0, going: false, from: 0, miss: 0, cause: 'other' })
/** The song must move on as fast as the clock. Where it falls behind, no new sound came out. Gives the hole once it is over. */
export function step(h: Hold, l: Look): { from: number; ms: number; cause: Cause } | null {
  const dt = l.now - h.now, went = (l.pos - h.pos) * 1000 / (l.rate || 1), before = h.now
  h.now = l.now; h.pos = l.pos
  if (!l.on || dt > 5000 || went < 0 || went > dt + 600) { h.going = false; h.miss = 0; return null }   // paused, asleep, or somebody moved the song
  if (!h.going) { h.going = went > 0; return null }                                                     // until it sounds it is the wait for the song, not a hole in it
  const miss = dt - went
  if (miss >= 60) {
    if (!h.miss) { h.from = before; h.cause = l.ready < 3 || l.ahead < .5 ? 'net' : l.lag > 150 ? 'busy' : 'other' }
    h.miss += miss
    return null
  }
  const out = h.miss >= CUT_MS ? { from: h.from, ms: Math.round(h.miss), cause: h.cause } : null
  h.miss = 0
  return out
}

/** Silence between two loud moments, in ms: the player went on and still nothing was heard. `run` carries it over from one piece to the next. */
export function holes(x: Float32Array, rate: number, run: { quiet: number; loud: boolean }): { peak: number; ms: number[] } {
  const ms: number[] = [], back = Math.round(rate * .004); let peak = 0
  for (let i = 0; i < x.length; i++) {
    const a = Math.abs(x[i]); if (a > peak) peak = a
    if (a < 1e-5) { if (!run.quiet) { run.loud = false; for (let j = Math.max(0, i - back); j < i; j++) if (Math.abs(x[j]) > .02) run.loud = true } run.quiet++; continue }
    if (run.quiet) {
      const long = run.quiet / rate * 1000
      if (run.loud && long >= HOLE_MS && long < 3000) { let hard = false; for (let j = i; j < Math.min(x.length, i + back); j++) if (Math.abs(x[j]) > .02) hard = true; if (hard) ms.push(Math.round(long)) }
      run.quiet = 0
    }
  }
  return { peak, ms }
}

// ── the switch ───────────────────────────────────────────────────────────────────────────────────────
const until = () => { try { return Number(localStorage.getItem(KEY)) || 0 } catch { return 0 } }
export const listening = () => until() > Date.now()
let told: (() => void)[] = []
export const onListen = (f: () => void) => { told.push(f); return () => { told = told.filter(x => x !== f) } }
export function setListening(on: boolean) {
  try { if (on) localStorage.setItem(KEY, String(Date.now() + LASTS)); else localStorage.removeItem(KEY) } catch { /* private mode */ }
  if (on) begin(); else end()
  told.forEach(f => f())
}

// ── writing it down ──────────────────────────────────────────────────────────────────────────────────
type Song = { id: string; title?: string } | null
let house: { all: HTMLAudioElement[]; active: () => HTMLAudioElement; song: () => Song } | null = null
let stop: (() => void) | null = null

/** The player shows which elements it speaks with. */
export function ears(all: HTMLAudioElement[], active: () => HTMLAudioElement, song: () => Song) {
  house = { all, active, song }
  if (listening()) begin()
  return () => { end(); house = null }
}
function end() { stop?.(); stop = null }

function begin() {
  if (stop || !house) return
  try { stop = watch(house) } catch { stop = null }
}

function watch({ all, active, song }: NonNullable<typeof house>): () => void {
  const id = Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('')
  const t0 = performance.now(), hold = fresh()
  let rows: Row[] = [], notes: Note[] = [], last = t0, lag = 0, silent = 0, second = -1, loud = -1, named = '', heard = false, off = false
  const at = (now = performance.now()) => Math.round((now - t0) / 100) / 10
  const note = (what: string, more: Partial<Note> = {}) => { notes.push({ s: at(), do: what, ...more }); if (notes.length > 200) notes = notes.slice(-200) }

  // what is heard: a copy of the sound, beside the way it takes to the speaker. Firefox would send the only one here, so it is left alone.
  type Tap = HTMLAudioElement & { captureStream?: () => MediaStream }
  let ctx: AudioContext | null = null, ear: AnalyserNode | null = null, wire: MediaStreamAudioSourceNode | null = null, wired: HTMLAudioElement | null = null, seen = 0
  const run = { quiet: 0, loud: false }, wave = new Float32Array(32768)
  const unplug = () => { wire?.disconnect(); wire = null; wired = null; run.quiet = 0 }
  const plug = (el: Tap) => {
    unplug()
    if (!el.captureStream) return
    try {
      const s = el.captureStream()
      if (!s.getAudioTracks().length) return
      ctx ??= new AudioContext({ latencyHint: 'playback' })
      ctx.resume().catch(() => {})
      if (!ear) { ear = ctx.createAnalyser(); ear.fftSize = wave.length }
      wire = ctx.createMediaStreamSource(s); wire.connect(ear); wired = el; seen = ctx.currentTime
    } catch { unplug() }
  }
  const hear = () => {
    if (!ctx || !ear || !wire || ctx.state !== 'running') return
    const n = Math.min(wave.length, Math.round((ctx.currentTime - seen) * ctx.sampleRate)); seen = ctx.currentTime
    if (n <= 0) return
    ear.getFloatTimeDomainData(wave)
    const { peak, ms } = holes(wave.subarray(wave.length - n), ctx.sampleRate, run)
    loud = Math.max(loud, Math.round(Math.sqrt(Math.min(1, peak)) * 100))
    for (const m of ms) note('cut', { n: m, on: 'song' })
  }

  const EVENTS: Record<string, string> = { play: 'press', playing: 'sound', waiting: 'wait', stalled: 'stall', pause: 'pause', ended: 'end', seeking: 'seek', loadstart: 'load', error: 'error' }
  const on = (e: Event) => {
    const el = e.target as Tap, mine = el === active()
    if (!mine) { if (e.type === 'loadstart' && el.currentSrc) note('ahead'); return }   // the next song begins to load
    if (e.type === 'playing') {
      const s = song(), name = s && !s.id.startsWith('yt:') ? s.id : 'yt'
      if (s && name + s.title !== named) { named = name + s.title; note('song', { on: name, say: s.title?.slice(0, 80) }) }
      plug(el)
    }
    if (e.type === 'seeking' || e.type === 'loadstart') { hold.going = false; hold.miss = 0; run.quiet = 0 }
    note(EVENTS[e.type], e.type === 'error' ? { n: el.error?.code ?? 0 } : e.type === 'waiting' ? { n: Math.round(Math.min(999, reserve(el)) * 1000) } : {})
  }
  for (const el of all) for (const k of Object.keys(EVENTS)) el.addEventListener(k, on)
  const seenOrNot = () => note(document.visibilityState === 'hidden' ? 'away' : 'back')
  document.addEventListener('visibilitychange', seenOrNot)
  if (!active().paused) { on({ type: 'playing', target: active() } as unknown as Event) }

  const tick = () => {
    if (!listening()) { setListening(false); return }
    const now = performance.now(), el = active(), late = Math.max(0, now - last - TICK); last = now
    const slow = document.visibilityState === 'visible' ? late : 0, ahead = Math.min(999, reserve(el))
    lag = Math.max(lag, slow)
    if (wired && wired !== el) unplug()
    if (!el.paused) { heard = true; hear() }   // pressed and silent is worth writing down too
    const was = hold.going, cut = step(hold, { now, pos: el.currentTime, rate: el.playbackRate, on: !el.paused && !el.ended && !el.seeking, ready: el.readyState, ahead, lag: slow })
    if (el.paused || hold.going) {
      if (!was && hold.going && silent && now - silent >= START_MS) notes.push({ s: at(silent), do: 'cut', n: Math.round(now - silent), on: 'start' })
      silent = 0
    } else silent ||= now
    if (cut) { notes.push({ s: at(cut.from), do: 'cut', n: cut.ms, on: cut.cause }); run.quiet = 0 }
    const s = Math.floor((now - t0) / 1000)
    if (s !== second && !el.paused) { rows.push([s, Math.round(el.currentTime * 10) / 10, Math.round(ahead * 10) / 10, el.readyState, Math.round(lag), loud]); second = s; lag = 0; loud = -1 }
  }
  const send = () => {
    if (!heard || !rows.length && !notes.length) return
    const r = rows.slice(0, 200), n = notes.slice(0, 100)
    rows = rows.slice(r.length); notes = notes.slice(n.length)
    const body = JSON.stringify({ id, dev: deviceId(), look: document.documentElement.dataset.theme ?? '', ago: Math.round(performance.now() - t0), rows: r, notes: n })
    const back = () => { if (!off) { rows = [...r, ...rows].slice(-1200); notes = [...n, ...notes].slice(-200) } }
    fetch('/api/trace/listen', { method: 'POST', body, headers: { 'X-Trace-Key': traceKey() }, keepalive: true }).then(a => { if (a.status >= 500 || a.status === 429) back() }, back)
  }
  const beat = setInterval(() => { try { tick() } catch { /* it only looks */ } }, TICK), post = setInterval(send, SEND)
  addEventListener('pagehide', send)
  return () => {
    clearInterval(beat); clearInterval(post); send(); off = true; unplug(); ctx?.close().catch(() => {})
    removeEventListener('pagehide', send); document.removeEventListener('visibilitychange', seenOrNot)
    for (const el of all) for (const k of Object.keys(EVENTS)) el.removeEventListener(k, on)
  }
}
