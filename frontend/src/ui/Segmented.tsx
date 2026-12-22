import { Icon, type IconName } from './Icon'
import './Segmented.css'

export type SegmentedOption<T extends string> = { value: T; label: string; icon?: IconName }
export type SegmentedProps<T extends string> = {
  options: SegmentedOption<T>[]
  value: T
  onChange: (value: T) => void
  /** Accessible name of the group (t() string), e.g. "Giao diện". */
  label: string
  /** Hide the text and show only icons (each button keeps its label as aria-label). */
  iconOnly?: boolean
  className?: string
}

/** One-of-N switch (theme Tối · Sáng · Ấm, language VI · EN, Now Playing panels). Buttons ≥ 44 px. */
export function Segmented<T extends string>({ options, value, onChange, label, iconOnly, className }: SegmentedProps<T>) {
  return (
    <div role="group" aria-label={label} className={className ? `ui-seg ${className}` : 'ui-seg'}>
      {options.map(o => (
        <button
          key={o.value} type="button" className="ui-seg-btn" aria-pressed={o.value === value}
          aria-label={iconOnly ? o.label : undefined} onClick={() => { if (o.value !== value) onChange(o.value) }}
        >
          {o.icon && <Icon name={o.icon} />}
          {!iconOnly && <span>{o.label}</span>}
        </button>
      ))}
    </div>
  )
}
