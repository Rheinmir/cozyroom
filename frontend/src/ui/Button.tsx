import { forwardRef, useLayoutEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Icon, type IconName } from './Icon'
import { pop } from './motion'
import './Button.css'

type Native = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'>

export type ButtonProps = Native & {
  /** solid = accent fill (the one main action on a screen) · soft = tinted · ghost = text only */
  variant?: 'solid' | 'soft' | 'ghost'
  icon?: IconName
  /** Stretch to the container width. */
  block?: boolean
  children: ReactNode
}

/** Text button, ≥ 44 px tall (FE-A05). */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'soft', icon, block, className, children, type = 'button', ...rest }, ref,
) {
  const cls = ['ui-btn', `ui-btn--${variant}`, block && 'ui-btn--block', className].filter(Boolean).join(' ')
  return (
    <button ref={ref} type={type} className={cls} {...rest}>
      {icon && <Icon name={icon} />}
      <span className="ui-btn-label">{children}</span>
    </button>
  )
})

export type IconButtonProps = Omit<Native, 'aria-label'> & {
  icon: IconName
  /** Required: the accessible name (FE-A02). Pass a t() string. */
  label: string
  /** md = 44 px (default) · lg = 56 px · xl = 78 px (Now Playing play/pause) */
  size?: 'md' | 'lg' | 'xl'
  /** plain = no fill · soft = tinted circle · solid = ink-filled circle (play/pause) */
  variant?: 'plain' | 'soft' | 'solid'
  /** Toggle buttons (shuffle, repeat): sets aria-pressed. */
  pressed?: boolean
}

/** Icon-only round button, never under 44×44 (FE-A05), always named. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { icon, label, size = 'md', variant = 'plain', pressed, className, type = 'button', ...rest }, ref,
) {
  // the sign changed under the finger (play, pause): the new one grows into its place
  const sign = useRef<HTMLSpanElement>(null), was = useRef(icon)
  useLayoutEffect(() => { if (was.current !== icon) { was.current = icon; pop(sign.current?.firstElementChild) } }, [icon])
  const cls = ['ui-icon-btn', `ui-icon-btn--${size}`, `ui-icon-btn--${variant}`, className].filter(Boolean).join(' ')
  return (
    <button ref={ref} type={type} className={cls} aria-label={label} aria-pressed={pressed} title={label} {...rest}>
      <span ref={sign} className="ui-icon-hold"><Icon name={icon} /></span>
    </button>
  )
})
