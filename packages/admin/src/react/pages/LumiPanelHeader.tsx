import type { ReactElement, ReactNode } from 'react'
import { Fragment } from 'react'
import { ShellIcon } from '../components/ShellIcon.js'

/** A state shown in the description line: a coloured dot and its words. */
export interface LumiPanelHeaderStatus {
  label: string
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info'
}

export type LumiPanelHeaderMeta = ReactNode | LumiPanelHeaderStatus

export interface LumiPanelHeaderProps {
  title: ReactNode
  /**
   * The description line, its parts joined by a dot: plain words, or a state
   * as `{ label, tone }`. Type and state belong here, never as tags beside the title.
   */
  meta?: readonly LumiPanelHeaderMeta[]
  /** A sentence under the description line, such as a note the record carries. */
  description?: ReactNode
  /** Shown in a square before the text: a manifest icon name, or an icon element. */
  icon?: string | ReactNode
  /** Controls on the right. */
  actions?: ReactNode
  /** The heading level; `h2` by default. */
  as?: 'h2' | 'h3'
  className?: string
}

function isStatus(value: unknown): value is LumiPanelHeaderStatus {
  return typeof value === 'object' && value !== null && !('$$typeof' in value) && typeof (value as { label?: unknown }).label === 'string'
}

/**
 * The head of a panel inside a page: the selected record of a two-column
 * editor, or a card. One title line, one muted description line, the actions
 * on the right. Every panel head looks the same, whichever module draws it.
 */
export function LumiPanelHeader({ title, meta, description, icon, actions, as: Heading = 'h2', className }: LumiPanelHeaderProps): ReactElement {
  const parts = (meta ?? []).filter(part => part !== null && part !== undefined && part !== false && part !== '')
  return (
    <header className={['lumi-panel-header', className].filter(Boolean).join(' ')}>
      {icon && <span className="lumi-panel-header__icon" aria-hidden>{typeof icon === 'string' ? <ShellIcon name={icon} /> : icon}</span>}
      <div className="lumi-panel-header__copy">
        <Heading className="lumi-panel-header__title">{title}</Heading>
        {parts.length > 0 && (
          <p className="lumi-panel-header__meta">
            {parts.map((part, index) => (
              <Fragment key={index}>
                {index > 0 && <span className="lumi-panel-header__sep" aria-hidden>·</span>}
                {isStatus(part)
                  ? <span className="lumi-panel-header__status" data-tone={part.tone ?? 'neutral'}>{part.label}</span>
                  : <span className="lumi-panel-header__part">{part as ReactNode}</span>}
              </Fragment>
            ))}
          </p>
        )}
        {description && <p className="lumi-panel-header__description">{description}</p>}
      </div>
      {actions && <div className="lumi-panel-header__actions">{actions}</div>}
    </header>
  )
}
