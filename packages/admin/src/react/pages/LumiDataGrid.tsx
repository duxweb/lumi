import type { PaginationProps, SelectionExtra, TableProps, TableSelection, TableSlots } from '@duxweb/lumi-ui'
import type { ReactElement, ReactNode } from 'react'
import type { LumiRecoverablePageState } from './state.js'
import { LumiButton, LumiScrollArea, LumiSelectionExtras, LumiSpinner, LumiTableScrollOwner, LumiPagination as Pagination, LumiSelectionBar as SelectionBar, LumiTable as Table, useSelectionExtras, useUiText } from '@duxweb/lumi-ui'
import { useCallback, useMemo } from 'react'
import { LumiEmptyState } from './state.js'

const ignorePageChange: NonNullable<PaginationProps['onPageChange']> = () => {}
const EMPTY_ROWS: Record<string, unknown>[] = []
const EMPTY_KEYS: Array<string | number> = []

/**
 * The sizes offered beside the pager, with the current one among them so the
 * select never shows a value it does not list. Without a handler the pager is
 * a display and offers none.
 */
export function gridPageSizes(pageSize: number, options: readonly number[] | undefined, onPageSizeChange: unknown): number[] | undefined {
  if (!options?.length || typeof onPageSizeChange !== 'function')
    return undefined
  return [...new Set([...options, pageSize].filter(size => Number.isInteger(size) && size > 0))].sort((a, b) => a - b)
}

export interface LumiDataGridProps extends Omit<TableProps, 'loading' | 'empty' | 'total'>, TableSlots {
  page: number
  pageSize: number
  total: number
  loading?: boolean
  disabled?: boolean
  pageSizeOptions?: number[]
  state?: LumiRecoverablePageState
  onPageChange: NonNullable<PaginationProps['onPageChange']>
  onPageSizeChange?: NonNullable<PaginationProps['onPageSizeChange']>
  ariaLabel?: string
  /** Leads the footer, before the row count; a list page puts its column menu here. */
  footerStart?: ReactNode
  /** Show the leading "Reference in chat" quick button in each row's actions column when the AI assistant is enabled (defaults to true). */
  aiReference?: boolean
  /** Suppresses the grid's own selection bar when an enclosing list page renders it. */
  hideSelectionBar?: boolean
}

const NO_EXTRAS: readonly SelectionExtra[] = []

/** The selected keys with the row of each the grid has loaded, for a selection bar's added commands. */
export function gridSelection(keys: ReadonlyArray<string | number>, rows: ReadonlyArray<Record<string, unknown>>, rowKey = 'id', childrenField?: string): TableSelection {
  // A tree grid's sub-rows can be selected too, so look below the top level.
  const byKey = new Map<string, Record<string, unknown>>()
  const walk = (list: ReadonlyArray<Record<string, unknown>>): void => list.forEach((row) => {
    const id = String(row[rowKey])
    if (!byKey.has(id))
      byKey.set(id, row)
    const children = childrenField ? row[childrenField] : undefined
    if (Array.isArray(children))
      walk(children as Record<string, unknown>[])
  })
  walk(rows)
  return { keys: [...keys], rows: keys.map(key => byKey.get(String(key))) }
}

export function LumiDataGrid(props: LumiDataGridProps): ReactElement {
  const { t } = useUiText()
  const extras = useSelectionExtras()
  const {
    page,
    pageSize,
    total,
    loading,
    disabled,
    pageSizeOptions,
    state,
    onPageChange,
    onPageSizeChange,
    ariaLabel = t('lumi.list.pagination', 'Results pagination'),
    bulkActions,
    onBulkAction,
    footerStart,
    aiReference,
    hideSelectionBar,
    ...tableProps
  } = props
  const inferredEmpty: LumiRecoverablePageState | undefined = !loading && !state && tableProps.rows.length === 0
    ? { kind: 'empty', title: t('lumi.list.noResults', 'No results'), reason: t('lumi.list.noRecords', 'No matching records'), nextStep: t('lumi.list.adjustOrCreate', 'Adjust the filters or create a record') }
    : undefined
  const visibleState = state ?? inferredEmpty
  const unavailable = Boolean(loading || disabled)
  const actionsLabel = t('lumi.table.actions', 'Actions')
  const scrollRegionLabel = t('lumi.list.scrollRegion', 'Scrollable data table')
  // The row-action column is named "Actions" unless the page names it, so the
  // header band has no hole at its end. A menu is one disclosure in a fixed
  // width; inline controls take the width they need. It stays pinned to the
  // end unless the page pins it elsewhere, so it stacks with other end-pinned
  // columns instead of covering them.
  // Only the skeleton drops interactive chrome. A refetch behind current rows
  // keeps the same columns and checkboxes — swapping them would make the table
  // jump on every filter change — and just ignores input until it settles.
  const referenceExtra = aiReference === false ? undefined : extras.find(extra => extra.value === 'agent-reference')
  const hasLeadingActions = Boolean(referenceExtra || tableProps.renderRowLeadingActions)
  const resolvedRowLeadingActions = useMemo<TableSlots['renderRowLeadingActions']>(() => {
    if (!hasLeadingActions)
      return undefined
    return (row, index, rowId) => (
      <>
        {referenceExtra && (
          <LumiButton
            size="sm"
            appearance="ghost"
            shape="square"
            icon={referenceExtra.icon ?? 'bubble-chat'}
            label={referenceExtra.label}
            disabled={disabled}
            data-slot="table-row-reference"
            onClick={() => referenceExtra.onSelect({ keys: [rowId], rows: [row] })}
          />
        )}
        {tableProps.renderRowLeadingActions?.(row, index, rowId)}
      </>
    )
  }, [hasLeadingActions, referenceExtra, disabled, tableProps.renderRowLeadingActions])
  const columns = useMemo(() => {
    const shaped = tableProps.columns.map(column => column.kind === 'actions'
      ? { ...column, label: column.label ?? actionsLabel, width: column.width ?? (hasLeadingActions ? '88px' : '72px'), align: 'right' as const, fixed: column.fixed ?? 'right' as const }
      : column)
    return loading
      ? shaped.map(column => ({
          ...column,
          sortable: false,
          actions: column.actions ? [] : undefined,
        }))
      : shaped
  }, [tableProps.columns, loading, actionsLabel, hasLeadingActions])
  const showSelectionBar = Boolean(!hideSelectionBar && tableProps.selectable && (bulkActions || extras.length) && tableProps.selectedKeys?.length)
  const selection = useMemo(
    () => showSelectionBar && tableProps.selectedKeys
      ? gridSelection(tableProps.selectedKeys, tableProps.rows, tableProps.rowKey, tableProps.tree ? (tableProps.childrenField ?? 'children') : undefined)
      : undefined,
    [showSelectionBar, tableProps.selectedKeys, tableProps.rows, tableProps.rowKey, tableProps.tree, tableProps.childrenField],
  )
  const handleBulkAction = useCallback(
    (action: string) => onBulkAction?.({ action, keys: [...(tableProps.selectedKeys ?? EMPTY_KEYS)] }),
    [onBulkAction, tableProps.selectedKeys],
  )
  const handleClearSelection = useCallback(
    () => tableProps.onSelectionChange?.([]),
    [tableProps.onSelectionChange],
  )
  const guardedOnSort = useMemo(
    () => !loading && tableProps.onSort
      ? (...args: Parameters<NonNullable<TableProps['onSort']>>) => {
          if (!disabled)
            tableProps.onSort?.(...args)
        }
      : undefined,
    [loading, disabled, tableProps.onSort],
  )
  const guardedOnRowClick = useMemo(
    () => !loading && tableProps.onRowClick
      ? (...args: Parameters<NonNullable<TableProps['onRowClick']>>) => {
          if (!disabled)
            tableProps.onRowClick?.(...args)
        }
      : undefined,
    [loading, disabled, tableProps.onRowClick],
  )
  const guardedOnRowAction = useMemo(
    () => !loading && tableProps.onRowAction
      ? (...args: Parameters<NonNullable<TableProps['onRowAction']>>) => {
          if (!disabled)
            tableProps.onRowAction?.(...args)
        }
      : undefined,
    [loading, disabled, tableProps.onRowAction],
  )
  const guardedOnSelectionChange = useMemo(
    () => !loading && tableProps.onSelectionChange
      ? (...args: Parameters<NonNullable<TableProps['onSelectionChange']>>) => {
          if (!disabled)
            tableProps.onSelectionChange?.(...args)
        }
      : undefined,
    [loading, disabled, tableProps.onSelectionChange],
  )
  const resolvedPageSizes = useMemo(
    () => gridPageSizes(pageSize, pageSizeOptions, onPageSizeChange),
    [pageSize, pageSizeOptions, onPageSizeChange],
  )
  const viewportProps = useMemo(
    () => ({ 'tabIndex': loading ? undefined : 0, 'role': 'region' as const, 'aria-label': scrollRegionLabel, 'aria-hidden': loading || undefined }),
    [loading, scrollRegionLabel],
  )
  const hasRows = tableProps.rows.length > 0
  const showStateOverlay = Boolean(!loading && visibleState && hasRows)
  const showInlineState = Boolean(!loading && visibleState && !hasRows)
  const showLoadingOverlay = Boolean(loading || (disabled && !visibleState))
  return (
    <div className="lumi-data-grid" data-loading={loading || undefined} data-busy={(!loading && disabled) || undefined} aria-busy={unavailable || undefined}>
      {/* Above the scroller: a wide table must not carry the bar off-screen. */}
      {showSelectionBar && selection
        ? (
            <div className="lumi-list-page__batch">
              <SelectionBar
                count={tableProps.selectedKeys!.length}
                actions={bulkActions ?? []}
                selection={selection}
                disabled={unavailable}
                onAction={handleBulkAction}
                onClear={handleClearSelection}
              />
            </div>
          )
        : null}
      <div className="lumi-data-grid__body" data-slot="data-grid-body">
        <LumiScrollArea
          orientation="both"
          className="lumi-data-grid__scroll"
          viewportProps={viewportProps}
        >
          <LumiTableScrollOwner>
            {/* The bar above is the grid's; the table must not draw a second one. */}
            <LumiSelectionExtras extras={NO_EXTRAS}>
              <Table
                {...tableProps}
                columns={columns}
                rows={loading ? EMPTY_ROWS : tableProps.rows}
                grandSummary={unavailable ? undefined : tableProps.grandSummary}
                rowKey={tableProps.rowKey}
                loading={Boolean(loading)}
                empty=""
                selectable={loading ? false : tableProps.selectable}
                selectedKeys={loading ? EMPTY_KEYS : tableProps.selectedKeys}
                onSort={guardedOnSort}
                onRowClick={guardedOnRowClick}
                onRowAction={guardedOnRowAction}
                renderRowActions={loading ? undefined : tableProps.renderRowActions}
                renderRowLeadingActions={loading ? undefined : resolvedRowLeadingActions}
                onSelectionChange={guardedOnSelectionChange}
              />
            </LumiSelectionExtras>
          </LumiTableScrollOwner>
        </LumiScrollArea>
        {showInlineState && visibleState && (
          <div className="lumi-data-grid__state" data-slot="data-grid-state" data-kind={visibleState.kind}>
            <LumiEmptyState compact {...visibleState} />
          </div>
        )}
        {showStateOverlay && visibleState && (
          <div className="lumi-data-grid__overlay" data-slot="data-grid-overlay" data-kind={visibleState.kind}>
            <div className="lumi-data-grid__overlay-content">
              <LumiEmptyState compact {...visibleState} />
            </div>
          </div>
        )}
        {showLoadingOverlay && (
          <div className="lumi-data-grid__overlay lumi-data-grid__overlay--loading" data-slot="data-grid-loading-overlay" role="status" aria-live="polite">
            <div className="lumi-data-grid__loading-pill">
              <LumiSpinner size="sm" label={t('lumi.spinner.loading', 'Loading')} showLabel />
            </div>
          </div>
        )}
      </div>
      <div className="lumi-data-grid__pagination">
        {footerStart ? <div className="lumi-data-grid__footer-start">{footerStart}</div> : null}
        <Pagination
          page={page}
          pageSize={pageSize}
          total={total}
          disabled={unavailable}
          pageSizeOptions={resolvedPageSizes}
          ariaLabel={ariaLabel}
          showTotal
          onPageChange={unavailable ? ignorePageChange : onPageChange}
          onPageSizeChange={unavailable ? ignorePageChange : onPageSizeChange}
        />
      </div>
    </div>
  )
}
