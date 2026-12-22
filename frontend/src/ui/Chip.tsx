import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { Icon, type IconName } from './Icon'
import './Chip.css'

export type ChipProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  /** Toggle chips (sort, filter): selected state → aria-pressed + inverted look. Leave undefined for plain chips. */
  pressed?: boolean
  icon?: IconName
  /** outline = on a busy background (search suggestions) */
  outline?: boolean
  children?: ReactNode
}

/** Pill button, 44 px tall. With an icon and no text, pass aria-label. */
export function Chip({ pressed, icon, outline, className, children, type = 'button', ...rest }: ChipProps) {
  const cls = ['ui-chip', outline && 'ui-chip--outline', !children && 'ui-chip--round', className].filter(Boolean).join(' ')
  return (
    <button type={type} className={cls} aria-pressed={pressed} {...rest}>
      {icon && <Icon name={icon} />}
      {children}
    </button>
  )
}
