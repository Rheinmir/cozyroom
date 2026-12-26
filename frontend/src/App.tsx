import { useEffect, useState } from 'react'
import { BrowserRouter, useLocation } from 'react-router-dom'
import { useRegisterSW } from 'virtual:pwa-register/react'
import AppRoutes from './AppRoutes'
import { ROUTES } from './routes'

// vite.config.ts sets registerType: 'autoUpdate' — the whole point of that
// mode is that a new deploy activates without the user having to notice and
// click anything. Waiting on a manual banner defeated that: every deploy in
// practice meant "tell the user to find and click Cập nhật ngay," which they
// reliably forgot or didn't see, and kept debugging phantom "the fix isn't
// live" reports that were actually just stale service-worker cache. Auto-
// applying the update (skipWaiting + clientsClaim are already on in the
// workbox config, so the new SW can take over immediately) removes that
// whole failure mode — the cost is an occasional unprompted reload, which is
// an acceptable trade for a self-hosted single-owner app.
function AutoUpdateServiceWorker() {
  const [reg, setReg] = useState<ServiceWorkerRegistration>(), { pathname } = useLocation()
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW({ onRegisteredSW: (_, r) => setReg(r) })
  useEffect(() => {
    if (needRefresh) updateServiceWorker(true)
  }, [needRefresh, updateServiceWorker])
  // The browser asks for a new version only when a page is opened, and the room stays open for days. So the room asks by
  // itself, where a reload costs nothing: nobody writes there, and never while a song plays (FE-M04).
  useEffect(() => {
    if (!reg || pathname !== ROUTES.home) return
    const ask = () => { if (document.visibilityState === 'visible' && sessionStorage.getItem('hs-on') !== '1') reg.update().catch(() => { /* offline: asked again later */ }) }
    ask()
    document.addEventListener('visibilitychange', ask)
    const id = setInterval(ask, 5 * 60_000)
    return () => { document.removeEventListener('visibilitychange', ask); clearInterval(id) }
  }, [reg, pathname])
  return null
}

export default function App() {
  return (
    <BrowserRouter>
      <AutoUpdateServiceWorker />
      <AppRoutes />
    </BrowserRouter>
  )
}
