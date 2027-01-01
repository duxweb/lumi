import type { ColumnDef, ExpandedState, Row, RowSelectionState, SortingState, TableOptions } from '@tanstack/react-table'
import type { CSSProperties, FormEvent, ReactElement, ReactNode, PointerEvent as ReactPointerEvent } from 'react'
import type { AlertProps, BadgeProps, BadgeTone, DescriptionListProps, LightboxItem, PaginationProps, TableAction, TableColumn, TableProps, TextProps } from '../catalog/types-public.js'
import type { LumiDataTableFeatures } from '../internal/data-table/features.js'
import type { FixedPin, FixedSide } from '../internal/fixed-columns.js'
import type { TableNumberOptions } from '../internal/number-format.js'
import type { InlineEditType } from './inline-edit.js'
import { functionalUpdate, useTable } from '@tanstack/react-table'
import { createContext, Fragment, memo, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AlertCircleIcon, ArrowDownIcon, ArrowUpDownIcon, ArrowUpIcon, CheckCircleIcon, CheckIcon, CopyIcon, ImageIcon, InfoIcon, LumiIcon, MoreHorizontalIcon, MoreVerticalIcon, XIcon } from '../icons.js'
import { lumiDataTableFeatures } from '../internal/data-table/features.js'
import { aggregateValues } from '../internal/decimal.js'
import { fixedCellProps, fixedSide, orderFixedColumns, pinCells, useFixedColumns } from '../internal/fixed-columns.js'
import { currencyPrecision, formatTableNumber } from '../internal/number-format.js'
import { paginationRange } from '../internal/pagination-range.js'
import { RowActionsContext } from '../internal/row-actions.js'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '../internal/shadcn/alert.js'
import { Badge } from '../internal/shadcn/badge.js'
import { Button } from '../internal/shadcn/button.js'
import { Checkbox } from '../internal/shadcn/checkbox.js'
import { Input } from '../internal/shadcn/input.js'
import { Pagination, PaginationContent, PaginationItem, PaginationLink, PaginationNext, PaginationPrevious } from '../internal/shadcn/pagination.js'
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from '../internal/shadcn/popover.js'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../internal/shadcn/select.js'
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow, TableScrollOwnedContext } from '../internal/shadcn/table.js'
import { cn } from '../internal/utils.js'
import { LumiAvatar, readAvatar } from './avatar.js'
import { copyText } from './code-block.js'
import { EMPTY_TEXT, FIELD_TRIGGER_CLASS, MENU_PANEL_CLASS, MENU_SCROLL_CLASS, OPTION_CLASS, text } from './control.js'
import { LumiSwitch } from './controls.js'
import { LumiEmpty } from './empty.js'
import { LumiInlineEdit } from './inline-edit.js'
import { LumiLightbox } from './media.js'
import { LumiSkeletonShape } from './skeleton.js'
import { useUiText } from './text.js'
import { OverflowText } from './tooltip-hint.js'
import { treeGuides } from './tree-utils.js'

interface HostProps { 'className'?: string, 'children'?: ReactNode, 'data-testid'?: string, 'role'?: string }

const serializeRowId = (key: string | number): string => `${typeof key}:${String(key)}`

const badgeVariant = (tone: BadgeTone | undefined, appearance: BadgeProps['appearance']): 'default' | 'secondary' | 'outline' | 'destructive' => tone === 'danger' ? 'destructive' : appearance === 'outline' ? 'outline' : appearance === 'solid' && tone === 'primary' ? 'default' : 'secondary'

/** Host-side composition slot; absent from BadgeProps, so JSON cannot set it. */
interface BadgeSlots {
  /**
   * Leads the label with a dot in the badge's own tone. Used where a badge is a
   * status rather than a count, so the row reads as a state at a glance.
   */
  dot?: boolean
}

/** Marks the stand-in id of a row that lacks its `rowKey`. */
const UNKEYED_ROW = '\u0000row:'

type TableRowData = Record<string, unknown>

/** A tree table row's sub-rows: its non-empty `childrenField` array. */
function subRowsOf(row: TableRowData, field: string): TableRowData[] | undefined {
  const value = row[field]
  return Array.isArray(value) && value.length > 0 ? value as TableRowData[] : undefined
}

/** Every row of a tree, depth first, with its level. */
function flattenRows(rows: readonly TableRowData[], field: string | undefined): Array<{ row: TableRowData, depth: number, index: number, parent: string | undefined }> {
  const out: Array<{ row: TableRowData, depth: number, index: number, parent: string | undefined }> = []
  const walk = (list: readonly TableRowData[], depth: number, parent: string | undefined): void => list.forEach((row, index) => {
    out.push({ row, depth, index, parent })
    const children = field ? subRowsOf(row, field) : undefined
    if (children)
      walk(children, depth + 1, String(out.length - 1))
  })
  walk(rows, 0, undefined)
  return out
}

/**
 * The connector segments of a tree row, one per level above it, from the
 * ancestors' sibling positions (does a later sibling continue the line?).
 */
function rowGuides(row: Row<LumiDataTableFeatures, TableRowData>, roots: readonly Row<LumiDataTableFeatures, TableRowData>[]): ReturnType<typeof treeGuides> {
  const chain: Row<LumiDataTableFeatures, TableRowData>[] = []
  for (let current: Row<LumiDataTableFeatures, TableRowData> | undefined = row; current; current = current.getParentRow())
    chain.unshift(current)
  const isLast = (node: Row<LumiDataTableFeatures, TableRowData>): boolean => {
    const siblings = node.getParentRow()?.subRows ?? roots
    return siblings.at(-1)?.id === node.id
  }
  return treeGuides(chain.slice(0, -1).map(node => !isLast(node)), isLast(row))
}

export function LumiBadge(props: BadgeProps & BadgeSlots & HostProps): ReactElement {
  const { label, tone = 'neutral', appearance = 'soft', dot, children, ...rest } = props
  return (
    <Badge {...rest} variant={badgeVariant(tone, appearance)} data-tone={tone} data-appearance={appearance}>
      {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden data-slot="badge-dot" />}
      {label ?? children}
    </Badge>
  )
}

export function LumiText(props: TextProps & HostProps): ReactElement {
  const { text: value, variant, className, children, ...rest } = props
  const kind = variant ?? 'body'
  if (kind === 'code')
    return <code {...rest} data-slot="text" data-variant="code" className={cn('w-fit self-start rounded bg-muted px-1.5 py-0.5 font-mono text-[0.9em]', className)}>{value ?? children}</code>
  return (
    <p
      {...rest}
      data-slot="text"
      data-variant={kind}
      className={cn(
        'm-0 max-w-[68ch] whitespace-pre-line break-words',
        kind === 'caption' ? 'text-[length:var(--lumi-fs-caption)] text-muted-foreground' : kind === 'lead' ? 'text-base leading-relaxed text-muted-foreground' : 'text-sm leading-relaxed',
        kind === 'muted' && 'text-muted-foreground',
        kind === 'body' && 'text-foreground',
        className,
      )}
    >
      {value ?? children}
    </p>
  )
}

export function LumiAlert(props: AlertProps & HostProps): ReactElement {
  const { t } = useUiText()
  const { tone = 'neutral', title, message, closable, onClose, children, role, ...rest } = props
  const content = message ?? children
  const Icon = tone === 'success' ? CheckCircleIcon : tone === 'info' ? InfoIcon : AlertCircleIcon
  return (
    <Alert {...rest} role={role ?? (tone === 'danger' ? 'alert' : 'status')} variant={tone === 'danger' ? 'destructive' : 'default'} data-tone={tone}>
      <Icon />
      {title && <AlertTitle>{title}</AlertTitle>}
      {content != null && content !== false && content !== '' && <AlertDescription>{content}</AlertDescription>}
      {closable && <AlertAction><Button type="button" variant="ghost" size="icon-sm" aria-label={t('lumi.common.close', 'Close')} onClick={onClose}><XIcon /></Button></AlertAction>}
    </Alert>
  )
}

function cellValue(row: Record<string, unknown>, field: string, valueMap?: Record<string, string>): ReactNode {
  const value = row[field]
  if (value === null || value === undefined)
    return null
  if (typeof value === 'object')
    return JSON.stringify(value)
  // `valueMap` turns a stored code into what a reader calls it. That is not a
  // badge's job — a plain column carrying `cod` needs it just as much.
  return valueMap?.[String(value)] ?? String(value)
}

function stringValue(row: Record<string, unknown>, field: string | undefined): string | undefined {
  if (!field)
    return undefined
  const value = row[field]
  return typeof value === 'string' || typeof value === 'number' ? String(value) : undefined
}

const MAX_INTL_CACHE = 200
const dateTimeFormatCache = new Map<string, Intl.DateTimeFormat>()

function cachedDateTimeFormat(locale: string, key: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const fullKey = `${locale}\0${key}`
  const hit = dateTimeFormatCache.get(fullKey)
  if (hit)
    return hit
  const instance = new Intl.DateTimeFormat(locale, options)
  if (dateTimeFormatCache.size >= MAX_INTL_CACHE) {
    const oldest = dateTimeFormatCache.keys().next().value
    if (oldest !== undefined)
      dateTimeFormatCache.delete(oldest)
  }
  dateTimeFormatCache.set(fullKey, instance)
  return instance
}

const SHORT_DATETIME_OPTIONS: Intl.DateTimeFormatOptions = { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }
const FULL_DATETIME_OPTIONS: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' }

const NON_FINITE_TEXT = /^(?:[+-]?infinity|nan|undefined)$/i

function numericColumn(column: TableColumn): column is TableColumn & { kind: NonNullable<TableNumberOptions['kind']> } {
  return column.kind === 'number' || column.kind === 'percent' || column.kind === 'currency'
}

function summaryValue(column: TableColumn, rows: readonly TableRowData[], locale: string, grand?: TableProps['grandSummary']): string | undefined {
  const { field, kind, summary } = column
  if (summary === 'none' || (grand && !Object.hasOwn(grand, field)))
    return undefined
  let value = grand?.[field]
  if (!grand) {
    if (!summary)
      return undefined
    // Round the final average once. Percent display places are two positions
    // farther into the raw ratio. Never add expanded children to their parent.
    const precision = column.precision === undefined
      ? kind === 'currency' && summary === 'avg' ? currencyPrecision(column.currency, locale) : undefined
      : column.precision + (kind === 'percent' ? 2 : 0)
    value = aggregateValues(rows.map(row => row[field]), summary, { numeric: numericColumn(column), ...(precision !== undefined && { precision }) })
  }
  const options: TableNumberOptions = summary === 'count'
    ? { precision: 0, thousands: column.thousands }
    : numericColumn(column) ? column : { ...column, kind: 'number' }
  return formatTableNumber(value, options, locale) ?? EMPTY_TEXT
}

/**
 * A timestamp column is scanned, not read: `08/10 07:00` in a fixed width lets
 * the eye compare rows, where a full locale date wraps and pushes the columns
 * that matter off the screen. The complete value stays in `title` and
 * `dateTime` for anyone who needs it.
 */
function dateTimeCell(row: Record<string, unknown>, column: TableColumn, locale: string): ReactNode {
  const raw = row[column.field]
  const value = typeof raw === 'string' || typeof raw === 'number' ? raw : undefined
  if (value === undefined)
    return null
  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime()))
    return String(value)
  const parts = cachedDateTimeFormat(locale, 'short', SHORT_DATETIME_OPTIONS).formatToParts(parsed)
  const part = (type: Intl.DateTimeFormatPartTypes): string => parts.find(entry => entry.type === type)?.value ?? ''
  const full = cachedDateTimeFormat(locale, 'full', FULL_DATETIME_OPTIONS).format(parsed)
  return (
    <time className="tabular-nums text-muted-foreground" dateTime={parsed.toISOString()} title={full}>
      {`${part('month')}/${part('day')} ${part('hour')}:${part('minute')}`}
    </time>
  )
}

const columnFixed = (column: TableColumn | undefined): TableColumn['fixed'] => column?.fixed === 'left' || column?.fixed === 'right' ? column.fixed : undefined

// A table scrolls in its own viewport, or in a host's that owns its scrolling.
const tableScrollBox = (table: HTMLTableElement): HTMLElement | null => table.closest<HTMLElement>('.lumi-scroll-area__viewport')

const columnAlign = (column: TableColumn): TableColumn['align'] => column.align ?? (numericColumn(column) || column.kind === 'date' || column.kind === 'datetime' ? 'right' : undefined)

function columnCellStyle(column: TableColumn): CSSProperties {
  const textAlign = columnAlign(column)
  if (column.width === undefined)
    return { textAlign }
  if (column.truncate)
    return { width: column.width, minWidth: column.width, maxWidth: column.width, textAlign }
  if (column.kind === 'metrics')
    return { width: column.width, minWidth: column.width, textAlign }
  return { width: column.width, textAlign }
}

const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i

const ENTITY_IMAGE_SIZE = {
  square: 'size-9',
  landscape: 'h-9 w-14',
  portrait: 'h-10 w-8',
} as const

function EntityImage({ src, fit, ratio }: { src?: string, fit?: 'cover' | 'contain', ratio?: 'square' | 'landscape' | 'portrait' }): ReactElement {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  const broken = !src || failedSrc === src
  return (
    <span
      aria-hidden
      data-slot="table-entity-image"
      data-placeholder={broken ? '' : undefined}
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-control border border-border bg-muted text-muted-foreground/60',
        ENTITY_IMAGE_SIZE[ratio ?? 'square'],
      )}
    >
      {broken
        ? <ImageIcon className="size-4" />
        : (
            <img
              className={cn('size-full', fit === 'contain' ? 'object-contain p-1' : 'object-cover')}
              src={src}
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setFailedSrc(src)}
            />
          )}
    </span>
  )
}

type PreviewImage = (item: LightboxItem) => void

function EntityPreview({ src, name, column, onPreview }: { src: string, name: string, column: TableColumn, onPreview: PreviewImage }): ReactElement {
  const { t } = useUiText()
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading')
  const avatar = column.avatar || column.initials
  const thumbnail = entityThumbnail(column, status === 'error' ? undefined : src, name)
  if (status === 'error')
    return thumbnail
  return (
    <button
      type="button"
      data-slot="table-entity-preview"
      aria-label={t('lumi.image.preview', 'Preview {name}', { name: name || t('lumi.image.image', 'image') })}
      aria-haspopup="dialog"
      className={cn('inline-flex shrink-0 enabled:cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid', avatar ? 'rounded-full' : 'rounded-control')}
      disabled={status !== 'loaded'}
      onLoadCapture={() => setStatus('loaded')}
      onErrorCapture={() => setStatus('error')}
      onKeyDown={event => event.stopPropagation()}
      onClick={(event) => {
        event.stopPropagation()
        event.currentTarget.focus({ preventScroll: true })
        onPreview({ url: src, alt: name, caption: name })
      }}
    >
      {thumbnail}
    </button>
  )
}

function entityThumbnail(column: TableColumn, src: string | undefined, name: string): ReactElement {
  return column.avatar || column.initials
    ? <span aria-hidden className="inline-flex shrink-0" data-slot="table-entity-avatar"><LumiAvatar name={name} src={src} /></span>
    : <EntityImage src={src} fit={column.imageFit} ratio={column.imageRatio} />
}

function EntityCell({ column, row, onPreview, onEdit }: { column: TableColumn, row: Record<string, unknown>, onPreview: PreviewImage, onEdit?: EditHandler | undefined }): ReactElement {
  const image = stringValue(row, column.imageField)
  const icon = stringValue(row, column.iconField)
  const rawColor = stringValue(row, column.colorField)
  const color = rawColor && HEX_COLOR_RE.test(rawColor.trim()) ? rawColor.trim() : undefined
  const description = stringValue(row, column.descriptionField)
  const name = stringValue(row, column.labelField) ?? cellValue(row, column.field, column.valueMap)
  const person = column.avatar || column.initials
  const label = String(name ?? '')
  const avatar = person && column.imagePreview ? readAvatar(image) : null
  const src = person ? (avatar && 'image' in avatar ? avatar.image : undefined) : image?.trim()
  const details = (
    <span className="min-w-0 flex-1">
      <OverflowText slot="table-entity-name" className="block truncate font-medium" enabled={column.truncate} text={typeof name === 'string' ? name : undefined}>{name}</OverflowText>
      {description && <OverflowText slot="table-entity-description" className="block truncate text-[length:var(--lumi-fs-caption)] font-normal text-muted-foreground" enabled={column.truncate} text={description}>{description}</OverflowText>}
    </span>
  )
  return (
    <span className="flex min-w-0 items-center gap-2.5" data-slot="table-entity">
      {!person && column.iconField
        ? (
            <span
              aria-hidden
              data-slot="table-entity-icon"
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-control"
              style={color
                ? { backgroundColor: `color-mix(in oklab, ${color} 15%, transparent)`, color }
                : { backgroundColor: 'var(--muted)', color: 'var(--muted-foreground)' }}
            >
              <LumiIcon name={icon || 'sparkles'} size={18} />
            </span>
          )
        : column.imagePreview && src
          ? <EntityPreview key={src} src={src} name={label} column={column} onPreview={onPreview} />
          : (person || column.imageField) && entityThumbnail(column, image, label)}
      {onEdit ? <EditableCell row={row} column={column} onEdit={onEdit}>{details}</EditableCell> : details}
    </span>
  )
}

function isMetricEmpty(value: unknown): boolean {
  if (value === null || value === undefined || value === 0)
    return true
  if (typeof value === 'string') {
    const trimmed = value.trim()
    return trimmed === '' || trimmed === '-' || trimmed === '—' || trimmed === '0'
  }
  return false
}

const EMPTY_CELL = <span className="text-muted-foreground" data-slot="table-cell-empty" aria-hidden>{EMPTY_TEXT}</span>

function MetricsCell({ column, row }: { column: TableColumn, row: Record<string, unknown> }): ReactNode {
  const [open, setOpen] = useState(false)
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => {
    if (closeTimerRef.current !== undefined)
      clearTimeout(closeTimerRef.current)
  }, [])

  const items = column.metrics ?? []
  if (items.length === 0)
    return EMPTY_CELL

  const layout = column.metricLayout ?? 'inline'
  const row1 = items.filter(item => (item.row ?? 1) === 1)
  const row2 = items.filter(item => item.row === 2)
  const hasRow2 = row2.length > 0
  const hasAnyData = items.some(item => !isMetricEmpty(row[item.field]))

  // Single-row inline cells collapse cleanly to `-` when empty; multi-row and `kv`
  // cells always preserve every declared row so vertical rhythm and right-edge alignment stay rock-solid.
  if (!hasRow2 && layout === 'inline' && !hasAnyData)
    return EMPTY_CELL

  const lines = [
    ...(row1.length > 0 ? [{ level: 1 as const, items: row1 }] : []),
    ...(row2.length > 0 ? [{ level: 2 as const, items: row2 }] : []),
  ]

  const popover = column.metricPopover
  const popoverItems = popover
    ? popover.items.filter(item => !(item.hideEmpty && isMetricEmpty(row[item.field])))
    : []

  const cancelClose = (): void => {
    if (closeTimerRef.current !== undefined) {
      clearTimeout(closeTimerRef.current)
      closeTimerRef.current = undefined
    }
  }
  const openNow = (): void => {
    cancelClose()
    setOpen(true)
  }
  const scheduleClose = (): void => {
    cancelClose()
    closeTimerRef.current = setTimeout(() => {
      closeTimerRef.current = undefined
      setOpen(false)
    }, 120)
  }

  const infoControl = popover
    ? (hasAnyData && popoverItems.length > 0
        ? (
            <Popover open={open} onOpenChange={setOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  data-slot="table-metrics-info"
                  aria-label={popover.title ?? column.label ?? column.field}
                  className="inline-flex size-5 shrink-0 items-center justify-center rounded-full text-muted-foreground/75 transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  onMouseEnter={openNow}
                  onMouseLeave={scheduleClose}
                  onClick={(event) => {
                    event.stopPropagation()
                    cancelClose()
                    setOpen(prev => !prev)
                  }}
                  onKeyDown={event => event.stopPropagation()}
                >
                  <InfoIcon size={14} />
                </button>
              </PopoverTrigger>
              <PopoverContent
                align="end"
                collisionPadding={8}
                className="w-72 p-3.5 text-xs"
                data-slot="table-metrics-popover"
                onClick={event => event.stopPropagation()}
                onMouseEnter={cancelClose}
                onMouseLeave={scheduleClose}
              >
                {popover.title && (
                  <div data-slot="table-metrics-popover-title" className="mb-2.5 text-sm font-semibold text-foreground">
                    {popover.title}
                  </div>
                )}
                <div className="flex flex-col gap-1.5" data-slot="table-metrics-popover-list">
                  {popoverItems.map((detail, idx) => {
                    const rawVal = row[detail.field]
                    const isDetailBlank = rawVal === null || rawVal === undefined || (typeof rawVal === 'string' && (rawVal.trim() === '' || rawVal.trim() === '-' || rawVal.trim() === '—'))
                    const shownVal = isDetailBlank ? '—' : String(rawVal)
                    const emptyMetric = isMetricEmpty(rawVal)
                    return (
                      <div
                        key={`${detail.field}_${idx}`}
                        className={cn(
                          'flex items-baseline justify-between gap-4',
                          (detail.divider || detail.emphasis) && 'mt-1 border-t border-border pt-2',
                        )}
                      >
                        <span className={cn('text-muted-foreground', detail.emphasis && 'font-medium text-foreground')}>
                          {detail.label}
                        </span>
                        <span
                          data-slot={detail.tone && !emptyMetric ? 'table-metrics-tone' : undefined}
                          data-tone={detail.tone && !emptyMetric ? detail.tone : undefined}
                          className={cn(
                            'text-right tabular-nums',
                            detail.emphasis ? 'font-semibold' : 'font-medium',
                            (!detail.tone || emptyMetric) && 'text-foreground',
                          )}
                        >
                          {shownVal}
                        </span>
                      </div>
                    )
                  })}
                </div>
                {popover.description && (
                  <p className="mt-2.5 border-t border-border/60 pt-2 text-[11px] leading-relaxed whitespace-normal text-muted-foreground">
                    {popover.description}
                  </p>
                )}
              </PopoverContent>
            </Popover>
          )
        : <span className="size-5 shrink-0" aria-hidden />)
    : null

  if (layout === 'kv') {
    const activeTones = items.filter(item => !isMetricEmpty(row[item.field]) && item.tone).map(item => item.tone!)
    const railTone = activeTones.length >= 2 ? 'dual' : activeTones[0]
    const showRail = column.metricAccent !== false
    return (
      <span className="flex w-full min-w-0 items-center justify-between gap-2.5" data-slot="table-metrics" data-layout="kv">
        <span className="flex min-w-0 flex-1 items-stretch gap-2.5">
          {showRail && (
            <span
              data-slot="table-metrics-rail"
              data-rail-tone={railTone}
              className="my-0.5 shrink-0"
              aria-hidden
            />
          )}
          <span
            data-slot="table-metrics-kv"
            className="grid min-w-0 flex-1 grid-cols-[auto_1fr] items-baseline gap-x-3 gap-y-1"
          >
            {items.map((item, idx) => {
              const raw = row[item.field]
              const empty = isMetricEmpty(raw)
              return (
                <span key={`${item.field}_${idx}`} className="contents" data-slot="table-metric-item" data-row={item.row ?? (idx + 1)}>
                  <span className="whitespace-nowrap text-xs leading-4 text-muted-foreground">
                    {item.label ?? item.field}
                  </span>
                  <span
                    data-slot={!empty && item.colorValue && item.tone ? 'table-metrics-tone' : undefined}
                    data-tone={!empty && item.colorValue ? item.tone : undefined}
                    className={cn(
                      'text-right text-xs leading-4 whitespace-nowrap tabular-nums',
                      empty ? 'font-normal text-muted-foreground/50' : cn('font-medium', !item.colorValue && 'text-foreground'),
                    )}
                  >
                    {empty ? '-' : String(raw)}
                  </span>
                </span>
              )
            })}
          </span>
        </span>
        {infoControl}
      </span>
    )
  }

  return (
    <span className="flex w-full min-w-0 items-center justify-between gap-2.5" data-slot="table-metrics" data-layout="inline">
      <span className="flex min-w-fit flex-1 flex-col gap-1" data-slot="table-metrics-lines">
        {lines.map(line => (
          <span
            key={line.level}
            data-row={line.level}
            className={cn(
              line.items.length === 2
                ? 'grid grid-cols-[minmax(4.25rem,max-content)_minmax(4.25rem,max-content)] items-center gap-x-2.5 whitespace-nowrap'
                : 'inline-flex min-h-4 items-center gap-2.5 whitespace-nowrap',
              line.level === 1 ? 'text-[13px] leading-4' : 'text-xs leading-4',
            )}
          >
            {line.items.map((item, idx) => {
              const raw = row[item.field]
              const empty = isMetricEmpty(raw)
              if (empty && item.hideEmpty)
                return <span key={`${item.field}_${idx}`} className="invisible select-none" aria-hidden>-</span>
              return (
                <span key={`${item.field}_${idx}`} className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap tabular-nums" data-slot="table-metric-item">
                  {item.icon && (
                    <span
                      data-slot={!empty && item.tone ? 'table-metrics-tone' : undefined}
                      data-tone={!empty ? item.tone : undefined}
                      className={cn('inline-flex shrink-0 items-center', empty && 'text-muted-foreground/45')}
                      aria-hidden
                    >
                      <LumiIcon name={item.icon} size={13} />
                    </span>
                  )}
                  {item.label && <span className="text-muted-foreground">{item.label}</span>}
                  <span
                    data-slot={!empty && item.colorValue && item.tone ? 'table-metrics-tone' : undefined}
                    data-tone={!empty && item.colorValue ? item.tone : undefined}
                    className={cn(
                      'tabular-nums',
                      empty ? 'font-normal text-muted-foreground/50' : cn('font-medium', !item.colorValue && 'text-foreground'),
                    )}
                  >
                    {empty ? '-' : String(raw)}
                  </span>
                </span>
              )
            })}
          </span>
        ))}
      </span>
      {infoControl}
    </span>
  )
}

/**
 * A row's own controls folded into its ⋯ menu, as the built-in actions are.
 * Closed, they render hidden in the cell, so a row whose controls are all
 * hidden (no permission, a locked row) shows no ⋯ at all. A press on an item
 * closes the menu; one that opens a confirm keeps it until that answers.
 */
function RowActionsMenu(props: { rowId: string | number, children: ReactNode }): ReactElement | null {
  const { t } = useUiText()
  const [open, setOpen] = useState(false)
  const [empty, setEmpty] = useState(false)
  const probe = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    if (!open && probe.current)
      setEmpty(!probe.current.querySelector('button, a, input, [role], [data-slot]'))
  })
  const items = <RowActionsContext.Provider value="menu">{props.children}</RowActionsContext.Provider>
  return (
    <>
      {!open && <span ref={probe} hidden>{items}</span>}
      {!empty && (
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button type="button" variant="ghost" size="icon-sm" aria-label={t('lumi.table.rowActions', 'Row actions {id}', { id: props.rowId })}>
              <MoreVerticalIcon />
            </Button>
          </PopoverTrigger>
          <PopoverContent
            className={cn(MENU_PANEL_CLASS, MENU_SCROLL_CLASS)}
            align="end"
            aria-label={t('lumi.table.actionsForRow', 'Actions for row {id}', { id: props.rowId })}
            onFocusOutside={(event) => {
              if ((event.target as HTMLElement | null)?.closest?.('[data-lumi-popover="confirm"]'))
                event.preventDefault()
            }}
            onInteractOutside={(event) => {
              if ((event.target as HTMLElement | null)?.closest?.('[data-lumi-popover="confirm"]'))
                event.preventDefault()
            }}
            onClick={(event) => {
              const target = event.target as HTMLElement
              if (target.closest('[data-slot="popover-trigger"], [aria-haspopup="dialog"]') || !target.closest('button, a'))
                return
              setOpen(false)
            }}
          >
            {items}
          </PopoverContent>
        </Popover>
      )}
    </>
  )
}

function RowActions(props: { actions: TableAction[], row: Record<string, unknown>, rowId: string | number, onAction?: TableProps['onRowAction'] }): ReactElement | null {
  const { t } = useUiText()
  const [open, setOpen] = useState(false)
  if (!props.actions.length)
    return null
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="ghost" size="icon-sm" aria-label={t('lumi.table.rowActions', 'Row actions {id}', { id: props.rowId })} onClick={event => event.stopPropagation()}>
          <MoreVerticalIcon />
        </Button>
      </PopoverTrigger>
      <PopoverContent className={cn(MENU_PANEL_CLASS, MENU_SCROLL_CLASS)} align="end" aria-label={t('lumi.table.actionsForRow', 'Actions for row {id}', { id: props.rowId })} onClick={event => event.stopPropagation()}>
        {props.actions.map((action) => {
          // Menu items share the option row; a danger item is red text, not a filled button.
          return (
            <button
              key={action.value}
              type="button"
              className={cn(OPTION_CLASS, 'w-full [&_svg]:size-4 [&_svg]:shrink-0', action.tone === 'danger' && 'text-destructive hover:bg-destructive/10 hover:text-destructive')}
              disabled={action.disabled}
              data-tone={action.tone ?? 'neutral'}
              data-slot="menu-item"
              onClick={() => {
                props.onAction?.({ action: action.value, row: props.row })
                setOpen(false)
              }}
            >
              <LumiIcon name={action.icon} data-icon="inline-start" />
              {action.label}
            </button>
          )
        })}
      </PopoverContent>
    </Popover>
  )
}

/** The rows a selection bar works on, for commands a host adds. */
export interface TableSelection {
  keys: Array<string | number>
  /** The row of each key, by position; undefined for rows selected on a page not loaded now. */
  rows: Array<Record<string, unknown> | undefined>
}

/**
 * A command a host adds to every selection bar below it, beside the table's
 * own bulk actions, such as referencing the rows in a conversation.
 */
export interface SelectionExtra {
  value: string
  label: string
  icon?: string
  onSelect: (selection: TableSelection) => void
}

const NO_EXTRAS: readonly SelectionExtra[] = []
const SelectionExtrasContext = createContext<readonly SelectionExtra[]>(NO_EXTRAS)

/** Adds commands to the selection bars of the tables below it. */
export function LumiSelectionExtras({ extras, children }: { extras: readonly SelectionExtra[], children?: ReactNode }): ReactElement {
  return <SelectionExtrasContext value={extras}>{children}</SelectionExtrasContext>
}

/** The commands a host added to selection bars; a table shows its bar for them even without bulk actions. */
export function useSelectionExtras(): readonly SelectionExtra[] {
  return useContext(SelectionExtrasContext)
}

/**
 * The window event that flags rows for a moment, e.g. when an agent points at
 * them: `detail.keys` holds the row keys. Every table on the page with those
 * rows marks them and scrolls the first into view.
 */
export const LUMI_HIGHLIGHT_EVENT = 'lumi:highlight'
const HIGHLIGHT_MS = 4000
const NO_KEYS: ReadonlySet<string> = new Set()

export interface SelectionBarProps {
  count: number
  actions: TableAction[]
  /** The selection itself, for the commands a host adds with LumiSelectionExtras. */
  selection?: TableSelection
  disabled?: boolean
  onAction?: (action: string) => void
  onClear?: () => void
  className?: string
}

/**
 * What a selection can do, in the place the table's own toolbar sat. Outline
 * commands lead; a `primary` command is the accent and trails on the right,
 * beside the way out of the selection.
 */
export function LumiSelectionBar({ count, actions, selection, disabled, onAction, onClear, className }: SelectionBarProps): ReactElement {
  const { t } = useUiText()
  const extras = useSelectionExtras()
  const button = (action: TableAction): ReactElement => {
    const accent = action.tone === 'primary'
    return (
      <Button
        key={action.value}
        type="button"
        size="sm"
        variant={accent ? 'brand' : 'outline'}
        // A destructive bulk action reads in red text; a solid red block would
        // outshout the bar the way the design never does.
        className={action.tone === 'danger' ? 'text-(--lumi-text-danger) hover:text-(--lumi-text-danger)' : undefined}
        disabled={disabled || action.disabled}
        data-tone={action.tone ?? 'neutral'}
        onClick={() => onAction?.(action.value)}
      >
        <LumiIcon name={action.icon} data-icon="inline-start" />
        {action.label}
      </Button>
    )
  }
  const secondary = actions.filter(action => action.tone !== 'primary')
  // The count is bold inside the sentence, so the template is split around it.
  const [before = '', after = ''] = t('lumi.table.selectedCount', '{count} selected').split('{count}')
  const countText = [before, after] as const
  return (
    <div className={cn('flex w-full min-w-0 flex-wrap items-center gap-2 text-control', className)} role="toolbar" aria-label={t('lumi.table.selectionActions', 'Selection actions')} data-slot="selection-bar">
      <span className="whitespace-nowrap" role="status" data-slot="selection-count">
        {countText[0]}
        <b className="font-semibold tabular-nums">{count}</b>
        {countText[1]}
      </span>
      {(secondary.length > 0 || (selection && extras.length > 0)) && <span className="mx-1 h-4 w-px bg-border" aria-hidden />}
      {secondary.map(button)}
      {selection && extras.map(extra => (
        <Button key={extra.value} type="button" size="sm" variant="outline" disabled={disabled} data-extra={extra.value} onClick={() => extra.onSelect(selection)}>
          <LumiIcon name={extra.icon} data-icon="inline-start" />
          {extra.label}
        </Button>
      ))}
      <div className="ml-auto flex items-center gap-1">
        {actions.filter(action => action.tone === 'primary').map(button)}
        <Button type="button" size="sm" variant="ghost" disabled={disabled} onClick={onClear}>{t('lumi.select.clear', 'Clear selection')}</Button>
      </div>
    </div>
  )
}

const EMPTY_ROWS: Record<string, unknown>[] = []

/** Host-side composition slot; absent from TableProps, so JSON reaches it only through the `rowActions` slot. */
export interface TableSlots {
  /** Full-width detail for an expanded flat row. Tree tables use their child rows instead. */
  renderExpandedRow?: ((row: Record<string, unknown>, index: number) => ReactNode) | undefined
  /**
   * Controls drawn inline in each row's `actions` column, in place of the
   * column's `actions` menu: each control carries its own command.
   */
  renderRowActions?: ((row: Record<string, unknown>, index: number) => ReactNode) | undefined
  /**
   * Leading controls drawn inline before the row's `⋯` actions menu inside the
   * `actions` column (e.g. a quick "Reference in chat" button).
   */
  renderRowLeadingActions?: ((row: Record<string, unknown>, index: number, rowId: string | number) => ReactNode) | undefined
  /**
   * Custom cell renderer for host-side React tables (e.g. inline checkboxes or
   * selects in a permission matrix). Returning `undefined` falls back to the
   * built-in column renderer.
   */
  renderCell?: ((row: Record<string, unknown>, column: TableColumn, index: number) => ReactNode) | undefined
  /**
   * Saves a value the reader changed in an `editable` cell or a `switch`
   * column. The cell shows the new value while the returned promise is
   * pending and goes back to the row's value if it rejects; the host then
   * updates `rows`.
   */
  onCellEdit?: ((edit: TableCellEdit) => void | Promise<unknown>) | undefined
}

/** One value changed in place: the row, the column's field and the new value. */
export interface TableCellEdit {
  row: Record<string, unknown>
  field: string
  value: unknown
}

type EditHandler = NonNullable<TableSlots['onCellEdit']>

const EMPTY_KEYS: readonly (string | number)[] = []

/** Runs a save and reports whether it is pending; a rejected save resolves to false. */
function useCellSave(row: Record<string, unknown>, field: string, onEdit: EditHandler): [pending: unknown, save: (value: unknown) => void] {
  // `undefined` means nothing is pending; a pending value is wrapped so `undefined` can be one too.
  const [pending, setPending] = useState<{ value: unknown }>()
  const tokenRef = useRef(0)
  const save = (value: unknown): void => {
    const token = ++tokenRef.current
    setPending({ value })
    Promise.resolve(onEdit({ row, field, value }))
      .catch(() => {})
      .finally(() => {
        if (tokenRef.current === token)
          setPending(undefined)
      })
  }
  return [pending, save]
}

/** Whether the row's `lockedField` keeps this cell from being edited. */
const rowLocked = (row: Record<string, unknown>, column: TableColumn): boolean => Boolean(column.lockedField && row[column.lockedField])

export { EMPTY_TEXT }

function CellCopyButton({ value }: { value: string }): ReactElement {
  const { t } = useUiText()
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied)
      return
    const timer = setTimeout(setCopied, 2000, false)
    return () => clearTimeout(timer)
  }, [copied])
  const label = copied ? t('lumi.common.copied', 'Copied') : t('lumi.common.copy', 'Copy')
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      className="shrink-0 text-muted-foreground hover:text-foreground"
      aria-label={label}
      title={label}
      data-slot="table-cell-copy"
      data-copied={copied || undefined}
      onClick={(event) => {
        event.stopPropagation()
        copyText(value).then(() => setCopied(true), () => {})
      }}
      onKeyDown={event => event.stopPropagation()}
    >
      {copied ? <CheckIcon /> : <CopyIcon />}
    </Button>
  )
}

function hasCellValue(row: Record<string, unknown>, column: TableColumn): boolean {
  return !blank(row[column.field]) || !blank(column.labelField ? row[column.labelField] : undefined)
}

function blank(value: unknown): boolean {
  return value === null || value === undefined || value === '' || (Array.isArray(value) && value.length === 0)
}

/** A boolean column the reader flips in its row. Without a handler it only shows the value. */
function SwitchCell({ row, column, onEdit }: { row: Record<string, unknown>, column: TableColumn, onEdit?: EditHandler | undefined }): ReactElement {
  const [pending, save] = useCellSave(row, column.field, onEdit ?? (() => {}))
  const value = pending ? Boolean((pending as { value: unknown }).value) : Boolean(row[column.field])
  return (
    <span className="inline-flex align-middle" data-slot="table-switch" onClick={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()}>
      <LumiSwitch value={value} disabled={!column.editable || !onEdit || Boolean(pending) || rowLocked(row, column)} ariaLabel={column.label ?? column.field} onChange={next => save(Boolean(next))} />
    </span>
  )
}

/**
 * A cell whose value opens an inline editor (input, number, or select when the
 * column has `options`) on click while keeping the table's layout fixed.
 */
function EditableCell({ row, column, onEdit, children }: { row: Record<string, unknown>, column: TableColumn, onEdit: EditHandler, children: ReactNode }): ReactElement {
  const current = row[column.field]
  // A decimal string must reach the editor unchanged, even outside the safe integer range.
  const type: InlineEditType = column.editor ?? (column.options ? 'select' : (typeof current === 'number' || (current == null && numericColumn(column))) ? 'number' : 'text')
  const align = columnAlign(column) === 'right' ? 'end' : 'start'
  return (
    <LumiInlineEdit
      value={current}
      type={type}
      display={children}
      options={column.options}
      align={align}
      ariaLabel={column.label ?? column.field}
      onSave={value => onEdit({ row, field: column.field, value })}
    />
  )
}

interface LumiTableRowProps {
  row: TableRowData
  rowId: string
  rowKey: string | number
  rowIndex: number
  stripe: boolean
  depth: number
  selected: boolean
  selectable: boolean
  highlighted: boolean
  agentHighlighted: boolean
  treeColumn: boolean
  canExpand: boolean
  expanded: boolean
  tableRow?: Row<LumiDataTableFeatures, TableRowData>
  roots?: readonly Row<LumiDataTableFeatures, TableRowData>[]
  shown: readonly TableColumn[]
  pins: readonly (FixedPin | undefined)[]
  firstColumn: number
  onRowClick?: TableProps['onRowClick']
  onToggleSelect: (id: string, checked: boolean) => void
  onToggleExpand: (id: string) => void
  renderCell: (row: TableRowData, column: TableColumn, key: string | number, index: number) => ReactNode
  t: ReturnType<typeof useUiText>['t']
}

const LumiTableRow = memo(({
  row,
  rowId,
  rowKey,
  rowIndex,
  stripe,
  depth,
  selected,
  selectable,
  highlighted,
  agentHighlighted,
  treeColumn,
  canExpand,
  expanded,
  tableRow,
  roots,
  shown,
  pins,
  firstColumn,
  onRowClick,
  onToggleSelect,
  onToggleExpand,
  renderCell,
  t,
}: LumiTableRowProps): ReactElement => {
  const activate = (): void => onRowClick?.(row)
  return (
    <TableRow
      data-stripe={stripe || undefined}
      data-state={selectable && selected ? 'selected' : undefined}
      data-highlighted={highlighted || undefined}
      data-agent-highlight={agentHighlighted || undefined}
      aria-label={onRowClick ? t('lumi.table.openRow', 'Open row {id}', { id: rowKey }) : undefined}
      data-clickable={onRowClick ? true : undefined}
      data-depth={treeColumn ? depth : undefined}
      tabIndex={onRowClick ? 0 : undefined}
      onClick={onRowClick ? activate : undefined}
      onKeyDown={(event) => {
        if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
          event.preventDefault()
          activate()
        }
      }}
    >
      {selectable && (
        <TableCell {...fixedCellProps(pins[0])} onClick={event => event.stopPropagation()}>
          <Checkbox
            aria-label={t('lumi.table.selectRow', 'Select row {id}', { id: rowKey })}
            checked={selected}
            onCheckedChange={checked => onToggleSelect(rowId, checked === true)}
          />
        </TableCell>
      )}
      {shown.map((column, cellIndex) => {
        const pin = fixedCellProps(pins[firstColumn + cellIndex], columnCellStyle(column))
        const content = column.truncate && column.kind !== 'entity' && column.kind !== 'metrics' && !column.copyable
          ? <OverflowText slot="table-truncate" className="block truncate" enabled text={stringValue(row, column.labelField) ?? stringValue(row, column.field)}>{renderCell(row, column, rowKey, rowIndex)}</OverflowText>
          : renderCell(row, column, rowKey, rowIndex)
        const branch = (treeColumn || canExpand) && cellIndex === 0
        const open = branch && canExpand && expanded
        return (
          <TableCell key={`${rowId}_${column.field}`} {...pin} data-field={column.field} data-kind={column.kind} data-bold={column.bold || undefined} data-truncate={column.truncate || undefined} data-wrap={(column.wrap && !column.truncate) || undefined} data-tree={branch || undefined}>
            {branch
              ? (
                  <>
                    {treeColumn && tableRow && roots && (
                      <span className="lumi-table-tree__guides" aria-hidden>
                        {rowGuides(tableRow, roots).map((guide, level) => <span key={level} className="lumi-table-tree__guide" data-guide={guide} />)}
                        {open && <span className="lumi-table-tree__guide" data-guide="stem" />}
                      </span>
                    )}
                    <span className="lumi-table-tree" style={{ '--lumi-table-tree-level': depth } as CSSProperties}>
                      {canExpand
                        ? (
                            <button
                              type="button"
                              className="lumi-table-tree__toggle"
                              data-hit-area=""
                              aria-expanded={open}
                              aria-label={open ? t('lumi.table.collapseRow', 'Collapse row {id}', { id: rowKey }) : t('lumi.table.expandRow', 'Expand row {id}', { id: rowKey })}
                              data-open={open || undefined}
                              onClick={(event) => {
                                event.stopPropagation()
                                onToggleExpand(rowId)
                              }}
                            >
                              <span className="lumi-table-tree__hit" aria-hidden />
                            </button>
                          )
                        : <span className="lumi-table-tree__leaf" />}
                      <span className="lumi-table-tree__content">{content}</span>
                    </span>
                  </>
                )
              : content}
          </TableCell>
        )
      })}
    </TableRow>
  )
})

export function LumiTable(props: TableProps & TableSlots & HostProps): ReactElement {
  const { t, locale } = useUiText()
  const owned = useContext(TableScrollOwnedContext)
  const {
    striped = false,
    columnDividers = false,
    headerBold = false,
    hoverHighlight = false,
    defaultAlign,
    size = 'md',
    bordered = !owned,
    showSummary = false,
    summaryLabel,
    summaryBold = true,
    summaryFixed = false,
    showGrandSummary = false,
    grandSummaryLabel,
    grandSummary,
    rows: inputRows,
    columns,
    visibleColumns,
    columnOrder,
    sorters: controlledSorters,
    rowKey = 'id',
    highlightField,
    tree,
    childrenField = 'children',
    defaultExpandDepth = 0,
    expandedKeys: controlledExpanded,
    onExpandedChange,
    loading,
    empty = t('lumi.common.noData', 'No data'),
    showHeader,
    selectable,
    selectedKeys = EMPTY_KEYS,
    total,
    summary,
    totals,
    bulkActions,
    onSelectionChange,
    onBulkAction,
    onSort,
    onRowClick,
    onRowAction,
    renderRowActions,
    renderRowLeadingActions,
    renderExpandedRow,
    renderCell: customRenderCell,
    onCellEdit,
    className,
    ...rest
  } = props
  const rows = inputRows ?? EMPTY_ROWS
  const extras = useSelectionExtras()
  const frame = useRef<HTMLDivElement>(null)
  // Rows flagged through LUMI_HIGHLIGHT_EVENT, cleared after a moment. Keys
  // compare as text: an agent may name row 1042 as "1042".
  const [flagged, setFlagged] = useState<ReadonlySet<string>>(NO_KEYS)
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined
    const flag = (event: Event): void => {
      const keys = (event as CustomEvent<{ keys?: unknown }>).detail?.keys
      if (!Array.isArray(keys))
        return
      setFlagged(new Set(keys.filter(key => typeof key === 'string' || typeof key === 'number').map(key => String(key))))
      clearTimeout(timer)
      timer = setTimeout(setFlagged, HIGHLIGHT_MS, NO_KEYS)
    }
    window.addEventListener(LUMI_HIGHLIGHT_EVENT, flag)
    return () => {
      window.removeEventListener(LUMI_HIGHLIGHT_EVENT, flag)
      clearTimeout(timer)
    }
  }, [])
  useEffect(() => {
    if (flagged.size)
      frame.current?.querySelector('[data-agent-highlight]')?.scrollIntoView?.({ block: 'nearest' })
  }, [flagged])
  // The count earns a row only when the table shows part of the set; with every row on screen it repeats what is visible.
  const countShown = total !== undefined && total !== rows.length
  const [internalSorters, setInternalSorters] = useState<NonNullable<TableProps['sorters']>>([])
  const sorters = controlledSorters ?? internalSorters
  // A row without its key has no identity of its own. Its place on the page
  // would name another row after a page change or a sort, so it is told apart
  // from real keys and never counts as selected or highlighted.
  const rowId = (row: Record<string, unknown>, index: number): string | number => typeof row[rowKey] === 'string' || typeof row[rowKey] === 'number' ? row[rowKey] as string | number : `${UNKEYED_ROW}${index}`
  // A tree table's sub-rows are rows of the page too: they select, open and
  // highlight like the top-level ones. Paging still counts the top level only.
  const flatRows = useMemo(() => flattenRows(rows, tree ? childrenField : undefined), [rows, tree, childrenField])
  const treeRowId = (row: TableRowData, index: number, parent: string | undefined): string =>
    parent !== undefined && !(typeof row[rowKey] === 'string' || typeof row[rowKey] === 'number') ? `${UNKEYED_ROW}${parent}/${index}` : serializeRowId(rowId(row, index))
  const flatIds = useMemo(() => {
    const ids: string[] = []
    flatRows.forEach(entry => ids.push(treeRowId(entry.row, entry.index, entry.parent === undefined ? undefined : ids[Number(entry.parent)])))
    return ids
  }, [flatRows, rowKey])
  const pageKeys = useMemo(() => flatRows.map(entry => rowId(entry.row, entry.index)), [flatRows, rowKey])
  const rowsById = useMemo(() => new Map(flatRows.map((entry, index) => [flatIds[index]!, entry.row])), [flatRows, flatIds])
  const keysById = useMemo(() => new Map([...selectedKeys, ...pageKeys].map(key => [serializeRowId(key), key])), [pageKeys, selectedKeys])
  const details = !tree && Boolean(renderExpandedRow)
  // Rows the reader opened or closed; the rest follow `defaultExpandDepth`.
  const [toggled, setToggled] = useState<Readonly<Record<string, boolean>>>({})
  const controlledOpen = useMemo(() => controlledExpanded ? new Set(controlledExpanded.map(serializeRowId)) : undefined, [controlledExpanded])
  const expanded = useMemo<ExpandedState>(() => {
    if (!tree && !details)
      return {}
    const open: Record<string, boolean> = {}
    flatRows.forEach((entry, index) => {
      const id = flatIds[index]!
      if (controlledOpen ? controlledOpen.has(id) : (toggled[id] ?? entry.depth < defaultExpandDepth))
        open[id] = true
    })
    return open
  }, [tree, details, flatRows, flatIds, controlledOpen, toggled, defaultExpandDepth])
  const toggleRow = (id: string): void => {
    const next = !(expanded as Record<string, boolean>)[id]
    if (!controlledOpen)
      setToggled(current => ({ ...current, [id]: next }))
    onExpandedChange?.(flatIds.filter(other => other === id ? next : Boolean((expanded as Record<string, boolean>)[other])).map(other => keysById.get(other) ?? other))
  }
  const sorting = useMemo<SortingState>(() => sorters.map(sorter => ({ id: sorter.field, desc: sorter.order === 'desc' })), [sorters])
  const rowSelection = useMemo<RowSelectionState>(() => Object.fromEntries(selectedKeys.map(key => [serializeRowId(key), true])), [selectedKeys])
  const columnById = useMemo(() => new Map(columns.map(column => [column.field, defaultAlign && !column.align ? { ...column, align: defaultAlign } : column])), [columns, defaultAlign])
  const columnVisibility = useMemo(() => {
    if (!visibleColumns)
      return {}
    const visibleSet = new Set(visibleColumns)
    return Object.fromEntries(columns.map(column => [column.field, visibleSet.has(column.field)]))
  }, [columns, visibleColumns])
  const tableColumns = useMemo<Array<ColumnDef<LumiDataTableFeatures, Record<string, unknown>>>>(() => columns.map(column => ({
    id: column.field,
    accessorFn: row => row[column.field],
    enableHiding: true,
    enableSorting: Boolean(column.sortable),
  })), [columns])
  // Pinned columns gather at their edge whatever order the page or the reader
  // gives, so a pinned group never has scrolling columns inside it.
  const pinning = columns.some(column => columnFixed(column))
  const orderedColumns = useMemo(() => {
    if (!pinning)
      return columnOrder ?? []
    const ordered = (columnOrder ?? []).filter(field => columnById.has(field))
    const orderedSet = new Set(ordered)
    const ids = [...ordered, ...columns.map(column => column.field).filter(field => !orderedSet.has(field))]
    return orderFixedColumns(ids.map(field => ({ fixed: columnFixed(columnById.get(field)) }))).map(index => ids[index]!)
  }, [columnOrder, columns, columnById, pinning])
  const tableOptions = useMemo<TableOptions<LumiDataTableFeatures, Record<string, unknown>>>(() => ({
    features: lumiDataTableFeatures,
    columns: tableColumns,
    data: rows,
    enableMultiSort: true,
    enableRowSelection: selectable ? row => !row.id.includes(UNKEYED_ROW) : false,
    enableSortingRemoval: false,
    getRowId: (row, index, parent) => treeRowId(row, index, parent?.id),
    getSubRows: tree ? row => subRowsOf(row, childrenField) : undefined,
    enableExpanding: Boolean(tree),
    enableSubRowSelection: false,
    // Paging is the server's; the expanded model must still flatten open rows.
    paginateExpandedRows: true,
    autoResetExpanded: false,
    manualSorting: true,
    onRowSelectionChange: (updater) => {
      const next = functionalUpdate(updater, rowSelection)
      onSelectionChange?.(Object.keys(next).flatMap(id => next[id] && keysById.has(id) && !id.includes(UNKEYED_ROW) ? [keysById.get(id)!] : []))
    },
    onSortingChange: (updater) => {
      const next = functionalUpdate(updater, sorting)
      const nextSorters = next.map(sorter => ({ field: sorter.id, order: sorter.desc ? 'desc' as const : 'asc' as const }))
      if (controlledSorters === undefined)
        setInternalSorters(nextSorters)
      onSort?.(nextSorters)
    },
    sortDescFirst: false,
    state: {
      columnOrder: orderedColumns,
      columnVisibility,
      rowSelection,
      sorting,
      expanded,
    },
  }), [orderedColumns, columnVisibility, controlledSorters, keysById, onSelectionChange, onSort, rowSelection, rows, selectable, sorting, tableColumns, tree, childrenField, expanded, rowKey])
  const table = useTable(tableOptions)
  const tableRef = useRef(table)
  tableRef.current = table
  const toggleRowRef = useRef(toggleRow)
  toggleRowRef.current = toggleRow
  const handleToggleSelect = useCallback((id: string, checked: boolean) => {
    const model = tableRef.current.getRowModel()
    ;(model.rowsById[id] ?? model.rows.find(row => row.id === id))?.toggleSelected(checked)
  }, [])
  const handleToggleExpand = useCallback((id: string) => {
    toggleRowRef.current(id)
  }, [])
  const roots = table.getCoreRowModel().rows
  // The controls take the first column only when some row has sub-rows.
  const treeColumn = Boolean(tree) && roots.some(row => row.subRows.length > 0)
  const visibleLeafColumns = table.getVisibleLeafColumns()
  const shown = useMemo(() => visibleLeafColumns.map(column => columnById.get(column.id)!).filter(Boolean), [visibleLeafColumns, columnById])
  const columnCount = shown.length + (selectable ? 1 : 0)
  // The selection box stays with the left-pinned group it would otherwise
  // scroll beneath. Cells are counted with the selection column first.
  const sides = useMemo<(FixedSide | undefined)[]>(() => [...(selectable ? [shown.some(column => columnFixed(column) === 'left') ? 'start' as const : undefined] : []), ...shown.map(column => fixedSide(columnFixed(column)))], [selectable, shown])
  const pins = useMemo(() => pinCells(sides), [sides])
  const pinned = pins.some(Boolean)
  useFixedColumns(frame, `${sides.join()}|${rows.length}|${loading ? 1 : 0}|${showHeader === false ? 1 : 0}`, pinned, { scrollBox: tableScrollBox })
  const pinAt = (index: number, style?: CSSProperties): ReturnType<typeof fixedCellProps> => fixedCellProps(pins[index], style)
  const firstColumn = selectable ? 1 : 0
  const summaryRows = useMemo(() => {
    if (loading || !rows.length || !shown.length)
      return []
    const lines = []
    if (showSummary)
      lines.push({ key: 'page', label: summaryLabel ?? t('lumi.table.pageTotal', 'Page total'), values: shown.map(column => summaryValue(column, rows, locale)) })
    if (showGrandSummary && grandSummary && Object.keys(grandSummary).length)
      lines.push({ key: 'grand', label: grandSummaryLabel ?? t('lumi.table.grandTotal', 'Grand total'), values: shown.map(column => summaryValue(column, rows, locale, grandSummary)) })
    return lines
  }, [loading, rows, shown, showSummary, summaryLabel, showGrandSummary, grandSummaryLabel, grandSummary, locale, t])
  const stickySummary = summaryFixed && summaryRows.length > 0
  const labelIndex = shown.findIndex(column => column.kind !== 'actions' && column.kind !== 'switch')
  // A total row mirrors the pinned groups above it: the label cells span each
  // group's columns, the amount sits under the last column.
  const totalRuns: { start: number, span: number }[] = []
  for (let index = 0; index < columnCount - 1; index++) {
    const run = totalRuns.at(-1)
    if (run && pins[run.start]?.side === pins[index]?.side)
      run.span++
    else
      totalRuns.push({ start: index, span: 1 })
  }
  const runPin = ({ start, span }: { start: number, span: number }): ReturnType<typeof fixedCellProps> => {
    const run = pins.slice(start, start + span)
    // A spanning cell sticks at the offset of its outermost column.
    const anchor: FixedPin | undefined = run[0]?.side === 'end' ? run.at(-1) : run[0]
    return fixedCellProps(anchor && { ...anchor, edge: run.some(pin => pin?.edge) })
  }
  const allSelected = table.getIsAllPageRowsSelected()
  const someSelected = table.getIsSomePageRowsSelected() && !allSelected
  const [preview, setPreview] = useState<LightboxItem | null>(null)
  const renderValue = useCallback((row: Record<string, unknown>, column: TableColumn, key: string | number, index: number): ReactNode => {
    // An empty value reads the same in every kind of column.
    if (column.kind !== 'actions' && column.kind !== 'switch' && column.kind !== 'metrics' && !hasCellValue(row, column))
      return EMPTY_CELL
    if (column.kind === 'badge')
      return <LumiBadge dot label={stringValue(row, column.labelField) ?? column.valueMap?.[String(row[column.field])] ?? String(row[column.field] ?? '')} tone={column.toneMap?.[String(row[column.field])]} />
    if (column.kind === 'tags') {
      const value = row[column.field]
      const items = Array.isArray(value) ? value : value === null || value === undefined ? [] : [value]
      return <span className="flex flex-wrap gap-1" data-slot="table-tags">{items.map(item => <LumiBadge key={String(item)} label={column.valueMap?.[String(item)] ?? String(item)} tone={column.toneMap?.[String(item)] ?? 'neutral'} appearance="soft" />)}</span>
    }
    if (column.kind === 'code') {
      const shown = cellValue(row, column.field, column.valueMap)
      const fullTitle = column.truncate ? (stringValue(row, column.labelField) ?? stringValue(row, column.field)) : undefined
      const codeNode = column.copyable
        ? <OverflowText slot="table-code" className="min-w-0 truncate text-[length:var(--lumi-fs-label)] text-muted-foreground tabular-nums" enabled={column.truncate} text={fullTitle}>{shown}</OverflowText>
        : <span className="text-[length:var(--lumi-fs-label)] text-muted-foreground tabular-nums" data-slot="table-code">{shown}</span>
      if (column.copyable) {
        const copyVal = (column.copyField ? stringValue(row, column.copyField) : undefined) ?? stringValue(row, column.field) ?? ''
        if (copyVal) {
          return (
            <span className="inline-flex max-w-full min-w-0 items-center gap-1" data-slot="table-copyable">
              {codeNode}
              <CellCopyButton value={copyVal} />
            </span>
          )
        }
      }
      return codeNode
    }
    if (column.kind === 'entity')
      return <EntityCell column={column} row={row} onPreview={setPreview} />
    if (column.kind === 'metrics')
      return <MetricsCell column={column} row={row} />
    if (column.kind === 'date') {
      const value = stringValue(row, column.field)
      return value ? <time className="text-muted-foreground tabular-nums" dateTime={value}>{value}</time> : null
    }
    if (column.kind === 'datetime')
      return dateTimeCell(row, column, locale)
    if (numericColumn(column)) {
      const raw = row[column.field]
      const formatted = formatTableNumber(raw, column, locale)
      if (formatted === undefined) {
        // Existing currency feeds may use a textual placeholder such as "n/a".
        return column.kind === 'currency' && typeof raw === 'string' && raw.trim() && !NON_FINITE_TEXT.test(raw.trim()) ? raw : EMPTY_CELL
      }
      return <span className="tabular-nums" data-slot={`table-${column.kind}`}>{formatted}</span>
    }
    if (column.kind === 'actions' && renderRowActions) {
      // The row opens on click; a control inside it must not open it too.
      return (
        <span className="inline-flex items-center justify-end gap-1" data-slot="table-row-actions" onClick={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()}>
          {renderRowLeadingActions?.(row, index, key)}
          <RowActionsMenu rowId={key}>{renderRowActions(row, index)}</RowActionsMenu>
        </span>
      )
    }
    if (column.kind === 'actions') {
      const leading = renderRowLeadingActions?.(row, index, key)
      if (!leading && !(column.actions?.length))
        return null
      return (
        <span className="inline-flex items-center justify-end gap-1" data-slot="table-row-actions" onClick={event => event.stopPropagation()} onKeyDown={event => event.stopPropagation()}>
          {leading}
          <RowActions actions={column.actions ?? []} row={row} rowId={key} onAction={onRowAction} />
        </span>
      )
    }
    const shown = stringValue(row, column.labelField) ?? cellValue(row, column.field, column.valueMap)
    if (shown === null || shown === undefined || shown === '')
      return EMPTY_CELL
    if (column.copyable) {
      const copyVal = (column.copyField ? stringValue(row, column.copyField) : undefined) ?? stringValue(row, column.field) ?? String(shown)
      if (copyVal) {
        const fullTitle = column.truncate ? (stringValue(row, column.labelField) ?? stringValue(row, column.field)) : undefined
        return (
          <span className="inline-flex max-w-full min-w-0 items-center gap-1" data-slot="table-copyable">
            <OverflowText slot="table-copyable-value" className="min-w-0 truncate" enabled={column.truncate} text={fullTitle}>{shown}</OverflowText>
            <CellCopyButton value={copyVal} />
          </span>
        )
      }
    }
    return shown
  }, [locale, renderRowActions, renderRowLeadingActions, onRowAction])
  const renderCell = useCallback((row: Record<string, unknown>, column: TableColumn, key: string | number, index: number): ReactNode => {
    if (customRenderCell) {
      const custom = customRenderCell(row, column, index)
      if (custom !== undefined)
        return custom
    }
    if (column.kind === 'switch')
      return <SwitchCell row={row} column={column} onEdit={onCellEdit} />
    if (column.editable && onCellEdit && column.kind !== 'actions' && !rowLocked(row, column)) {
      // Keep preview and edit as sibling buttons, never nested controls.
      if (column.kind === 'entity' && column.imagePreview && column.imageField && hasCellValue(row, column))
        return <EntityCell column={column} row={row} onPreview={setPreview} onEdit={onCellEdit} />
      return <EditableCell row={row} column={column} onEdit={onCellEdit}>{renderValue(row, column, key, index)}</EditableCell>
    }
    return renderValue(row, column, key, index)
  }, [customRenderCell, onCellEdit, renderValue])
  const selectionBar = selectable && (bulkActions?.length || extras.length) && selectedKeys.length > 0
    ? (
        <LumiSelectionBar
          className="min-h-12 px-4 py-1"
          count={selectedKeys.length}
          actions={bulkActions ?? []}
          selection={{ keys: [...selectedKeys], rows: selectedKeys.map(key => rowsById.get(serializeRowId(key))) }}
          disabled={loading}
          onAction={action => onBulkAction?.({ action, keys: [...selectedKeys] })}
          onClear={() => onSelectionChange?.([])}
        />
      )
    : null
  return (
    <div {...rest} ref={frame} className={className} data-table-size={size} data-table-bordered={bordered || undefined} aria-busy={loading || undefined}>
      {loading && <span className="sr-only" role="status">{t('lumi.table.loading', 'Loading table')}</span>}
      {selectionBar}
      <Table
        scrollBoth={stickySummary}
        data-summary-fixed={stickySummary || undefined}
        data-striped={striped || undefined}
        data-column-dividers={columnDividers || undefined}
        data-header-bold={headerBold || undefined}
        data-hover-highlight={hoverHighlight || undefined}
      >
        {/* A hidden header still names the columns for assistive tech. */}
        <TableHeader className={showHeader === false ? 'sr-only' : undefined} data-hidden={showHeader === false || undefined}>
          <TableRow>
            {selectable && (
              <TableHead className="w-10" {...pinAt(0)}>
                {/* The adapter only receives the current server page, so this
                    feature's "all rows" scope is exactly the visible page. */}
                <Checkbox
                  aria-label={allSelected ? t('lumi.select.clear', 'Clear selection') : t('lumi.table.selectAll', 'Select all rows')}
                  checked={allSelected ? true : someSelected ? 'indeterminate' : false}
                  disabled={rows.length === 0}
                  onCheckedChange={checked => table.toggleAllRowsSelected(checked === true, { deselectAll: true })}
                />
              </TableHead>
            )}
            {table.getHeaderGroups().flatMap(group => group.headers).map((header, index) => {
              const column = columnById.get(header.column.id)!
              const pin = pinAt(firstColumn + index, columnCellStyle(column))
              const activeOrder = header.column.getIsSorted()
              const SortIcon = activeOrder === 'asc' ? ArrowUpIcon : activeOrder === 'desc' ? ArrowDownIcon : ArrowUpDownIcon
              // The label sits flush with the values below it, so a right-aligned
              // column keeps its arrow on the inner side of the label.
              const trailing = columnAlign(column) === 'right'
              return (
                <TableHead key={column.field} {...pin} data-field={column.field} data-kind={column.kind} data-truncate={column.truncate || undefined} aria-sort={activeOrder ? (activeOrder === 'asc' ? 'ascending' : 'descending') : undefined}>
                  {column.sortable
                    ? (
                        // The arrow marks the column that is sorting, not every
                        // column that could: a header full of arrows reads as
                        // decoration and steals the width the labels need.
                        <Button data-table-sort className="group/sort font-normal" type="button" variant="ghost" size="sm" disabled={loading || !onSort} aria-label={activeOrder === 'asc' ? t('lumi.table.sortDescending', 'Sort {name} descending', { name: column.label ?? column.field }) : t('lumi.table.sortAscending', 'Sort {name} ascending', { name: column.label ?? column.field })} onClick={header.column.getToggleSortingHandler()}>
                          {trailing && <SortIcon className={activeOrder ? undefined : 'opacity-0 group-hover/sort:opacity-60 group-focus-visible/sort:opacity-60'} aria-hidden data-icon="inline-start" />}
                          {column.label ?? column.field}
                          {!trailing && <SortIcon className={activeOrder ? undefined : 'opacity-0 group-hover/sort:opacity-60 group-focus-visible/sort:opacity-60'} aria-hidden data-icon="inline-end" />}
                        </Button>
                      )
                    : column.kind === 'actions' && column.label === undefined
                      // Row actions are chrome, so the column is unlabelled in
                      // the design — but it still needs a spoken name.
                      ? <span className="sr-only">{t('lumi.table.actions', 'Actions')}</span>
                      : column.label ?? column.field}
                </TableHead>
              )
            })}
          </TableRow>
        </TableHeader>
        <TableBody>
          {loading
            ? Array.from({ length: 5 }, (_, index) => (
                <TableRow key={`loading-${index}`} aria-hidden className="h-(--lumi-row-height)">
                  {selectable && <TableCell {...pinAt(0)}><LumiSkeletonShape className="size-4 rounded-sm" data-slot="table-skeleton" /></TableCell>}
                  {shown.map((column, columnIndex) => {
                    const widths = ['w-[78%]', 'w-[58%]', 'w-[86%]', 'w-[48%]', 'w-[68%]'] as const
                    return <TableCell key={column.field} {...pinAt(firstColumn + columnIndex)}><LumiSkeletonShape className={cn('h-3 max-w-40 rounded-sm', widths[(columnIndex + index) % widths.length])} data-slot="table-skeleton" /></TableCell>
                  })}
                </TableRow>
              ))
            : rows.length === 0
              // An empty `empty` means the host draws its own empty state below
              // the table, so no blank row is left standing above it.
              ? empty
                ? (
                    <TableRow className="hover:bg-transparent">
                      <TableCell colSpan={columnCount} className="whitespace-normal" data-slot="table-empty">
                        <LumiEmpty size="sm" role="status" {...(typeof empty === 'string' ? { title: empty } : empty)} />
                      </TableCell>
                    </TableRow>
                  )
                : null
              : table.getRowModel().rows.map((tableRow, visibleIndex) => {
                  const row = tableRow.original
                  const key = keysById.get(tableRow.id) ?? rowId(row, tableRow.index)
                  const open = (details || treeColumn) && tableRow.getIsExpanded()
                  return (
                    <Fragment key={tableRow.id}>
                      <LumiTableRow
                        row={row}
                        rowId={tableRow.id}
                        rowKey={key}
                        rowIndex={tableRow.index}
                        stripe={striped && visibleIndex % 2 === 1}
                        depth={tableRow.depth}
                        selected={tableRow.getIsSelected()}
                        selectable={Boolean(selectable)}
                        highlighted={Boolean(highlightField && (row as Record<string, unknown>)[highlightField])}
                        agentHighlighted={flagged.has(String(key))}
                        treeColumn={treeColumn}
                        canExpand={details || (treeColumn && tableRow.getCanExpand())}
                        expanded={open}
                        tableRow={treeColumn ? tableRow : undefined}
                        roots={treeColumn ? roots : undefined}
                        shown={shown}
                        pins={pins}
                        firstColumn={firstColumn}
                        onRowClick={onRowClick}
                        onToggleSelect={handleToggleSelect}
                        onToggleExpand={handleToggleExpand}
                        renderCell={renderCell}
                        t={t}
                      />
                      {details && open && (
                        <TableRow data-detail="">
                          <TableCell colSpan={firstColumn + shown.length} className="whitespace-normal">
                            {renderExpandedRow?.(row, tableRow.index)}
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  )
                })}
        </TableBody>
        {/* Totals read like the foot of an invoice: label and amount side by
            side at the right edge, under the column they sum. */}
        {(Boolean(totals?.length) || summaryRows.length > 0) && (
          <TableFooter>
            {totals?.map(entry => (
              <TableRow key={text(entry.label)} data-emphasis={entry.emphasis || undefined}>
                {totalRuns.length === 0
                  ? <TableCell className="text-right text-muted-foreground">{text(entry.label)}</TableCell>
                  : totalRuns.map((run, runIndex) => (
                      <TableCell key={run.start} {...runPin(run)} className="text-right text-muted-foreground" colSpan={run.span}>
                        {runIndex === totalRuns.length - 1 ? text(entry.label) : null}
                      </TableCell>
                    ))}
                <TableCell {...pinAt(columnCount - 1)} className={entry.emphasis ? 'text-right font-semibold tabular-nums text-foreground' : 'text-right tabular-nums'} data-slot="table-total">{entry.value}</TableCell>
              </TableRow>
            ))}
            {summaryRows.map(({ key, label, values }) => (
              <TableRow key={`summary-${key}`} data-summary={key} data-bold={summaryBold || undefined} aria-label={label}>
                {selectable && <TableCell {...pinAt(0)} />}
                {shown.map((column, index) => (
                  <TableCell
                    key={column.field}
                    {...pinAt(firstColumn + index, columnCellStyle(column))}
                    data-field={column.field}
                    data-kind={column.kind}
                    data-truncate={column.truncate || undefined}
                  >
                    {index === labelIndex && <span data-slot="table-summary-label" title={label}>{label}</span>}
                    {values[index] !== undefined && <span data-slot="table-summary-value" className="tabular-nums" title={column.truncate ? values[index] : undefined}>{values[index]}</span>}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableFooter>
        )}
      </Table>
      {/* Keep the portal outside clickable rows so viewer controls never open a record. */}
      {preview && <LumiLightbox className="lumi-table-preview" items={[preview]} open onOpenChange={open => !open && setPreview(null)} />}
      {(summary || countShown) && (
        <p data-slot="table-summary" className="m-0 flex items-center justify-between gap-3 border-t border-border px-4 py-3 text-[length:var(--lumi-fs-label)] text-muted-foreground">
          <span>{summary}</span>
          {countShown && <span className="tabular-nums">{t('lumi.table.total', '{count} total', { count: total })}</span>}
        </p>
      )}
    </div>
  )
}

/**
 * A read-only record: label above value, wrapping into as many columns as the
 * container allows. Detail pages stack these where a form would put fields.
 */
export function LumiDescriptionList(props: DescriptionListProps & HostProps): ReactElement {
  const { t } = useUiText()
  const { items, layout = 'grid', bordered, className, ...rest } = props
  const rows = layout === 'rows'
  const display = (value: (typeof items)[number]['value']): string =>
    value === null || value === undefined
      ? EMPTY_TEXT
      : typeof value === 'boolean'
        ? value ? t('lumi.common.yes', 'Yes') : t('lumi.common.no', 'No')
        : typeof value === 'object' ? text(value) : String(value)
  return (
    <dl {...rest} className={cn('grid', rows ? 'gap-y-2' : 'gap-x-6 gap-y-4 [grid-template-columns:repeat(auto-fit,minmax(180px,1fr))]', className)} data-slot="description-list" data-layout={layout} data-bordered={bordered || undefined}>
      {items.map((item) => {
        const full = item.span === 'full'
        return (
          <div key={text(item.label)} className={cn('min-w-0', rows ? 'grid grid-cols-[minmax(6rem,auto)_minmax(0,1fr)] gap-3' : 'flex flex-col gap-1', full && 'col-span-full')}>
            <dt className={cn('text-muted-foreground', rows ? 'text-sm' : 'text-xs')}>{text(item.label)}</dt>
            <dd className={cn('m-0 text-sm text-foreground tabular-nums', full ? 'whitespace-pre-line break-words' : 'truncate')}>{display(item.value)}</dd>
          </div>
        )
      })}
    </dl>
  )
}

const NON_DIGITS = /\D/g

/**
 * The gap between page numbers doubles as a page box. A mouse opens it by
 * hovering and it stays while the pointer is over the gap or the box, or while
 * the box has focus; click, Enter and Space open it with focus in the field,
 * so touch and keyboard reach it too. Enter goes to the page, Escape closes.
 */
function PaginationJump({ page, count, disabled, position, onJump }: { page: number, count: number, disabled?: boolean, position?: boolean, onJump: (page: number) => void }): ReactElement {
  const { t } = useUiText()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const field = useRef<HTMLInputElement>(null)
  const hovered = useRef(false)
  const closing = useRef<number | undefined>(undefined)
  const hold = (): void => window.clearTimeout(closing.current)
  useEffect(() => hold, [])

  const show = (next: boolean): void => {
    hold()
    setOpen(next)
    if (!next) {
      hovered.current = false
      setDraft('')
    }
  }
  const enter = (event: ReactPointerEvent): void => {
    if (event.pointerType !== 'mouse' || disabled)
      return
    hold()
    if (!open) {
      hovered.current = true
      setOpen(true)
    }
  }
  const leave = (event: ReactPointerEvent): void => {
    if (event.pointerType !== 'mouse' || !hovered.current)
      return
    hold()
    closing.current = window.setTimeout(() => {
      if (document.activeElement !== field.current)
        show(false)
    }, 200)
  }

  const target = Number(draft)
  const valid = draft !== '' && Number.isInteger(target) && target >= 1 && target <= count
  const submit = (event: FormEvent): void => {
    event.preventDefault()
    if (!valid)
      return
    show(false)
    if (target !== page)
      onJump(target)
  }

  return (
    <Popover open={open} onOpenChange={show}>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-slot={position ? 'pagination-position' : 'pagination-ellipsis'}
          aria-label={position ? `${page} / ${count}, ${t('lumi.pagination.jump', 'Go to page')}` : t('lumi.pagination.jump', 'Go to page')}
          disabled={disabled || (position && count <= 1)}
          className={position
            ? 'flex h-control-md min-w-control-md items-center justify-center rounded-(--lumi-radius-control) px-2 tabular-nums text-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none data-[state=open]:bg-muted'
            : 'flex size-control-md items-center justify-center rounded-(--lumi-radius-control) text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 data-[state=open]:bg-muted data-[state=open]:text-foreground [&_svg]:size-4'}
          onPointerEnter={enter}
          onPointerLeave={leave}
          onClick={(event) => {
            // A click on a box the hover opened keeps it and moves into the field.
            if (open && hovered.current) {
              event.preventDefault()
              hovered.current = false
              field.current?.focus()
            }
          }}
        >
          {position ? `${page} / ${count}` : <MoreHorizontalIcon />}
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        sideOffset={6}
        className="w-auto p-2"
        data-slot="pagination-jump"
        onPointerEnter={enter}
        onPointerLeave={leave}
        // A hover only offers the box; focus moves in on click or from the keyboard.
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          if (!hovered.current)
            field.current?.focus()
        }}
      >
        <form className="flex items-center gap-2 text-(length:--lumi-fs-label) text-muted-foreground" onSubmit={submit}>
          <label className="flex items-center gap-2 whitespace-nowrap">
            {t('lumi.pagination.jumpTo', 'Go to')}
            <Input
              ref={field}
              inputMode="numeric"
              pattern="[0-9]*"
              enterKeyHint="go"
              className="h-control-sm w-14 px-2 text-center tabular-nums"
              placeholder={String(page)}
              value={draft}
              aria-invalid={draft !== '' && !valid ? true : undefined}
              onChange={event => setDraft(event.target.value.replace(NON_DIGITS, ''))}
              onFocus={() => {
                hovered.current = false
                hold()
              }}
            />
            {t('lumi.pagination.jumpOf', 'of {count}', { count })}
          </label>
        </form>
      </PopoverContent>
    </Popover>
  )
}

const PAGE_SIZE_DIGITS = /^\d+$/

function PageSizePicker({ pageSize, pageSizeOptions, disabled, onPageSizeChange }: Pick<PaginationProps, 'pageSize' | 'pageSizeOptions' | 'disabled' | 'onPageSizeChange'>): ReactElement {
  const { t } = useUiText()
  const [draft, setDraft] = useState<string | null>(null)
  const size = Number(draft)
  const valid = draft !== null && PAGE_SIZE_DIGITS.test(draft) && Number.isSafeInteger(size) && size > 0
  const label = t('lumi.pagination.customSize', 'Custom rows per page')
  const trigger = useRef<HTMLButtonElement>(null)
  const custom = useRef(false)
  const changeSize = (next: number): void => {
    if (!disabled && next !== pageSize)
      onPageSizeChange?.(next)
  }
  return (
    <Popover open={draft !== null} onOpenChange={open => !open && setDraft(null)}>
      <PopoverAnchor asChild>
        <span data-slot="pagination-page-size-label">
          <span aria-hidden>{t('lumi.pagination.rowsPerPage', 'Rows per page')}</span>
          <Select
            value={String(pageSize)}
            disabled={disabled}
            onValueChange={(value) => {
              if (value === 'custom')
                custom.current = true
              else if (value)
                changeSize(Number(value))
            }}
          >
            <SelectTrigger
              ref={trigger}
              className={cn('lumi-select-trigger lumi-pagination-size font-normal', FIELD_TRIGGER_CLASS)}
              aria-label={t('lumi.pagination.pageSizeName', 'Page size')}
              data-lumi-control-size="md"
            >
              <SelectValue>{pageSize}</SelectValue>
            </SelectTrigger>
            <SelectContent
              position="popper"
              onCloseAutoFocus={(event) => {
                // Hand focus to the editor only after the select has released it.
                if (custom.current) {
                  custom.current = false
                  event.preventDefault()
                  setDraft('')
                }
              }}
            >
              {pageSizeOptions?.map(value => <SelectItem key={value} value={String(value)}>{value}</SelectItem>)}
              <SelectItem value="custom">{t('lumi.pagination.custom', 'Custom')}</SelectItem>
            </SelectContent>
          </Select>
        </span>
      </PopoverAnchor>
      <PopoverContent
        side="top"
        align="end"
        className="w-52 p-3"
        aria-label={label}
        onEscapeKeyDown={() => trigger.current?.focus()}
      >
        <form
          className="grid gap-2"
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            event.stopPropagation()
            if (!valid || disabled)
              return
            setDraft(null)
            trigger.current?.focus()
            changeSize(size)
          }}
        >
          <label className="grid gap-2 text-sm">
            {label}
            <Input
              aria-label={label}
              inputMode="numeric"
              enterKeyHint="done"
              autoComplete="off"
              placeholder={String(pageSize)}
              value={draft ?? ''}
              aria-invalid={draft && !valid ? true : undefined}
              onChange={event => setDraft(event.target.value)}
            />
          </label>
          {draft && !valid && <span role="alert" className="text-sm text-destructive">{t('lumi.pagination.invalidSize', 'Enter a positive whole number')}</span>}
          <Button type="submit" disabled={!valid || disabled}>{t('lumi.common.confirm', 'Confirm')}</Button>
        </form>
      </PopoverContent>
    </Popover>
  )
}

/**
 * One row under the table: what you are looking at on the left, how to move
 * through it on the right. `pages` numbers the pages for lists people jump
 * around in; `simple` says `3 / 12` in a fraction of the width for lists
 * walked a page at a time.
 */
export function LumiPagination(props: PaginationProps & HostProps): ReactElement {
  const { t } = useUiText()
  const { page, pageSize, total, disabled, ariaLabel = t('lumi.pagination.name', 'Pagination'), pageSizeOptions, showTotal = true, variant = 'pages', onPageChange, onPageSizeChange, className } = props
  const cursor = props.hasNextPage !== undefined
  const count = cursor ? page + (props.hasNextPage ? 1 : 0) : pageSize > 0 && Number.isFinite(total) ? Math.max(1, Math.ceil(total / pageSize)) : 1
  const navigate = (next: number) => (event: React.MouseEvent): void => {
    event.preventDefault()
    // A page past the end (rows were deleted or filtered away) steps back to the last one.
    const target = Math.min(next, count)
    if (!disabled && target >= 1 && target !== page)
      onPageChange?.(target)
  }
  return (
    <div className={className} data-slot="pagination-controls" data-variant={cursor ? 'simple' : variant}>
      {!cursor && showTotal && (
        <span data-slot="pagination-total">
          {t('lumi.pagination.totalCount', '{total} total', { total })}
        </span>
      )}
      {pageSizeOptions && (
        <PageSizePicker pageSize={pageSize} pageSizeOptions={pageSizeOptions} disabled={disabled} onPageSizeChange={onPageSizeChange} />
      )}
      <Pagination aria-label={ariaLabel}>
        <PaginationContent>
          <PaginationItem><PaginationPrevious text={t('lumi.pagination.previous', 'Previous')} aria-label={t('lumi.pagination.previousPage', 'Go to previous page')} href="#" aria-disabled={disabled || page <= 1} tabIndex={disabled || page <= 1 ? -1 : undefined} onClick={navigate(page - 1)} /></PaginationItem>
          {cursor || variant === 'simple'
            ? (
                <PaginationItem>
                  <span className="px-1 tabular-nums text-foreground" aria-current="page" data-slot="pagination-position">
                    {cursor ? t('lumi.pagination.page', 'Page {page}', { page }) : `${page} / ${count}`}
                  </span>
                </PaginationItem>
              )
            : [
                ...paginationRange(page, count).map((item, at) => (
                  <PaginationItem key={item === 'gap' ? `gap-${at}` : item} data-range>
                    {item === 'gap'
                      ? <PaginationJump page={page} count={count} disabled={disabled} onJump={next => onPageChange?.(next)} />
                      : (
                          <PaginationLink
                            href="#"
                            isActive={item === page}
                            aria-label={t('lumi.pagination.page', 'Page {page}', { page: item })}
                            aria-disabled={disabled || undefined}
                            tabIndex={disabled ? -1 : undefined}
                            onClick={navigate(item)}
                          >
                            {item}
                          </PaginationLink>
                        )}
                  </PaginationItem>
                )),
                // A narrow strip trades the numbers for the position, which opens the same jump box.
                <PaginationItem key="position" data-compact>
                  <PaginationJump page={page} count={count} disabled={disabled} position onJump={next => onPageChange?.(next)} />
                </PaginationItem>,
              ]}
          <PaginationItem><PaginationNext text={t('lumi.pagination.next', 'Next')} aria-label={t('lumi.pagination.nextPage', 'Go to next page')} href="#" aria-disabled={disabled || page >= count} tabIndex={disabled || page >= count ? -1 : undefined} onClick={navigate(page + 1)} /></PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  )
}

/** Wraps a table whose host scrolls it (a data grid), so the table does not scroll on its own. */
export function LumiTableScrollOwner({ children }: { children: ReactNode }): ReactElement {
  return <TableScrollOwnedContext.Provider value>{children}</TableScrollOwnedContext.Provider>
}
