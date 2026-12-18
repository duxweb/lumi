import type { ReactElement, ReactNode } from 'react'

export interface LumiSegmentedOption {
  value: string
  label: string
  /** Show an icon in place of the visible label, retaining its accessible name. */
  icon?: ReactNode
}

export interface LumiSegmentedProps {
  options: readonly LumiSegmentedOption[]
  value: string
  onChange: (value: string) => void
  ariaLabel: string
  fullWidth?: boolean
  className?: string
}

/**
 * A small set of mutually exclusive views of the same data, e.g. a reporting
 * period. The options sit in one sunken track so they read as one control,
 * not as a row of unrelated buttons.
 */
export function LumiSegmented({ options, value, onChange, ariaLabel, fullWidth, className }: LumiSegmentedProps): ReactElement {
  return (
    <div
      className={['lumi-segmented', className].filter(Boolean).join(' ')}
      role="group"
      aria-label={ariaLabel}
      data-full-width={fullWidth || undefined}
    >
      {options.map(option => (
        <button
          key={option.value}
          type="button"
          className="lumi-segmented__option"
          aria-label={option.icon ? option.label : undefined}
          title={option.icon ? option.label : undefined}
          aria-pressed={option.value === value}
          data-active={option.value === value || undefined}
          onClick={() => onChange(option.value)}
        >
          {option.icon ?? option.label}
        </button>
      ))}
    </div>
  )
}
