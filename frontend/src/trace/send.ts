// What this device tells the trace service (trace/): a page opened, a song that sounds or stays silent, an error on the
// screen, a picture that is missing, a question nobody answered. Never what someone typed, read or wrote.
// Nothing in the app waits for this file, and nothing here may throw.
//
// Everything one tap sets off carries one id (header traceparent), so it can be followed from the finger to the database.

export type Mark = { t: number; id: string; do: 'page' | 'play' | 'crash' | 'image' | 'nothing'; on?: string; ms?: number; bad?: boolean; why?: string }

export const ONE_TAP = 5000      // what is asked this long after a tap belongs to it
const SEND_EVERY = 5000
export const MOST = 40           // marks in one letter; the service takes no more

const hex = (n: number) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, '0')).join('')

let tap = { id: '', t: -Infinity }
/** The id for what happens now: the one of the tap just made, or a new one. */
export function traceId(now = performance.now()): string {
  return tap.id && now - tap.t < ONE_TAP ? tap.id : hex(16)
}
export function tapped(now = performance.now()) { tap = { id: hex(16), t: now } }

/** The same id written the way the address of a song carries it. */
export const songId = () => traceId().replace(/^(.{8})(.{4})(.{4})(.{4})/, '$1-$2-$3-$4-')

/** An error worth telling: not a request the app itself dropped, not a browser that forbids sound before a tap, not the code of an extension. */
export function worth(e: { name?: string; message?: string; stack?: string } | null | undefined, file = ''): boolean {
  if (!e || /^(AbortError|NotAllowedError)$/.test(e.name ?? '')) return false
  const m = e.message ?? ''
  if (/ResizeObserver loop|^Script error|Failed to fetch|Load failed|NetworkError|The play\(\) request was interrupted/.test(m)) return false
  return !/(chrome|moz|safari-web)-extension:/.test(file + (e.stack ?? ''))
}

/** "GET /api/v1/ebooks" of an address of this site, '' for anything that is none of ours to tell. */
export function asked(url: string, method: string, here: string): string {
  try {
    const u = new URL(url, here)
    return u.origin === new URL(here).origin && /^\/(api|media|feeds|bao)\//.test(u.pathname) && !u.pathname.startsWith('/api/trace') ? `${method.toUpperCase()} ${u.pathname}` : ''
  } catch { return '' }
}

let box: Mark[] = []
let on = false
export const waiting = () => box
export function tell(m: Omit<Mark, 't' | 'id'> & { id?: string; t?: number }) {
  if (!on) return
  const last = box[box.length - 1]
  if (last && last.do === m.do && last.on === m.on && last.why === m.why && m.bad) return   // the same trouble again and again fills no box
  box.push({ t: Date.now(), ...m, id: m.id ?? traceId() })
  if (box.length > MOST) box = box.slice(-MOST)
}

/** The letter: how long ago instead of when, because the clock of a phone may be wrong. */
export const letter = (marks: Mark[], dev: string, now: number) =>
  JSON.stringify({ dev, marks: marks.map(({ t, ...m }) => ({ ago: Math.max(0, now - t), ...m, ms: Math.round(m.ms ?? 0), why: m.why?.slice(0, 300) })) })

// ── a song: from the tap until it sounds ─────────────────────────────────────────────────────────────
let song: { on: string; id: string; t: number; from: number } | null = null
export function songAsked(track: string, attempt: string) {
  songGone()
  song = { on: track, id: attempt.replace(/-/g, ''), t: Date.now(), from: performance.now() }
}
export function songSounds() {
  if (!song) return
  tell({ do: 'play', on: song.on, id: song.id, t: song.t, ms: performance.now() - song.from })
  song = null
}
/** `track`: a song that already sounded and broke off is a failure as well. */
export function songFailed(why: string, track?: string) {
  if (!song) { if (track) tell({ do: 'play', on: track, bad: true, why }); return }
  tell({ do: 'play', on: song.on, id: song.id, t: song.t, ms: performance.now() - song.from, bad: true, why })
  song = null
}
/** Left before it sounded. After eight seconds of silence that is a failure, sooner it is someone choosing another song. */
export function songGone() {
  if (song && performance.now() - song.from >= 8000) songFailed('silent')
  song = null
}

export function pageOpened(path: string) {
  // the first page counts from the moment the address was opened, the next ones from the tap
  const now = performance.now(), first = !opened
  opened = true
  tell({ do: 'page', on: path, ms: first ? now : tap.id && now - tap.t < ONE_TAP ? now - tap.t : 0 })
}
let opened = false

export function crashed(e: unknown, file = '') {
  const x = e as Error
  if (worth(x, file)) tell({ do: 'crash', on: location.pathname, bad: true, why: `${x.name ?? 'Error'}: ${x.message ?? ''}` })
}

/** The key of the still dot (api.ts): there only where the owner has opened the tab. */
export const traceKey = () => { try { return localStorage.getItem('cozyroom_trace_key') ?? '' } catch { return '' } }
export function deviceId(): string {
  try {
    let d = localStorage.getItem('cozyroom_dev') ?? ''
    if (!/^[0-9a-f]{8}$/.test(d)) localStorage.setItem('cozyroom_dev', d = hex(4))
    return d
  } catch { return '' }
}

export function start() {
  if (on || navigator.webdriver) return   // a machine that checks the app is not a person using it
  on = true
  try {
    const dev = deviceId(), plain = window.fetch.bind(window)
    tapped()
    addEventListener('pointerdown', () => tapped(), true)
    addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') tapped() }, true)

    window.fetch = (input, init) => {
      const url = input instanceof Request ? input.url : String(input)
      const what = asked(url, init?.method ?? (input instanceof Request ? input.method : 'GET'), location.href)
      if (!what) return plain(input, init)
      const id = traceId(), from = performance.now()
      const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined))
      headers.set('traceparent', `00-${id}-0000000000000001-01`)
      const answer = plain(input, { ...init, headers })
      answer.catch((e: Error) => {
        // a phone that sleeps or lost its network is no trouble of the house
        if (e?.name !== 'AbortError' && navigator.onLine && document.visibilityState === 'visible') tell({ do: 'nothing', on: what, id, ms: performance.now() - from, bad: true })
      })
      return answer
    }

    addEventListener('error', e => {
      if (e instanceof ErrorEvent) return crashed(e.error ?? { message: e.message }, e.filename)
      const img = (e as Event).target
      if (img instanceof HTMLImageElement) {
        const u = new URL(img.src, location.href)
        if (u.origin === location.origin && /^\/(looks|bao|assets)\//.test(u.pathname)) tell({ do: 'image', on: u.pathname, bad: true })
      }
    }, true)
    addEventListener('unhandledrejection', e => { if (e.reason instanceof Error) crashed(e.reason) })

    const send = (leaving: boolean) => {
      if (!box.length) return
      const marks = box, body = letter(marks, dev, Date.now())
      box = []
      if (leaving) { navigator.sendBeacon('/api/trace', body); return }
      const back = () => { box = [...marks, ...box].slice(-MOST) }   // nobody took it: the next letter carries it, if it is still fresh
      plain('/api/trace', { method: 'POST', body, keepalive: true }).then(r => { if (r.status >= 500) back() }, back)
    }
    setInterval(() => { box = box.filter(m => Date.now() - m.t < 540_000); send(false) }, SEND_EVERY)
    addEventListener('pagehide', () => { songGone(); send(true) })
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') send(true) })
  } catch { /* without it the app is the same app */ }
}

/** for the check only */
export const listen = () => { on = true; box = [] }
