// "Dừng ảnh động": the reader's own switch for everything that moves on the paper, remembered on this device.
const KEY = 'cozyroom-paper-still'
const less = matchMedia('(prefers-reduced-motion: reduce)')
let still = (() => { try { return localStorage.getItem(KEY) === '1' } catch { return false } })()
const listeners = new Set<() => void>()
export const motion = {
  /** true: nothing on the paper moves. */
  still: () => still || less.matches,
  /** The system asks for less motion: the switch has nothing to offer. */
  forced: () => less.matches,
  set(v: boolean) { still = v; try { localStorage.setItem(KEY, v ? '1' : '0') } catch { /* private mode */ } listeners.forEach(f => f()) },
  subscribe(f: () => void) { listeners.add(f); less.addEventListener('change', f); return () => { listeners.delete(f); less.removeEventListener('change', f) } },
}
