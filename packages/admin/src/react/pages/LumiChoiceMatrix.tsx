import type { Filter, Meta } from '@duxweb/lumi'
import type { ReactElement } from 'react'
import { LumiCheckbox, LumiEmpty, LumiSkeleton } from '@duxweb/lumi-ui'
import { Fragment, useMemo } from 'react'

export interface ChoiceMatrixRow {
  key: string
  label: string
  description?: string
  group?: string
  groupLabel?: string
  disabled?: boolean
  columns?: string[]
}

export interface ChoiceMatrixColumn {
  key: string
  label: string
  description?: string
  disabled?: boolean
}

export interface ChoiceMatrixSource {
  resource: string
  dataProviderName?: string
  meta?: Meta
  filters?: Filter[]
  keyField?: string
  labelField?: string
  descriptionField?: string
  groupField?: string
  groupLabelField?: string
  columnsField?: string
  pageSize?: number
}

export type ChoiceMatrixValue = Record<string, string[]> | Record<string, Record<string, boolean>> | null

export interface LumiChoiceMatrixProps {
  rows?: ChoiceMatrixRow[]
  columns?: ChoiceMatrixColumn[]
  value?: ChoiceMatrixValue
  valueFormat?: 'list' | 'map'
  onChange?: (value: Record<string, string[]> | Record<string, Record<string, boolean>>) => void
  rowHeader?: string
  selectAll?: boolean
  title?: string
  description?: string
  emptyText?: string
  loading?: boolean
  disabled?: boolean
  readonly?: boolean
  invalid?: boolean
  ariaLabel?: string
  className?: string
}

function normalizeMap(value: ChoiceMatrixValue | undefined): Record<string, Set<string>> {
  const result: Record<string, Set<string>> = {}
  if (!value || typeof value !== 'object')
    return result
  for (const [rowKey, entry] of Object.entries(value)) {
    if (Array.isArray(entry)) {
      result[rowKey] = new Set(entry.map(item => String(item)))
    }
    else if (entry && typeof entry === 'object') {
      const set = new Set<string>()
      for (const [colKey, checked] of Object.entries(entry)) {
        if (checked)
          set.add(colKey)
      }
      result[rowKey] = set
    }
  }
  return result
}

function serializeMatrix(
  state: Record<string, Set<string>>,
  rows: ChoiceMatrixRow[],
  columns: ChoiceMatrixColumn[],
  format: 'list' | 'map',
): Record<string, string[]> | Record<string, Record<string, boolean>> {
  const colOrder = columns.map(col => col.key)
  if (format === 'map') {
    const out: Record<string, Record<string, boolean>> = {}
    for (const row of rows) {
      const chosen = state[row.key] ?? new Set<string>()
      const rowMap: Record<string, boolean> = {}
      for (const colKey of colOrder)
        rowMap[colKey] = chosen.has(colKey)
      out[row.key] = rowMap
    }
    return out
  }
  const out: Record<string, string[]> = {}
  for (const row of rows) {
    const chosen = state[row.key] ?? new Set<string>()
    out[row.key] = colOrder.filter(colKey => chosen.has(colKey))
  }
  // Preserve any extra keys already in state for rows not currently displayed.
  for (const [rowKey, set] of Object.entries(state)) {
    if (!(rowKey in out))
      out[rowKey] = [...set]
  }
  return out
}

function rowSupportsColumn(row: ChoiceMatrixRow, colKey: string): boolean {
  if (!row.columns || row.columns.length === 0)
    return true
  return row.columns.includes(colKey)
}

/**
 * Two-dimensional grouped checkbox matrix for notification routing rules,
 * permission matrices, and capability toggles.
 */
export function LumiChoiceMatrix(props: LumiChoiceMatrixProps): ReactElement {
  const {
    rows = [],
    columns = [],
    value,
    valueFormat = 'list',
    onChange,
    rowHeader,
    selectAll = true,
    title,
    description,
    emptyText,
    loading = false,
    disabled = false,
    readonly = false,
    invalid = false,
    ariaLabel,
    className,
  } = props

  const locked = Boolean(disabled || readonly)
  const stateMap = useMemo(() => normalizeMap(value), [value])

  const groups = useMemo(() => {
    const order: Array<{ key: string, label: string, rows: ChoiceMatrixRow[] }> = []
    const byKey = new Map<string, { key: string, label: string, rows: ChoiceMatrixRow[] }>()
    for (const row of rows) {
      const gKey = row.group ?? ''
      let group = byKey.get(gKey)
      if (!group) {
        group = { key: gKey, label: row.groupLabel ?? gKey, rows: [] }
        byKey.set(gKey, group)
        order.push(group)
      }
      group.rows.push(row)
    }
    return order
  }, [rows])

  const hasGroups = groups.length > 1 || (groups.length === 1 && groups[0]!.key !== '')

  const commit = (next: Record<string, Set<string>>): void => {
    if (locked)
      return
    onChange?.(serializeMatrix(next, rows, columns, valueFormat))
  }

  const cloneState = (): Record<string, Set<string>> => {
    const copy: Record<string, Set<string>> = {}
    for (const [k, v] of Object.entries(stateMap))
      copy[k] = new Set(v)
    return copy
  }

  const toggleCell = (rowKey: string, colKey: string, checked: boolean): void => {
    const next = cloneState()
    const set = next[rowKey] ?? new Set<string>()
    if (checked)
      set.add(colKey)
    else
      set.delete(colKey)
    next[rowKey] = set
    commit(next)
  }

  const toggleRow = (row: ChoiceMatrixRow, checked: boolean): void => {
    const next = cloneState()
    const set = new Set(next[row.key] ?? [])
    for (const col of columns) {
      if (col.disabled || !rowSupportsColumn(row, col.key))
        continue
      if (checked)
        set.add(col.key)
      else
        set.delete(col.key)
    }
    next[row.key] = set
    commit(next)
  }

  const toggleColumn = (col: ChoiceMatrixColumn, checked: boolean): void => {
    const next = cloneState()
    for (const row of rows) {
      if (row.disabled || !rowSupportsColumn(row, col.key))
        continue
      const set = new Set(next[row.key] ?? [])
      if (checked)
        set.add(col.key)
      else
        set.delete(col.key)
      next[row.key] = set
    }
    commit(next)
  }

  if (loading) {
    return (
      <div className={className ?? 'space-y-2'} data-slot="choice-matrix" data-loading="true" aria-label={ariaLabel}>
        <LumiSkeleton className="h-9 w-full" />
        <LumiSkeleton className="h-9 w-full" />
        <LumiSkeleton className="h-9 w-full" />
      </div>
    )
  }

  if (rows.length === 0 || columns.length === 0) {
    return (
      <div className={className ?? 'rounded-lg border border-border p-4'} data-slot="choice-matrix" aria-label={ariaLabel}>
        <LumiEmpty title={emptyText ?? 'No matrix items'} />
      </div>
    )
  }

  return (
    <div
      className={className ?? 'space-y-3'}
      data-slot="choice-matrix"
      data-invalid={invalid || undefined}
      aria-label={ariaLabel}
    >
      {(title || description) && (
        <div className="space-y-1">
          {title && <div className="text-sm font-medium text-foreground">{title}</div>}
          {description && <p className="text-xs text-muted-foreground">{description}</p>}
        </div>
      )}
      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-border bg-muted/40">
              <th className="px-4 py-3 text-left font-normal text-muted-foreground">
                {rowHeader ?? ''}
              </th>
              {columns.map((col) => {
                const eligibleRows = rows.filter(row => !row.disabled && rowSupportsColumn(row, col.key))
                const allChecked = eligibleRows.length > 0 && eligibleRows.every(row => stateMap[row.key]?.has(col.key))
                return (
                  <th key={col.key} className="min-w-24 px-3 py-3 text-center font-normal text-foreground">
                    <div className="inline-flex flex-col items-center gap-1">
                      <span>{col.label}</span>
                      {selectAll && !locked && !col.disabled && eligibleRows.length > 0 && (
                        <LumiCheckbox
                          value={allChecked}
                          ariaLabel={col.label}
                          onChange={next => toggleColumn(col, next)}
                        />
                      )}
                    </div>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {groups.map(group => (
              <Fragment key={group.key || '__default'}>
                {hasGroups && group.label && (
                  <tr className="border-b border-border bg-muted/20">
                    <td colSpan={columns.length + 1} className="px-4 py-2 text-xs text-muted-foreground">
                      {group.label}
                    </td>
                  </tr>
                )}
                {group.rows.map((row) => {
                  const rowDisabled = Boolean(locked || row.disabled)
                  const eligibleCols = columns.filter(col => !col.disabled && rowSupportsColumn(row, col.key))
                  const rowAllChecked = eligibleCols.length > 0 && eligibleCols.every(col => stateMap[row.key]?.has(col.key))
                  return (
                    <tr key={row.key} className="border-b border-border last:border-b-0">
                      <td className="px-4 py-3 align-middle">
                        <div className="flex items-start gap-2">
                          {selectAll && !rowDisabled && eligibleCols.length > 0 && (
                            <div className="pt-0.5">
                              <LumiCheckbox
                                value={rowAllChecked}
                                ariaLabel={row.label}
                                onChange={next => toggleRow(row, next)}
                              />
                            </div>
                          )}
                          <div className="min-w-0">
                            <div className="text-sm text-foreground">{row.label}</div>
                            {row.description && (
                              <div className="text-xs text-muted-foreground">{row.description}</div>
                            )}
                          </div>
                        </div>
                      </td>
                      {columns.map((col) => {
                        const supported = rowSupportsColumn(row, col.key)
                        if (!supported) {
                          return (
                            <td key={col.key} className="px-3 py-3 text-center text-muted-foreground">
                              —
                            </td>
                          )
                        }
                        const cellChecked = Boolean(stateMap[row.key]?.has(col.key))
                        const cellDisabled = Boolean(rowDisabled || col.disabled)
                        return (
                          <td key={col.key} className="px-3 py-3 text-center align-middle">
                            <div className="inline-flex justify-center">
                              <LumiCheckbox
                                value={cellChecked}
                                disabled={cellDisabled}
                                readonly={readonly}
                                ariaLabel={`${row.label} - ${col.label}`}
                                onChange={next => toggleCell(row.key, col.key, next)}
                              />
                            </div>
                          </td>
                        )
                      })}
                    </tr>
                  )
                })}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
