import type { Filter, Meta } from '@duxweb/lumi'
import type { ReactElement, ReactNode } from 'react'
import { LumiButton, LumiCheckbox, LumiEmpty, LumiIcon, LumiInput, LumiSkeleton, useUiText } from '@duxweb/lumi-ui'
import { Fragment, useMemo, useState } from 'react'

export interface ChoiceMatrixRow {
  key: string
  label: string
  description?: string
  group?: string
  groupLabel?: string
  disabled?: boolean
  columns?: string[]
  raw?: Record<string, unknown>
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
  variant?: 'card' | 'embedded'
  onChange?: (value: Record<string, string[]> | Record<string, Record<string, boolean>>) => void
  rowHeader?: string
  statusHeader?: string
  renderRowStatus?: (row: Record<string, unknown>, index: number) => ReactNode
  actionsHeader?: string
  renderRowActions?: (row: Record<string, unknown>, index: number) => ReactNode
  selectAll?: boolean
  searchable?: boolean
  searchPlaceholder?: string
  collapsible?: boolean
  showSummary?: boolean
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
  const { t } = useUiText()
  const {
    rows = [],
    columns = [],
    value,
    valueFormat = 'list',
    variant = 'card',
    onChange,
    rowHeader,
    statusHeader,
    renderRowStatus,
    actionsHeader,
    renderRowActions,
    selectAll = true,
    searchable = false,
    searchPlaceholder,
    collapsible = false,
    showSummary = false,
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

  const [query, setQuery] = useState('')
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})

  const locked = Boolean(disabled || readonly)
  const stateMap = useMemo(() => normalizeMap(value), [value])
  const trimmedQuery = searchable ? query.trim().toLowerCase() : ''

  const filteredRows = useMemo(() => {
    if (!trimmedQuery)
      return rows
    return rows.filter((row) => {
      const haystack = [row.label, row.description, row.groupLabel, row.group, row.key]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
      return haystack.includes(trimmedQuery)
    })
  }, [rows, trimmedQuery])

  const groups = useMemo(() => {
    const order: Array<{ key: string, label: string, rows: ChoiceMatrixRow[] }> = []
    const byKey = new Map<string, { key: string, label: string, rows: ChoiceMatrixRow[] }>()
    for (const row of filteredRows) {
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
  }, [filteredRows])

  const allGroupKeys = useMemo(() => {
    const keys: string[] = []
    const seen = new Set<string>()
    for (const row of rows) {
      const gKey = row.group ?? ''
      if (!seen.has(gKey)) {
        seen.add(gKey)
        keys.push(gKey)
      }
    }
    return keys
  }, [rows])

  const hasGroups = allGroupKeys.length > 1 || (allGroupKeys.length === 1 && allGroupKeys[0] !== '')

  const totals = useMemo(() => {
    let selected = 0
    let total = 0
    for (const row of rows) {
      for (const col of columns) {
        if (!rowSupportsColumn(row, col.key))
          continue
        total++
        if (stateMap[row.key]?.has(col.key))
          selected++
      }
    }
    return { selected, total }
  }, [rows, columns, stateMap])

  const allCollapsed = hasGroups && allGroupKeys.every(k => Boolean(collapsed[k]))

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
    for (const row of filteredRows) {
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

  const toggleGroup = (groupKey: string): void => {
    setCollapsed(prev => ({ ...prev, [groupKey]: !prev[groupKey] }))
  }

  const toggleAllGroups = (): void => {
    const nextCollapsed = !allCollapsed
    const map: Record<string, boolean> = {}
    for (const k of allGroupKeys)
      map[k] = nextCollapsed
    setCollapsed(map)
  }

  const rootClass = ['lumi-choice-matrix', className].filter(Boolean).join(' ')

  if (loading) {
    return (
      <div className={rootClass} data-slot="choice-matrix" data-variant={variant} data-loading="true" aria-label={ariaLabel}>
        <div className="lumi-choice-matrix__surface">
          <div className="lumi-choice-matrix__loading">
            <LumiSkeleton className="h-9 w-full" />
            <LumiSkeleton className="h-9 w-full" />
            <LumiSkeleton className="h-9 w-full" />
          </div>
        </div>
      </div>
    )
  }

  if (rows.length === 0 || columns.length === 0) {
    return (
      <div className={rootClass} data-slot="choice-matrix" data-variant={variant} aria-label={ariaLabel}>
        <div className="lumi-choice-matrix__surface lumi-choice-matrix__empty">
          <LumiEmpty title={emptyText ?? 'No matrix items'} />
        </div>
      </div>
    )
  }

  const showToolbar = Boolean(searchable || showSummary || (collapsible && hasGroups))
  const hasStatus = Boolean(renderRowStatus)
  const hasActions = Boolean(renderRowActions)
  const totalColSpan = columns.length + 1 + (hasStatus ? 1 : 0) + (hasActions ? 1 : 0)
  let flatRowIndex = 0

  return (
    <div
      className={rootClass}
      data-slot="choice-matrix"
      data-variant={variant}
      data-invalid={invalid || undefined}
      aria-label={ariaLabel}
    >
      {(title || description) && (
        <div className="lumi-choice-matrix__header">
          {title && <div className="lumi-choice-matrix__title">{title}</div>}
          {description && <p className="lumi-choice-matrix__description">{description}</p>}
        </div>
      )}
      <div className="lumi-choice-matrix__surface">
        {showToolbar && (
          <div className="lumi-choice-matrix__toolbar">
            {searchable && (
              <div className="lumi-choice-matrix__search">
                <LumiInput
                  size="sm"
                  value={query}
                  onChange={setQuery}
                  placeholder={searchPlaceholder ?? t('lumi.choiceMatrix.searchPlaceholder', 'Search items…')}
                  prefix={<LumiIcon name="search" />}
                  clearable
                />
              </div>
            )}
            <div className="lumi-choice-matrix__meta">
              {(showSummary || searchable) && (
                <span className="lumi-choice-matrix__summary">
                  {t('lumi.choiceMatrix.selectedCount', '{selected} / {total} enabled', {
                    selected: String(totals.selected),
                    total: String(totals.total),
                  })}
                </span>
              )}
              {collapsible && hasGroups && !trimmedQuery && (
                <LumiButton
                  type="button"
                  size="sm"
                  appearance="ghost"
                  label={allCollapsed
                    ? t('lumi.choiceMatrix.expandAll', 'Expand all')
                    : t('lumi.choiceMatrix.collapseAll', 'Collapse all')}
                  onClick={toggleAllGroups}
                />
              )}
            </div>
          </div>
        )}
        <div className="lumi-choice-matrix__scroll">
          <table className="lumi-choice-matrix__table">
            <thead>
              <tr>
                <th className="lumi-choice-matrix__row-th">
                  {rowHeader ?? ''}
                </th>
                {columns.map((col) => {
                  const eligibleRows = filteredRows.filter(row => !row.disabled && rowSupportsColumn(row, col.key))
                  const checkedCount = eligibleRows.filter(row => stateMap[row.key]?.has(col.key)).length
                  const allChecked = eligibleRows.length > 0 && checkedCount === eligibleRows.length
                  const indeterminate = checkedCount > 0 && checkedCount < eligibleRows.length
                  return (
                    <th key={col.key} className="lumi-choice-matrix__col-th">
                      <div className="lumi-choice-matrix__col-head">
                        <span>{col.label}</span>
                        {selectAll && !locked && !col.disabled && eligibleRows.length > 0 && (
                          <LumiCheckbox
                            value={allChecked}
                            indeterminate={indeterminate}
                            ariaLabel={col.label}
                            onChange={next => toggleColumn(col, next)}
                          />
                        )}
                      </div>
                    </th>
                  )
                })}
                {hasStatus && (
                  <th className="lumi-choice-matrix__status-th">
                    {statusHeader ?? ''}
                  </th>
                )}
                {hasActions && (
                  <th className="lumi-choice-matrix__actions-th">
                    {actionsHeader ?? ''}
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {filteredRows.length === 0
                ? (
                    <tr>
                      <td colSpan={totalColSpan} className="lumi-choice-matrix__empty-filter">
                        {t('lumi.choiceMatrix.emptyFilter', 'No matching items')}
                      </td>
                    </tr>
                  )
                : groups.map((group) => {
                    const isCollapsed = Boolean(collapsible && !trimmedQuery && collapsed[group.key])
                    let groupSelected = 0
                    let groupTotal = 0
                    for (const row of group.rows) {
                      for (const col of columns) {
                        if (!rowSupportsColumn(row, col.key))
                          continue
                        groupTotal++
                        if (stateMap[row.key]?.has(col.key))
                          groupSelected++
                      }
                    }
                    return (
                      <Fragment key={group.key || '__default'}>
                        {hasGroups && group.label && (
                          <tr className="lumi-choice-matrix__group-row">
                            <td colSpan={totalColSpan}>
                              {collapsible
                                ? (
                                    <button
                                      type="button"
                                      className="lumi-choice-matrix__group-toggle"
                                      aria-expanded={!isCollapsed}
                                      onClick={() => toggleGroup(group.key)}
                                    >
                                      <LumiIcon name={isCollapsed ? 'chevron-right' : 'chevron-down'} />
                                      <span>{group.label}</span>
                                      <span className="lumi-choice-matrix__group-count">
                                        {groupSelected}
                                        /
                                        {groupTotal}
                                      </span>
                                    </button>
                                  )
                                : (
                                    <div className="lumi-choice-matrix__group-label">
                                      <span>{group.label}</span>
                                    </div>
                                  )}
                            </td>
                          </tr>
                        )}
                        {!isCollapsed && group.rows.map((row) => {
                          const rowIndex = flatRowIndex++
                          const rowDisabled = Boolean(locked || row.disabled)
                          const eligibleCols = columns.filter(col => !col.disabled && rowSupportsColumn(row, col.key))
                          const rowCheckedCount = eligibleCols.filter(col => stateMap[row.key]?.has(col.key)).length
                          const rowAllChecked = eligibleCols.length > 0 && rowCheckedCount === eligibleCols.length
                          const rowIndeterminate = rowCheckedCount > 0 && rowCheckedCount < eligibleCols.length
                          return (
                            <tr key={row.key} className="lumi-choice-matrix__row">
                              <td className="lumi-choice-matrix__row-cell">
                                <div className="lumi-choice-matrix__row-head" data-has-desc={row.description ? 'true' : undefined}>
                                  {selectAll && !rowDisabled && eligibleCols.length > 0 && (
                                    <div className="lumi-choice-matrix__row-check">
                                      <LumiCheckbox
                                        value={rowAllChecked}
                                        indeterminate={rowIndeterminate}
                                        ariaLabel={row.label}
                                        onChange={next => toggleRow(row, next)}
                                      />
                                    </div>
                                  )}
                                  <div className="lumi-choice-matrix__row-copy">
                                    <div className="lumi-choice-matrix__row-label">{row.label}</div>
                                    {row.description && (
                                      <div className="lumi-choice-matrix__row-desc">{row.description}</div>
                                    )}
                                  </div>
                                </div>
                              </td>
                              {columns.map((col) => {
                                const supported = rowSupportsColumn(row, col.key)
                                if (!supported) {
                                  return (
                                    <td key={col.key} className="lumi-choice-matrix__cell lumi-choice-matrix__cell--unsupported">
                                      —
                                    </td>
                                  )
                                }
                                const cellChecked = Boolean(stateMap[row.key]?.has(col.key))
                                const cellDisabled = Boolean(rowDisabled || col.disabled)
                                return (
                                  <td key={col.key} className="lumi-choice-matrix__cell">
                                    <div className="lumi-choice-matrix__cell-inner">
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
                              {(hasStatus || hasActions) && (() => {
                                const rowPayload = {
                                  ...(row.raw ?? {}),
                                  key: row.key,
                                  code: row.raw?.code ?? row.key,
                                  label: row.label,
                                  description: row.description,
                                  group: row.group,
                                  groupLabel: row.groupLabel,
                                }
                                return (
                                  <>
                                    {hasStatus && (
                                      <td className="lumi-choice-matrix__status-cell">
                                        <div className="lumi-choice-matrix__status-inner">
                                          {renderRowStatus!(rowPayload, rowIndex)}
                                        </div>
                                      </td>
                                    )}
                                    {hasActions && (
                                      <td className="lumi-choice-matrix__actions-cell">
                                        <div className="lumi-choice-matrix__actions-inner">
                                          {renderRowActions!(rowPayload, rowIndex)}
                                        </div>
                                      </td>
                                    )}
                                  </>
                                )
                              })()}
                            </tr>
                          )
                        })}
                      </Fragment>
                    )
                  })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
