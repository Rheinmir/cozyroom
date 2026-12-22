import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { IconButton } from './Button'
import './PageHeader.css'

export type PageHeaderProps = {
  title: ReactNode
  /** Small number next to the title ("2.938 bài"). */
  count?: ReactNode
  /** Shows a back button (44 px) before the title. */
  onBack?: () => void
  /** Default: t('ui.back') */
  backLabel?: string
  /** Right side: IconButtons / Chips. */
  actions?: ReactNode
  /** Line under the title (stats, hint). */
  sub?: ReactNode
  lang?: string
  className?: string
}

/** Screen title row: the one <h1> of the page. Phone 30 px, desktop 40 px, line-height ≥ 1.25. */
export function PageHeader({ title, count, onBack, backLabel, actions, sub, lang, className }: PageHeaderProps) {
  const { t } = useTranslation()
  return (
    <header className={className ? `ui-ph ${className}` : 'ui-ph'}>
      <div className="ui-ph-row">
        {onBack && <IconButton icon="chevron-left" label={backLabel ?? t('ui.back')} variant="soft" onClick={onBack} className="ui-ph-back" />}
        <h1 className="ui-ph-title ui-h1" lang={lang}>{title}</h1>
        {count != null && <span className="ui-ph-count">{count}</span>}
        {actions}
      </div>
      {sub && <p className="ui-ph-sub">{sub}</p>}
    </header>
  )
}
