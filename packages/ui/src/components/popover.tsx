import type { ReactElement, ReactNode, RefObject } from 'react'
import type { PopconfirmProps, PopoverProps } from '../catalog/types-public.js'
import { Children, useContext, useEffect, useId, useRef, useState } from 'react'
import { ChevronDownIcon, HelpCircleIcon, WarningIcon } from '../icons.js'
import { RowActionsContext } from '../internal/row-actions.js'
import { Popover, PopoverContent, PopoverTrigger } from '../internal/shadcn/popover.js'
import { cn } from '../internal/utils.js'
import { LumiButton } from './base.js'
import { useControllableValue } from './control.js'
import { useUiText } from './text.js'

interface HostProps {
  'className'?: string
  'data-testid'?: string
  'aria-label'?: string
  'children'?: ReactNode
}

type TriggerButton = Pick<PopoverProps, 'label' | 'icon' | 'size' | 'shape'> & { appearance?: PopconfirmProps['appearance'] }

const WIDTH = { sm: 'w-64', md: 'w-72', lg: 'w-96' } as const
const FOCUSABLE = 'button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])'

/**
 * A slot trigger is wrapped in a span, so the open state is mirrored onto the
 * first focusable element inside it — the one a screen reader actually lands on.
 * Static content (an avatar, a badge) makes the span itself the button.
 */
function useMirroredExpanded(ref: RefObject<HTMLSpanElement | null>, open: boolean, popup: 'dialog', name: string | undefined): void {
  useEffect(() => {
    const span = ref.current
    if (!span)
      return
    let target = span.querySelector<HTMLElement>(FOCUSABLE)
    if (!target) {
      span.tabIndex = 0
      span.setAttribute('role', 'button')
      if (name)
        span.setAttribute('aria-label', name)
      target = span
    }
    target.setAttribute('aria-haspopup', popup)
    target.setAttribute('aria-expanded', String(open))
    if (target !== span) {
      // The trigger sets these on the wrapper too, where a role-less span may not carry them.
      const controls = span.getAttribute('aria-controls')
      if (controls)
        target.setAttribute('aria-controls', controls)
      for (const attribute of ['aria-haspopup', 'aria-expanded', 'aria-controls'])
        span.removeAttribute(attribute)
    }
  }, [ref, open, popup, name])
}

function Trigger({ slot, button, open, name, chevron = true, danger = false, className, testId }: { slot: ReactNode, button: TriggerButton, open: boolean, name?: string | undefined, chevron?: boolean, danger?: boolean, className?: string | undefined, testId?: string | undefined }): ReactElement {
  const ref = useRef<HTMLSpanElement>(null)
  const rowMode = useContext(RowActionsContext)
  const rowAction = rowMode === 'cell'
  useMirroredExpanded(ref, open, 'dialog', name)
  if (Children.count(slot)) {
    return (
      <PopoverTrigger asChild>
        <span
          ref={ref}
          data-slot="popover-trigger"
          // In a row's ⋯ menu the slot is a full-width item; a danger confirm reddens it.
          className={cn(rowMode === 'menu' ? 'flex w-full' : 'inline-flex', 'rounded-control outline-none focus-visible:ring-2 focus-visible:ring-ring/50', rowMode === 'menu' && danger && `[&>[data-slot=menu-item]]:text-destructive [&>[data-slot=menu-item]:hover]:bg-destructive/10`, className)}
          data-testid={testId}
          onKeyDown={(event) => {
            if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
              event.preventDefault()
              event.currentTarget.click()
            }
          }}
        >
          {slot}
        </span>
      </PopoverTrigger>
    )
  }
  // A row action follows the table's quiet icon style unless the page says otherwise.
  const shape = button.shape ?? (rowAction && button.icon ? 'square' : undefined)
  const iconOnly = (shape === 'circle' || shape === 'square') && Boolean(button.icon)
  return (
    <PopoverTrigger asChild>
      <LumiButton label={iconOnly ? button.label ?? undefined : undefined} icon={button.icon ?? undefined} appearance={button.appearance ?? (rowAction ? 'ghost' : 'outline')} size={button.size ?? (rowAction ? 'sm' : 'md')} shape={shape} className={className} data-testid={testId}>
        {iconOnly
          ? null
          : (
              <>
                {button.label}
                {chevron ? <ChevronDownIcon aria-hidden data-icon="inline-end" className="opacity-60" /> : null}
              </>
            )}
      </LumiButton>
    </PopoverTrigger>
  )
}

const PANEL_CLASS = 'gap-3 max-h-[min(36rem,calc(var(--radix-popover-content-available-height,80vh)-0.5rem))] overflow-hidden'

/**
 * A floating panel anchored to a trigger. The trigger is a host slot or a
 * button built from the label props; footer actions report through
 * `onConfirm`/`onCancel` and close the panel.
 */
export function LumiPopover(props: PopoverProps & HostProps & { trigger?: ReactNode, footer?: ReactNode }): ReactElement {
  const { label, icon, appearance, size, shape, title, description, side, align, width, open, defaultOpen, confirmText, cancelText, tone, onOpenChange, onConfirm, onCancel, trigger, footer, children, className, 'data-testid': testId, 'aria-label': ariaLabel } = props
  const [current, setOpen] = useControllableValue(open ?? undefined, defaultOpen ?? false, onOpenChange)
  const [contentNode, setContentNode] = useState<HTMLDivElement | null>(null)
  const titleId = useId()
  const descriptionId = useId()
  const hasFooter = Boolean(confirmText || cancelText || Children.count(footer))
  // Portaled popovers sit outside a Drawer/Dialog's DOM subtree, so react-remove-scroll
  // on `document` blocks scrolling unless native wheel/touchmove events stop on the panel.
  useEffect(() => {
    if (!contentNode)
      return
    const stop = (event: Event): void => event.stopPropagation()
    contentNode.addEventListener('wheel', stop, { passive: true })
    contentNode.addEventListener('touchmove', stop, { passive: true })
    return () => {
      contentNode.removeEventListener('wheel', stop)
      contentNode.removeEventListener('touchmove', stop)
    }
  }, [contentNode])
  return (
    <Popover open={current} onOpenChange={setOpen}>
      <Trigger slot={trigger} button={{ label, icon, appearance, size, shape }} open={current} name={ariaLabel ?? label ?? title ?? undefined} className={className} testId={testId} />
      <PopoverContent
        ref={setContentNode}
        data-lumi-popover="panel"
        data-vaul-no-drag=""
        side={side ?? 'bottom'}
        align={align ?? 'center'}
        sideOffset={6}
        collisionPadding={8}
        aria-labelledby={title ? titleId : undefined}
        aria-describedby={description ? descriptionId : undefined}
        aria-label={title ? undefined : ariaLabel ?? label ?? undefined}
        className={cn(WIDTH[width ?? 'md'], PANEL_CLASS)}
      >
        {(title || description) && (
          <div data-slot="popover-header" className="flex shrink-0 flex-col gap-1">
            {title && <h3 id={titleId} className="m-0 text-[length:var(--lumi-fs-title)] leading-snug font-semibold text-popover-foreground">{title}</h3>}
            {description && <p id={descriptionId} className="m-0 text-[length:var(--lumi-fs-meta)] leading-relaxed text-muted-foreground">{description}</p>}
          </div>
        )}
        {Children.count(children) > 0 && <div data-slot="popover-body" className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain text-[length:var(--lumi-fs-body)]">{children}</div>}
        {hasFooter && (
          <div data-slot="popover-footer" className="flex shrink-0 flex-wrap items-center justify-end gap-2 pt-1">
            {footer}
            {cancelText && (
              <LumiButton
                size="sm"
                appearance="outline"
                label={cancelText}
                onClick={() => {
                  onCancel?.()
                  setOpen(false)
                }}
              />
            )}
            {confirmText && (
              <LumiButton
                size="sm"
                appearance={tone === 'danger' ? 'danger' : 'solid'}
                label={confirmText}
                onClick={() => {
                  onConfirm?.()
                  setOpen(false)
                }}
              />
            )}
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}

const CONFIRM_ICON = { danger: WarningIcon, warning: WarningIcon, neutral: HelpCircleIcon } as const
const CONFIRM_ICON_TONE = { danger: 'text-[color:var(--lumi-text-danger)]', warning: 'text-[color:var(--lumi-text-warning)]', neutral: 'text-muted-foreground' } as const

/**
 * A compact "are you sure?" bubble for an inline destructive action. Opening
 * moves focus to Cancel, the safe choice; dismissing in any way counts as
 * cancel, and focus returns to the trigger.
 */
export function LumiPopconfirm(props: PopconfirmProps & HostProps): ReactElement {
  const { t } = useUiText()
  const { title, description, confirmText, cancelText, tone: toneProp, side, align, open, defaultOpen, disabled, label, icon, appearance, size, shape, onOpenChange, onConfirm, onCancel, children, className, 'data-testid': testId } = props
  const tone = toneProp ?? 'danger'
  const [current, setOpen] = useControllableValue(open ?? undefined, defaultOpen ?? false, onOpenChange)
  const confirmed = useRef(false)
  const panelRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const descriptionId = useId()
  const Icon = CONFIRM_ICON[tone]
  const change = (next: boolean): void => {
    if (disabled && next)
      return
    if (!next && current && !confirmed.current)
      onCancel?.()
    confirmed.current = false
    setOpen(next)
  }
  return (
    <Popover open={current} onOpenChange={change}>
      <Trigger slot={children} button={{ label, icon, appearance: appearance ?? (tone === 'danger' ? 'danger' : 'outline'), size, shape }} open={current} name={props['aria-label'] ?? label ?? undefined} chevron={false} danger={tone === 'danger'} className={className} testId={testId} />
      <PopoverContent
        ref={panelRef}
        role="alertdialog"
        data-lumi-popover="confirm"
        data-tone={tone}
        side={side ?? 'top'}
        align={align ?? 'center'}
        sideOffset={6}
        collisionPadding={8}
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        className="w-auto max-w-[min(20rem,calc(100vw-1rem))] min-w-56 gap-3"
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          panelRef.current?.querySelector<HTMLElement>('[data-popconfirm="cancel"]')?.focus()
        }}
      >
        <div className="flex items-start gap-2.5">
          <Icon aria-hidden className={cn('mt-px size-4 shrink-0', CONFIRM_ICON_TONE[tone])} />
          <div className="flex min-w-0 flex-col gap-1">
            <p id={titleId} className="m-0 text-[length:var(--lumi-fs-label)] leading-snug font-medium text-popover-foreground">{title}</p>
            {description && <p id={descriptionId} className="m-0 text-[length:var(--lumi-fs-meta)] leading-relaxed text-muted-foreground">{description}</p>}
          </div>
        </div>
        <div className="flex items-center justify-end gap-2">
          <LumiButton
            data-popconfirm="cancel"
            size="sm"
            appearance="outline"
            label={cancelText ?? t('lumi.common.cancel', 'Cancel')}
            onClick={() => change(false)}
          />
          <LumiButton
            size="sm"
            appearance={tone === 'danger' ? 'danger' : 'solid'}
            label={confirmText ?? t('lumi.common.confirm', 'Confirm')}
            onClick={() => {
              confirmed.current = true
              onConfirm?.()
              change(false)
            }}
          />
        </div>
      </PopoverContent>
    </Popover>
  )
}
