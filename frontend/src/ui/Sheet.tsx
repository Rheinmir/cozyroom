import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Icon, type IconName } from './Icon'
import { depart } from './motion'
import './Sheet.css'

// While any sheet is open the app behind it is inert: no focus, no clicks, no screen-reader reading.
let inertCount = 0
/** Shared counter with DialogContext's confirm/prompt, so a dialog over a sheet keeps the app inert. */
export function setAppInert(on: boolean) {
  const root = document.getElementById('root')
  inertCount = Math.max(0, inertCount + (on ? 1 : -1))
  if (root) { if (inertCount) root.setAttribute('inert', ''); else root.removeAttribute('inert') }
}
const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

export type SheetProps = {
  open: boolean
  onClose: () => void
  /** Accessible name of the dialog (t() string). */
  label: string
  /** Optional head: e.g. the track's cover + title + artist. */
  header?: ReactNode
  /** Text of a bottom "Đóng" button; omit to have none (scrim and Esc still close). */
  cancelLabel?: string
  /** Desktop (≥ 900 px): show as a popover next to this element instead of a centred panel. */
  anchor?: HTMLElement | null
  /** Width of that popover in px. */
  popWidth?: number
  /** For a sheet about something on the page that must stay in sight: no dark layer, and on a wide window it stands at the right. */
  side?: boolean
  children: ReactNode
  className?: string
}

/**
 * Action sheet (phone: from the bottom) / popover (desktop). Opaque surface (FE-S04).
 * Closed = unmounted, nothing left in the DOM (FE-S02). Esc and the scrim close it, and focus goes
 * back to the element that opened it (FE-S03). Hook for checks: [data-sheet] on the panel.
 */
export function Sheet({ open, ...rest }: SheetProps) {
  if (!open) return null
  return <SheetOpen {...rest} />
}

function SheetOpen({ onClose, label, header, cancelLabel, anchor, popWidth = 320, side, children, className }: Omit<SheetProps, 'open'>) {
  const panel = useRef<HTMLDivElement>(null), scrim = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  const [pop] = useState(() => !!anchor && matchMedia('(min-width: 900px)').matches)
  // popover: first layout pass is hidden at 0,0 to measure, then placed before paint
  const [pos, setPos] = useState<CSSProperties>({ visibility: 'hidden', left: 0, top: 0, width: popWidth })

  useLayoutEffect(() => {
    if (!pop || !anchor) return
    const a = anchor.getBoundingClientRect(), h = panel.current?.offsetHeight ?? 0, w = popWidth
    const below = a.bottom + 6 + h <= innerHeight - 8
    const top = below ? a.bottom + 6 : Math.max(8, a.top - 6 - h)
    const left = Math.max(8, Math.min(innerWidth - w - 8, a.right - w))
    // what arrives later (a list from the server) makes it scroll, not run off the screen; above its button it grows upwards, not over the button
    const transformOrigin = `${a.left + a.width / 2 - left}px ${below ? '0' : '100%'}`   // it grows out of its button
    if (!below && a.top - 14 >= h) setPos({ transformOrigin, left, width: w, top: 'auto', bottom: innerHeight - a.top + 6, maxHeight: a.top - 14 })
    else setPos({ transformOrigin, left, width: w, top, maxHeight: innerHeight - top - 8 })
  }, [pop, anchor, popWidth])

  useLayoutEffect(() => { const s = scrim.current, p = panel.current; return () => depart(s, p) }, [])

  useEffect(() => {
    const opener = (anchor ?? document.activeElement) as HTMLElement | null
    setAppInert(true)
    // a sheet opened from a sheet: the lower one waits, covered (Sheet.css)
    const lower = [...document.querySelectorAll('[data-sheet]:not([inert])')].filter(e => e !== panel.current)
    for (const e of lower) e.setAttribute('inert', '')
    // next frame: a popover is placed (visible) by then
    const raf = requestAnimationFrame(() => {
      const first = panel.current?.querySelector<HTMLElement>('[autofocus], [role^="menuitem"], ' + FOCUSABLE)
      // in a one-of-N group start on the chosen one: a ring around another looks like a second choice
      const chosen = first?.closest('[role="group"]')?.querySelector<HTMLElement>('[aria-pressed="true"]')
      ;(chosen ?? first)?.focus({ preventScroll: true })
    })
    const onKey = (e: globalThis.KeyboardEvent) => { if (e.key === 'Escape' && !panel.current?.hasAttribute('inert')) { e.preventDefault(); e.stopImmediatePropagation(); close.current() } }
    document.addEventListener('keydown', onKey, true)
    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('keydown', onKey, true)
      setAppInert(false)
      for (const e of lower) e.removeAttribute('inert')
      if (opener && opener.isConnected) opener.focus({ preventScroll: true })
    }
  }, []) // once per open: the opener is the element focused when the sheet appeared

  return createPortal(
    <>
      <div ref={scrim} className={pop || side ? 'ui-scrim ui-scrim--clear' : 'ui-scrim'} onClick={onClose} aria-hidden="true" />
      <div
        ref={panel} role="dialog" aria-modal="true" aria-label={label} data-sheet=""
        className={['ui-sheet', pop && 'ui-sheet--pop', side && 'ui-sheet--side', className].filter(Boolean).join(' ')} style={pop ? pos : undefined}
      >
        {header && <div className="ui-sheet-head">{header}</div>}
        {children}
        {cancelLabel && <button type="button" className="ui-sheet-cancel" onClick={onClose}>{cancelLabel}</button>}
      </div>
    </>,
    document.body,
  )
}

/** A list of actions inside a Sheet. Arrow keys move between items. */
export function Menu({ label, children }: { label: string; children: ReactNode }) {
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const items = [...e.currentTarget.querySelectorAll<HTMLElement>('[role^="menuitem"]:not([disabled])')]
    const i = items.indexOf(document.activeElement as HTMLElement)
    const go = (n: number) => { e.preventDefault(); items[(n + items.length) % items.length]?.focus() }
    if (e.key === 'ArrowDown') go(i + 1)
    else if (e.key === 'ArrowUp') go(i - 1)
    else if (e.key === 'Home') go(0)
    else if (e.key === 'End') go(items.length - 1)
  }
  return <div role="menu" aria-label={label} className="ui-menu" onKeyDown={onKeyDown}>{children}</div>
}

export type MenuItemProps = {
  icon?: IconName
  children: ReactNode
  onSelect: () => void
  danger?: boolean
  disabled?: boolean
  /** Toggle items (e.g. "Yêu thích"): shows a check and sets aria-checked. */
  checked?: boolean
}

/** One action row, 56 px tall. */
export function MenuItem({ icon, children, onSelect, danger, disabled, checked }: MenuItemProps) {
  return (
    <button
      type="button" role={checked === undefined ? 'menuitem' : 'menuitemcheckbox'} aria-checked={checked}
      className={danger ? 'ui-menu-item ui-menu-item--danger' : 'ui-menu-item'} disabled={disabled} onClick={onSelect}
    >
      {icon && <Icon name={icon} />}
      <span className="ui-menu-label">{children}</span>
      {checked && <Icon name="check" className="ui-menu-check" />}
    </button>
  )
}
