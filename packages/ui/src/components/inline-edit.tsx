import type { FocusEvent, KeyboardEvent, MouseEvent, ReactElement, ReactNode } from 'react'
import type { Option, OptionValue } from '../catalog/types-public.js'
import { Children, useCallback, useEffect, useRef, useState } from 'react'
import { PencilIcon } from '../icons.js'
import { cn } from '../internal/utils.js'
import { EMPTY_TEXT } from './control.js'
import { LumiInput, LumiNumberInput, LumiSelect } from './controls.js'
import { useUiText } from './text.js'

/** Built-in editor variants supported by {@link LumiInlineEdit}. */
export type InlineEditType = 'text' | 'number' | 'select'

/** Context passed to a render-prop editor inside {@link LumiInlineEdit}. */
export interface InlineEditRenderProps<T = unknown> {
  value: T
  onChange: (value: T) => void
  commit: (value?: T) => void
  cancel: () => void
  disabled: boolean
}

/** Props for {@link LumiInlineEdit}. */
export interface LumiInlineEditProps<T = unknown> {
  'value'?: T
  'display'?: ReactNode
  'type'?: InlineEditType
  'options'?: readonly Option[]
  'placeholder'?: string
  'min'?: number
  'max'?: number
  'step'?: number
  'precision'?: number
  'align'?: 'start' | 'end'
  'disabled'?: boolean
  'readonly'?: boolean
  'ariaLabel'?: string
  'className'?: string
  'data-testid'?: string
  'onSave'?: ((value: T) => void | Promise<unknown>) | undefined
  'children'?: ReactNode | ((props: InlineEditRenderProps<T>) => ReactNode)
}

const FOCUSABLE_EDITOR = 'input, textarea, select, [contenteditable="true"], [role="combobox"]'
const FLOATING_PORTAL = '[data-radix-popper-content-wrapper], [data-slot="select-content"], [data-slot="popover-content"], [data-slot="dialog-content"]'

function isBlank(value: unknown): boolean {
  return value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0)
}

function sameValue(next: unknown, current: unknown): boolean {
  return next === current || (next === '' && (current === null || current === undefined))
}

/**
 * Click-to-edit cell or text value that keeps its resting trigger in flow so
 * switching to edit mode never shifts table column widths, while overlaying a
 * built-in (`text`, `number`, `select`) or composable child control.
 */
export function LumiInlineEdit<T = unknown>(props: LumiInlineEditProps<T>): ReactElement {
  const { t } = useUiText()
  const {
    value,
    display,
    type,
    options,
    placeholder,
    min,
    max,
    step,
    precision,
    align = 'start',
    disabled,
    readonly,
    ariaLabel,
    className,
    'data-testid': testId,
    onSave,
    children,
  } = props

  const hasRenderChild = typeof children === 'function'
  const hasCustomChild = hasRenderChild || Children.count(children) > 0
  const kind: InlineEditType | 'custom' = hasCustomChild
    ? 'custom'
    : (type ?? (options ? 'select' : typeof value === 'number' ? 'number' : 'text'))

  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState<unknown>(value)
  // Wrap pending values so `null`/`undefined` can be represented as an active save.
  const [pending, setPending] = useState<{ value: unknown }>()

  const triggerRef = useRef<HTMLButtonElement>(null)
  const editorRef = useRef<HTMLSpanElement>(null)
  const draftRef = useRef<unknown>(value)
  const valueRef = useRef<unknown>(value)
  const initialValueRef = useRef<unknown>(value)
  const committedRef = useRef(false)

  valueRef.current = value

  const runSave = useCallback((next: T) => {
    if (!onSave)
      return
    setPending({ value: next })
    Promise.resolve(onSave(next)).catch(() => {}).finally(() => setPending(undefined))
  }, [onSave])

  const updateDraft = useCallback((next: unknown) => {
    draftRef.current = next
    setDraft(next)
  }, [])

  const restoreTriggerFocus = useCallback(() => {
    queueMicrotask(() => triggerRef.current?.focus())
  }, [])

  const commit = useCallback((next: T, restoreFocus = false) => {
    if (committedRef.current)
      return
    committedRef.current = true
    setEditing(false)
    if (restoreFocus)
      restoreTriggerFocus()
    if (!sameValue(next, initialValueRef.current))
      runSave(next)
  }, [restoreTriggerFocus, runSave])

  const cancel = useCallback((restoreFocus = false) => {
    if (committedRef.current)
      return
    committedRef.current = true
    setEditing(false)
    if (restoreFocus)
      restoreTriggerFocus()
  }, [restoreTriggerFocus])

  const openEditor = (): void => {
    if (disabled || readonly || pending)
      return
    committedRef.current = false
    initialValueRef.current = value
    const initialDraft = kind === 'text'
      ? (value === null || value === undefined ? '' : String(value))
      : kind === 'number'
        ? (typeof value === 'number' ? value : (isBlank(value) ? null : Number(value)))
        : value
    draftRef.current = initialDraft
    setDraft(initialDraft)
    setEditing(true)
  }

  useEffect(() => {
    if (!editing || kind === 'select')
      return
    const host = editorRef.current
    if (!host)
      return
    const focusable = host.querySelector<HTMLElement>(FOCUSABLE_EDITOR)
    if (focusable) {
      focusable.focus()
      if (focusable instanceof HTMLInputElement && focusable.type !== 'number')
        focusable.select()
    }
  }, [editing, kind])

  useEffect(() => {
    if (!editing || kind !== 'custom')
      return
    const onPointerDown = (event: PointerEvent): void => {
      const target = event.target
      if (!(target instanceof Node))
        return
      if (editorRef.current?.contains(target))
        return
      if (target instanceof Element && target.closest(FLOATING_PORTAL))
        return
      if (hasRenderChild) {
        commit(draftRef.current as T, false)
        return
      }
      if (committedRef.current)
        return
      committedRef.current = true
      setEditing(false)
      if (!sameValue(valueRef.current, initialValueRef.current))
        runSave(valueRef.current as T)
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => document.removeEventListener('pointerdown', onPointerDown, true)
  }, [commit, editing, hasRenderChild, kind, runSave])

  const resolveDisplay = (target: unknown): ReactNode => {
    if (options) {
      const found = options.find(option => option.value === target)
      return found ? found.label : EMPTY_TEXT
    }
    return isBlank(target) ? EMPTY_TEXT : String(target)
  }

  const shownDisplay: ReactNode = pending
    ? resolveDisplay(pending.value)
    : (display !== undefined ? display : resolveDisplay(value))

  if (readonly)
    return <span className={cn('lumi-inline-edit__text', className)} data-testid={testId}>{shownDisplay}</span>

  const editTitle = t('lumi.table.editCell', 'Edit {name}', { name: ariaLabel ?? '' }).trim()
  const label = ariaLabel ?? editTitle

  const stop = {
    onClick: (event: MouseEvent<HTMLElement>) => event.stopPropagation(),
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => event.stopPropagation(),
  }

  const handleEditorMouseDown = (event: MouseEvent<HTMLSpanElement>): void => {
    if (kind !== 'text' && kind !== 'number')
      return
    // Keep focus inside the input when clicking stepper or clear buttons.
    if (event.target instanceof Element && event.target.closest('button'))
      event.preventDefault()
  }

  const handleEditorBlur = (event: FocusEvent<HTMLSpanElement>): void => {
    if (kind !== 'text' && kind !== 'number')
      return
    const nextFocus = event.relatedTarget
    if (nextFocus instanceof Node && editorRef.current?.contains(nextFocus))
      return
    commit(draftRef.current as T, false)
  }

  const handleEditorKeyDown = (event: KeyboardEvent<HTMLSpanElement>): void => {
    event.stopPropagation()
    if (kind === 'select') {
      if (event.key === 'Escape') {
        event.preventDefault()
        cancel(true)
      }
      return
    }
    if (event.key === 'Escape') {
      event.preventDefault()
      cancel(true)
      return
    }
    if (event.key !== 'Enter')
      return
    if (kind === 'custom') {
      const target = event.target
      if (!(target instanceof HTMLInputElement) || target.matches('[role="combobox"]'))
        return
      event.preventDefault()
      if (hasRenderChild) {
        commit(draftRef.current as T, true)
        return
      }
      if (committedRef.current)
        return
      committedRef.current = true
      setEditing(false)
      restoreTriggerFocus()
      if (!sameValue(valueRef.current, initialValueRef.current))
        runSave(valueRef.current as T)
      return
    }
    event.preventDefault()
    commit(draftRef.current as T, true)
  }

  const renderEditor = (): ReactNode => {
    if (kind === 'custom') {
      return hasRenderChild
        ? (children as (ctx: InlineEditRenderProps<T>) => ReactNode)({
            value: draft as T,
            onChange: next => updateDraft(next),
            commit: (next?: T) => commit((next === undefined ? draftRef.current : next) as T, false),
            cancel: () => cancel(false),
            disabled: Boolean(pending),
          })
        : children
    }
    if (kind === 'select') {
      return (
        <LumiSelect
          size="sm"
          value={(draft ?? null) as OptionValue | null}
          options={options ? [...options] : []}
          placeholder={placeholder}
          ariaLabel={label}
          defaultOpen
          onOpenChange={(open) => {
            if (!open)
              cancel(false)
          }}
          onChange={next => commit(next as T, false)}
        />
      )
    }
    if (kind === 'number') {
      return (
        <LumiNumberInput
          size="sm"
          value={typeof draft === 'number' && Number.isFinite(draft) ? draft : null}
          min={min}
          max={max}
          step={step}
          precision={precision}
          placeholder={placeholder}
          ariaLabel={label}
          onChange={next => updateDraft(next)}
        />
      )
    }
    return (
      <LumiInput
        size="sm"
        value={String(draft ?? '')}
        placeholder={placeholder}
        ariaLabel={label}
        onChange={next => updateDraft(next)}
      />
    )
  }

  return (
    <span
      className={cn('lumi-inline-edit', className)}
      data-slot="inline-edit"
      data-kind={kind}
      data-align={align}
      data-editing={editing || undefined}
      data-testid={testId}
      {...stop}
    >
      <button
        ref={triggerRef}
        type="button"
        className="lumi-inline-edit__value"
        data-hidden={editing || undefined}
        aria-hidden={editing || undefined}
        tabIndex={editing ? -1 : undefined}
        disabled={disabled || Boolean(pending)}
        title={editTitle}
        aria-label={editTitle}
        onClick={openEditor}
      >
        <span className="lumi-inline-edit__text">{shownDisplay}</span>
        <PencilIcon aria-hidden className="lumi-inline-edit__hint" />
      </button>
      {editing && (
        <span
          ref={editorRef}
          className="lumi-inline-edit__editor"
          onMouseDown={handleEditorMouseDown}
          onBlur={handleEditorBlur}
          onKeyDown={handleEditorKeyDown}
        >
          {renderEditor()}
        </span>
      )}
    </span>
  )
}
