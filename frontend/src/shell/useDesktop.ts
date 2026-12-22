import { useSyncExternalStore } from 'react'

/** The one layout breakpoint of the app: desktop at ≥ 900 px, phone below (same number as the CSS). */
export const DESKTOP_QUERY = '(min-width: 900px)'
const mq = typeof window !== 'undefined' ? window.matchMedia(DESKTOP_QUERY) : null

/** True on desktop layouts. Use it only to avoid MOUNTING phone-only or desktop-only parts; style with CSS. */
export const useDesktop = () =>
  useSyncExternalStore(fn => { mq?.addEventListener('change', fn); return () => mq?.removeEventListener('change', fn) }, () => !!mq?.matches, () => false)
