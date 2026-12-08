import type { ReactElement, ReactNode, RefObject } from 'react'
import type { DialogProps, DrawerProps } from '../catalog/types-public.js'
import type { OutlineIconComponent } from '../icons.js'
import { Children, useLayoutEffect, useRef, useState } from 'react'
import { CheckCircleIcon, HelpCircleIcon, InfoIcon, LumiIcon, WarningIcon, XIcon } from '../icons.js'
import { Button } from '../internal/shadcn/button.js'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../internal/shadcn/dialog.js'
import { Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerFooter, DrawerHeader, DrawerTitle } from '../internal/shadcn/drawer.js'
import { Spinner } from '../internal/shadcn/spinner.js'
import { cn } from '../internal/utils.js'
import { useControllableValue } from './control.js'
import { useRestoreFocus } from './restore-focus.js'
import { LumiScrollArea } from './scroll-area.js'
import { useUiText } from './text.js'

interface HostProps { 'className'?: string, 'children'?: ReactNode, 'data-testid'?: string }

/**
 * Host-side composition slots. Absent from DialogProps / DrawerProps, so a JSON
 * document can never reach them — only a host composing elements can.
 */
interface OverlaySlots {
  /** Leading footer content, e.g. an unsaved marker. */
  footerStart?: ReactNode
  /** Trailing footer controls, replacing the declared confirm/cancel pair. */
  footerEnd?: ReactNode
}

interface DialogChrome {
  /**
   * `headless` keeps the modal — focus trap, Escape, outside click, restore
   * focus, and the title and description as its accessible name — but draws
   * no visible header, close button, scrolling band or footer, so the body
   * brings its own.
   */
  chrome?: 'default' | 'headless'
}

type DialogTone = NonNullable<DialogProps['tone']>

const CONFIRM_GLYPH: Partial<Record<DialogTone, OutlineIconComponent>> = {
  danger: WarningIcon,
  warning: WarningIcon,
  info: InfoIcon,
  success: CheckCircleIcon,
}
// The same soft tints as an empty state: the tint behind, the text-safe tier on the glyph.
const CONFIRM_TINT: Partial<Record<DialogTone, string>> = {
  info: 'bg-(--lumi-info)/10 text-(--lumi-text-info)',
  success: 'bg-(--lumi-success)/10 text-(--lumi-text-success)',
  warning: 'bg-(--lumi-warning)/14 text-(--lumi-text-warning)',
  danger: 'bg-(--lumi-danger)/10 text-(--lumi-text-danger)',
}

function ConfirmMedia({ tone, icon, question }: { tone: DialogTone | undefined, icon: string | undefined, question: boolean }): ReactElement {
  // An untoned dialog that offers a way back asks a question; one that only acknowledges informs.
  const Glyph = (tone && CONFIRM_GLYPH[tone]) ?? (question ? HelpCircleIcon : InfoIcon)
  const glyph = <Glyph aria-hidden focusable="false" />
  return (
    <span aria-hidden data-slot="dialog-media" className={cn('flex size-10 shrink-0 items-center justify-center rounded-panel [&_svg]:size-5', (tone && CONFIRM_TINT[tone]) ?? 'bg-muted text-muted-foreground')}>
      {icon ? <LumiIcon name={icon} fallback={glyph} /> : glyph}
    </span>
  )
}

type DialogAutoFocus = (event: Event) => void

const DIALOG_FOCUSABLE_SELECTOR = 'a[href], area[href], button, input, select, textarea, iframe, details > summary, [tabindex], [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="combobox"], [role="checkbox"], [role="radio"], [role="switch"], [role="slider"], [role="spinbutton"], [role="listbox"]'
const DIALOG_ATTRIBUTE_FILTER = ['disabled', 'hidden', 'inert', 'aria-hidden', 'aria-disabled', 'readonly', 'tabindex', 'type', 'role', 'contenteditable']

function isDialogCandidateVisible(element: HTMLElement, body: HTMLElement, cache: Map<HTMLElement, boolean>): boolean {
  if (element.tabIndex < 0 || element.matches(':disabled, input[type="hidden"]') || element.closest('[hidden], [inert], [aria-hidden="true"], [aria-disabled="true"]'))
    return false
  const chain: HTMLElement[] = []
  let visible = true
  for (let ancestor: HTMLElement | null = element; ancestor; ancestor = ancestor.parentElement) {
    const cached = cache.get(ancestor)
    if (cached !== undefined) {
      visible = cached
      break
    }
    const style = getComputedStyle(ancestor)
    if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse') {
      cache.set(ancestor, false)
      visible = false
      break
    }
    chain.push(ancestor)
    if (ancestor === body)
      break
  }
  for (const node of chain)
    cache.set(node, visible)
  return visible
}

function dialogFocusCandidates(body: HTMLElement, stopAtFirst = false): HTMLElement[] {
  const visibilityCache = new Map<HTMLElement, boolean>()
  const result: HTMLElement[] = []
  for (const element of body.querySelectorAll<HTMLElement>(DIALOG_FOCUSABLE_SELECTOR)) {
    if (!isDialogCandidateVisible(element, body, visibilityCache))
      continue
    result.push(element)
    if (stopAtFirst)
      break
  }
  return result
}

function DialogBody({ open, autoFocusRef, children }: { open: boolean, autoFocusRef: RefObject<DialogAutoFocus | null>, children: ReactNode }): ReactElement {
  const viewportRef = useRef<HTMLDivElement>(null)
  const [textOnly, setTextOnly] = useState(true)
  useLayoutEffect(() => {
    const viewport = viewportRef.current
    const content = viewport?.closest<HTMLElement>('[data-slot="dialog-content"]')
    if (!open || !viewport || !content)
      return
    const owner = viewport.ownerDocument
    const win = owner.defaultView ?? globalThis
    let waitingForField = false
    let observingAttributes = false
    let rafId: number | undefined
    let trailingRefresh = false
    let refresh: () => void = () => {}
    const scheduleRefresh = (): void => {
      if (rafId !== undefined) {
        trailingRefresh = true
        return
      }
      refresh()
      if (typeof win.requestAnimationFrame === 'function') {
        rafId = win.requestAnimationFrame(() => {
          rafId = undefined
          if (trailingRefresh) {
            trailingRefresh = false
            refresh()
          }
        })
      }
    }
    const observer = new MutationObserver(scheduleRefresh)
    const observe = (attributes: boolean): void => {
      if (observingAttributes === attributes)
        return
      observingAttributes = attributes
      observer.disconnect()
      observer.observe(viewport, attributes
        ? { childList: true, subtree: true, attributes: true, attributeFilter: DIALOG_ATTRIBUTE_FILTER }
        : { childList: true, subtree: true })
    }
    const stopWaiting = (): void => {
      waitingForField = false
      observe(false)
    }
    const handleFocus = (event: FocusEvent): void => {
      if (event.target === viewport || event.target === content)
        return
      if (event.target instanceof Node && content.contains(event.target)) {
        stopWaiting()
      }
      else {
        queueMicrotask(() => {
          if (owner.activeElement !== viewport && owner.activeElement !== content)
            stopWaiting()
        })
      }
    }
    refresh = (): void => {
      const hasForm = Boolean(viewport.querySelector('form, [data-slot="field"]'))
      const candidates = !waitingForField && hasForm ? [] : dialogFocusCandidates(viewport, !waitingForField)
      const passive = !hasForm && candidates.length === 0
      const tabIndex = passive ? 0 : -1
      if (viewport.tabIndex !== tabIndex)
        viewport.tabIndex = tabIndex
      setTextOnly(passive)
      if (!waitingForField)
        return
      if (owner.activeElement !== viewport && owner.activeElement !== content) {
        stopWaiting()
        return
      }
      const field = candidates.find(element => element.closest('form, [data-slot="field"]')
        && !element.matches('[readonly]')
        && (element.matches('input, select, textarea, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="combobox"], [role="checkbox"], [role="radio"], [role="switch"], [role="slider"], [role="spinbutton"], [role="listbox"]') || element.closest('[data-slot="field"]')))
      if (field) {
        field.focus()
        if (owner.activeElement === field)
          stopWaiting()
      }
      else if (hasForm && owner.activeElement === viewport) {
        content.focus({ preventScroll: true })
      }
    }
    refresh()
    observer.observe(viewport, { childList: true, subtree: true })
    autoFocusRef.current = (event) => {
      waitingForField = true
      if (viewport.querySelector('form, [data-slot="field"]')) {
        event.preventDefault()
        content.focus({ preventScroll: true })
        refresh()
      }
      if (waitingForField)
        observe(true)
    }
    owner.addEventListener('focusin', handleFocus)
    owner.addEventListener('keydown', stopWaiting, true)
    owner.addEventListener('pointerdown', stopWaiting, true)
    return () => {
      autoFocusRef.current = null
      if (rafId !== undefined && typeof win.cancelAnimationFrame === 'function')
        win.cancelAnimationFrame(rafId)
      observer.disconnect()
      owner.removeEventListener('focusin', handleFocus)
      owner.removeEventListener('keydown', stopWaiting, true)
      owner.removeEventListener('pointerdown', stopWaiting, true)
    }
  }, [open, autoFocusRef])
  return (
    <LumiScrollArea
      className="lumi-overlay-body-box"
      viewportRef={viewportRef}
      viewportProps={{ 'tabIndex': textOnly ? 0 : -1, 'data-slot': 'lumi-overlay-body' }}
      contentStyle={{ boxShadow: textOnly ? undefined : 'none' }}
    >
      {children}
    </LumiScrollArea>
  )
}

export function LumiDialog(props: DialogProps & OverlaySlots & DialogChrome & HostProps): ReactElement {
  const { chrome, open, defaultOpen, onOpenChange, title, description, size, tone, icon, confirmText, cancelText, loading, onConfirm, onCancel, footerStart, footerEnd, children, className } = props
  const [currentOpen, setCurrentOpen] = useControllableValue(open, defaultOpen ?? false, onOpenChange)
  const focus = useRestoreFocus(currentOpen)
  const bodyAutoFocus = useRef<DialogAutoFocus | null>(null)
  // Every way out but the confirm button is a cancel: the Cancel button, the
  // close icon, Escape, a click outside. None of them works while the confirm
  // is still running. `open` is written first, so a `cancel` handler reads it closed.
  const close = (): void => {
    if (loading)
      return
    setCurrentOpen(false)
    onCancel?.()
  }
  const change = (next: boolean): void => {
    if (next)
      setCurrentOpen(true)
    else
      close()
  }
  const hasBody = Children.toArray(children).length > 0
  if (chrome === 'headless') {
    return (
      <Dialog open={currentOpen} onOpenChange={change}>
        <DialogContent
          className={className}
          data-size={size ?? 'md'}
          data-chrome="headless"
          data-testid={props['data-testid']}
          showCloseButton={false}
          onOpenAutoFocus={focus.capture}
          onCloseAutoFocus={focus.restore}
        >
          <DialogHeader className="sr-only">
            <DialogTitle>{title}</DialogTitle>
            {description && <DialogDescription>{description}</DialogDescription>}
          </DialogHeader>
          <div className="lumi-dialog-headless" data-slot="dialog-headless">{children}</div>
        </DialogContent>
      </Dialog>
    )
  }
  // Without a body the dialog is a confirmation: one compact block whose own
  // buttons are the way out, so it drops the scrolling band and the close icon.
  const confirm = !hasBody && Boolean(confirmText || cancelText || footerEnd)
  const heading = (
    <>
      <DialogTitle>{title}</DialogTitle>
      {description && <DialogDescription>{description}</DialogDescription>}
    </>
  )
  return (
    <Dialog open={currentOpen} onOpenChange={change}>
      <DialogContent
        className={className}
        data-testid={props['data-testid']}
        data-size={size ?? (confirm ? undefined : 'md')}
        data-layout={confirm ? 'confirm' : undefined}
        data-tone={tone}
        showCloseButton={!confirm}
        onOpenAutoFocus={(event) => {
          focus.capture()
          bodyAutoFocus.current?.(event)
        }}
        onCloseAutoFocus={focus.restore}
      >
        <DialogHeader>
          {confirm && icon !== false
            ? (
                <>
                  <ConfirmMedia tone={tone} icon={icon} question={Boolean(cancelText)} />
                  {/* Short text centres on the icon; taller text hangs from its top edge. */}
                  <div data-slot="dialog-heading" className="flex min-h-10 min-w-0 flex-1 flex-col justify-center gap-1">{heading}</div>
                </>
              )
            : heading}
        </DialogHeader>
        {/* Three bands: the header names it, the body scrolls, the footer keeps
            the commit in reach however long the body runs. */}
        {hasBody && <DialogBody open={currentOpen} autoFocusRef={bodyAutoFocus}>{children}</DialogBody>}
        {(confirmText || cancelText || footerStart || footerEnd) && (
          <DialogFooter>
            {footerStart && <div className="mr-auto flex items-center gap-2">{footerStart}</div>}
            {footerEnd ?? (
              <>
                {cancelText && <Button type="button" variant="outline" disabled={loading} onClick={close}>{cancelText}</Button>}
                {confirmText && (
                  <Button type="button" variant={tone === 'danger' ? 'destructive' : 'default'} disabled={loading} onClick={onConfirm}>
                    {loading && <Spinner data-icon="inline-start" />}
                    {confirmText}
                  </Button>
                )}
              </>
            )}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  )
}

export function LumiDrawer(props: DrawerProps & OverlaySlots & HostProps): ReactElement {
  const { t } = useUiText()
  const { open, defaultOpen, onOpenChange, title, description, side = 'right', size = 'md', footerStart, footerEnd, children, className } = props
  const [currentOpen, setCurrentOpen] = useControllableValue(open, defaultOpen ?? false, onOpenChange)
  const focus = useRestoreFocus(currentOpen)
  return (
    <Drawer open={currentOpen} onOpenChange={setCurrentOpen} direction={side} handleOnly>
      <DrawerContent className={cn('outline-none', className)} data-size={size} data-vaul-no-drag="" onOpenAutoFocus={focus.capture} onCloseAutoFocus={focus.restore}>
        <DrawerClose asChild><Button type="button" variant="ghost" size="icon-sm" className="absolute" aria-label={t('lumi.drawer.close', 'Close drawer')}><XIcon className="size-4" /></Button></DrawerClose>
        <DrawerHeader>
          <DrawerTitle>{title}</DrawerTitle>
          {description && <DrawerDescription>{description}</DrawerDescription>}
        </DrawerHeader>
        {/* The body scrolls on its own, so it must be reachable by keyboard. */}
        <LumiScrollArea className="lumi-overlay-body-box flex-1" viewportProps={{ 'tabIndex': 0, 'data-slot': 'lumi-overlay-body' }} contentClassName="focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">{children}</LumiScrollArea>
        {/* The commit keeps the trailing edge whether or not footerStart is showing. */}
        {(footerStart || footerEnd) && (
          <DrawerFooter className="flex-row items-center justify-end">
            {footerStart && <div className="mr-auto flex items-center gap-2">{footerStart}</div>}
            {footerEnd}
          </DrawerFooter>
        )}
      </DrawerContent>
    </Drawer>
  )
}
