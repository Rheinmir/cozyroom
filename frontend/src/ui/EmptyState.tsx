import type { ReactNode } from 'react'
import { Icon, type IconName } from './Icon'
import './EmptyState.css'

export type EmptyStateProps = {
  /** Spot illustration: the icon drawn large on a soft accent disc. */
  icon?: IconName
  /** What happened, in one line ("Không thấy “abc”"). */
  title: ReactNode
  /** What to do next (one or two sentences). */
  children?: ReactNode
  /** Optional next step, e.g. <Button>. */
  action?: ReactNode
  className?: string
}

/** Empty / no-result / error state: says what is going on and what to do, never a blank screen. */
export function EmptyState({ icon = 'search', title, children, action, className }: EmptyStateProps) {
  return (
    <div className={className ? `ui-empty ${className}` : 'ui-empty'}>
      <span className="ui-empty-ill" aria-hidden="true"><Icon name={icon} size={48} /></span>
      <p className="ui-empty-title">{title}</p>
      {children && <div className="ui-empty-body">{children}</div>}
      {action}
    </div>
  )
}
