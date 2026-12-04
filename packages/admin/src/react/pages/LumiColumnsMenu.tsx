import type { TableColumn } from '@duxweb/lumi-ui'
import type { ReactElement } from 'react'
import { useUiText } from '@duxweb/lumi-ui'
import { useEffect, useRef, useState } from 'react'

export interface LumiColumnsMenuProps {
  columns: readonly TableColumn[]
  /** Fields currently shown. Everything outside this list is hidden. */
  value: readonly string[]
  onChange: (visible: string[]) => void
  label?: string
  /** Draws the trigger as a bare icon named by `label`, for a table footer. */
  iconOnly?: boolean
  className?: string
}

interface PanelPosition { left: number, top?: number, bottom?: number, maxHeight: number }

const GAP = 4
const EDGE = 8

/**
 * Column visibility. The panel is fixed to the viewport and placed from the
 * trigger, so a results surface that clips its overflow never cuts it off; it
 * opens toward whichever side of the trigger has more room.
 */
export function LumiColumnsMenu(props: LumiColumnsMenuProps): ReactElement {
  const { t } = useUiText()
  const { columns, value, onChange, label = t('lumi.list.columns', 'Columns'), iconOnly, className } = props
  const menu = useRef<HTMLDetailsElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<PanelPosition>()
  const close = (): void => {
    menu.current?.removeAttribute('open')
  }
  const place = (): void => {
    const trigger = menu.current?.querySelector('summary')?.getBoundingClientRect()
    if (!trigger)
      return
    const width = panel.current?.offsetWidth ?? 0
    const below = window.innerHeight - trigger.bottom
    const above = trigger.top
    const left = Math.max(EDGE, Math.min(trigger.left, window.innerWidth - width - EDGE))
    setPosition(below >= above
      ? { left, top: trigger.bottom + GAP, maxHeight: below - GAP - EDGE }
      : { left, bottom: window.innerHeight - trigger.top + GAP, maxHeight: above - GAP - EDGE })
  }
  useEffect(() => {
    const onPointerDown = (event: PointerEvent): void => {
      if (menu.current?.open && !menu.current.contains(event.target as Node))
        close()
    }
    // The panel does not follow its trigger, so anything that moves the trigger closes it.
    const onMove = (event: Event): void => {
      if (menu.current?.open && !(event.target instanceof Node && panel.current?.contains(event.target)))
        close()
    }
    document.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('scroll', onMove, true)
    window.addEventListener('resize', onMove)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('scroll', onMove, true)
      window.removeEventListener('resize', onMove)
    }
  }, [])
  const toggle = (field: string, shown: boolean): void => {
    const next = columns
      .map(column => column.field)
      .filter(candidate => candidate === field ? !shown : value.includes(candidate))
    onChange(next)
  }
  return (
    <details
      ref={menu}
      className={['lumi-columns-menu', className].filter(Boolean).join(' ')}
      onToggle={() => {
        if (menu.current?.open)
          place()
        else
          setPosition(undefined)
      }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape')
          return
        event.preventDefault()
        close()
      }}
    >
      <summary className="lumi-columns-menu__trigger" data-icon-only={iconOnly || undefined} data-testid="admin-columns-menu" aria-haspopup="menu" aria-label={iconOnly ? label : undefined} title={iconOnly ? label : undefined}>
        <svg viewBox="0 0 24 24" aria-hidden focusable="false">
          <rect x="3" y="4" width="6" height="16" rx="1" />
          <rect x="11" y="4" width="4" height="16" rx="1" />
          <rect x="17" y="4" width="4" height="16" rx="1" />
        </svg>
        {iconOnly ? null : label}
      </summary>
      <div ref={panel} className="lumi-columns-menu__panel lumi-glass-panel" role="menu" aria-label={label} style={position ?? { visibility: 'hidden' }}>
        {columns.map((column) => {
          const shown = value.includes(column.field)
          // The last visible column cannot be hidden: an empty table is not a view.
          const locked = shown && value.length === 1
          return (
            <button
              key={column.field}
              type="button"
              role="menuitemcheckbox"
              aria-checked={shown}
              disabled={locked}
              className="lumi-columns-menu__item"
              onClick={() => toggle(column.field, shown)}
            >
              <span className="lumi-columns-menu__mark" aria-hidden>
                {shown && <svg viewBox="0 0 24 24"><path d="m5 13 4 4L19 7" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" /></svg>}
              </span>
              {column.label ?? column.field}
            </button>
          )
        })}
      </div>
    </details>
  )
}
