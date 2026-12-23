import { useSyncExternalStore } from 'react'

/** The one layout breakpoint of the app: desktop at ≥ 900 px, phone below (same number as the CSS). */
export const DESKTOP_QUERY = '(min-width: 900px)'
const WIDE_QUERY = '(min-width: 1800px)'
const mq = typeof window !== 'undefined' ? window.matchMedia(DESKTOP_QUERY) : null

const wide = typeof window !== 'undefined' ? window.matchMedia(WIDE_QUERY) : null

/** True on desktop layouts. Use it only to avoid MOUNTING phone-only or desktop-only parts; style with CSS. */
export const useDesktop = () =>
  useSyncExternalStore(fn => { mq?.addEventListener('change', fn); return () => mq?.removeEventListener('change', fn) }, () => !!mq?.matches, () => false)

/** True on wide desktop windows (≥ 1800 px, same number as the CSS): only for how MANY items fill a row. */
export const useWide = () =>
  useSyncExternalStore(fn => { wide?.addEventListener('change', fn); return () => wide?.removeEventListener('change', fn) }, () => !!wide?.matches, () => false)
