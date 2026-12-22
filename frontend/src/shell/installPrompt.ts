import { useSyncExternalStore } from 'react'

// "Cài app" hint (was InstallBanner). Chrome/Edge/Android fire `beforeinstallprompt` once, early, on
// whatever page the app opens on — so it is captured here at import time (AppShell imports this
// module), not inside the settings section that shows the button later.
interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let deferred: BeforeInstallPromptEvent | null = null
const listeners = new Set<() => void>()
const emit = () => listeners.forEach(l => l())

const standalone = () =>
  matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

if (typeof window !== 'undefined' && !standalone()) {
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e as BeforeInstallPromptEvent; emit() })
  window.addEventListener('appinstalled', () => { deferred = null; emit() })
}

/** iPhone/iPad Safari has no install prompt: the hint explains Share → Add to Home Screen instead. */
const isIos = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

export type InstallState = 'installed' | 'prompt' | 'ios' | 'none'
const read = (): InstallState => standalone() ? 'installed' : deferred ? 'prompt' : isIos() ? 'ios' : 'none'

export const useInstallState = () =>
  useSyncExternalStore(fn => { listeners.add(fn); return () => listeners.delete(fn) }, read, () => 'none' as InstallState)

/** Shows the browser's install dialog (state 'prompt' only). */
export async function promptInstall() {
  if (!deferred) return
  const e = deferred
  await e.prompt()
  const { outcome } = await e.userChoice
  if (outcome === 'accepted') { deferred = null; emit() }
}
