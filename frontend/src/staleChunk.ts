import { lazy, type ComponentType } from 'react'

// Pages outside the music core are loaded per route (FE-P05). After a deploy, a tab or the installed PWA
// that is still running the OLD index.html asks for chunk names that no longer exist on the server
// (nginx /assets/ answers 404; the service worker already dropped its old precache). Without this the
// import rejects, React unmounts the app and the family sees a white page (FE-M04).
//
// Recovery: reload the page ONCE — the new index.html points at the new chunks. The time of that reload
// sits in sessionStorage; a second failure within RETRY_MS does not reload again (a chunk that is missing
// even in the new deploy would otherwise reload forever) and the route shows RouteBoundary's message.
const KEY = 'cz-chunk-reload'
const RETRY_MS = 60_000
let reloading = false

/** Reload the page because a chunk is missing. False when it already did so a moment ago (loop guard). */
export function reloadForNewDeploy(): boolean {
  if (reloading) return true
  try {
    if (Date.now() - Number(sessionStorage.getItem(KEY) || 0) < RETRY_MS) return false
    sessionStorage.setItem(KEY, String(Date.now()))
  } catch {
    return false   // no sessionStorage = no loop guard, so no automatic reload
  }
  reloading = true
  window.location.reload()
  return true
}

/** React.lazy for a route page, with the one-reload recovery above. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- as React.lazy has it
export function lazyPage<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  const failed = (err: unknown) => {
    // keep the fallback on screen while the page reloads instead of flashing the error message
    if (reloadForNewDeploy()) return new Promise<{ default: T }>(() => {})
    throw err
  }
  return lazy(() => load().then(
    m => {
      // a handled vite:preloadError resolves the import with undefined: that is a failure, not a page
      if (!m?.default) return failed(new Error('route chunk did not load'))
      try { sessionStorage.removeItem(KEY) } catch { /* ignore */ }   // loaded: the next deploy may reload once again
      return m
    },
    failed,
  ))
}

// Vite fires this when a chunk's CSS/JS dependencies fail to preload; preventing it means "handled".
window.addEventListener('vite:preloadError', e => { if (reloadForNewDeploy()) e.preventDefault() })
