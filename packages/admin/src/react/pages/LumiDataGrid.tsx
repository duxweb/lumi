import type { PaginationProps, SelectionExtra, TableProps, TableSelection, TableSlots } from '@duxweb/lumi-ui'
import type { ReactElement, ReactNode } from 'react'
import type { LumiRecoverablePageState } from './state.js'
import { LumiScrollArea, LumiSelectionExtras, LumiTableScrollOwner, LumiPagination as Pagination, LumiSelectionBar as SelectionBar, LumiTable as Table, useSelectionExtras, useUiText } from '@duxweb/lumi-ui'
import { LumiEmptyState } from './state.js'

const ignorePageChange: NonNullable<PaginationProps['onPageChange']> = () => {}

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
}

const NO_EXTRAS: readonly SelectionExtra[] = []

/** The selected keys with the row of each the grid has loaded, for a selection bar's added commands. */
export function gridSelection(keys: ReadonlyArray<string | number>, rows: ReadonlyArray<Record<string, unknown>>, rowKey = 'id', childrenField?: string): TableSelection {
  // A tree grid's sub-rows can be selected too, so look below the top level.
  const all: Record<string, unknown>[] = []
  const walk = (list: ReadonlyArray<Record<string, unknown>>): void => list.forEach((row) => {
    all.push(row)
    const children = childrenField ? row[childrenField] : undefined
    if (Array.isArray(children))
      walk(children as Record<string, unknown>[])
  })
  walk(rows)
  return { keys: [...keys], rows: keys.map(key => all.find(row => String(row[rowKey]) === String(key))) }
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
    ...tableProps
  } = props
  const inferredEmpty: LumiRecoverablePageState | undefined = !loading && !state && tableProps.rows.length === 0
    ? { kind: 'empty', title: t('lumi.list.noResults', 'No results'), reason: t('lumi.list.noRecords', 'No matching records'), nextStep: t('lumi.list.adjustOrCreate', 'Adjust the filters or create a record') }
    : undefined
  const visibleState = state ?? inferredEmpty
  const unavailable = Boolean(loading || disabled)
  const guard = <A extends unknown[]>(handler: ((...args: A) => void) | undefined): ((...args: A) => void) | undefined =>
    handler && ((...args: A) => {
      if (!disabled)
        handler(...args)
    })
  // The row-action column is named "Actions" unless the page names it, so the
  // header band has no hole at its end. A menu is one disclosure in a fixed
  // width; inline controls take the width they need. It stays pinned to the
  // end unless the page pins it elsewhere, so it stacks with other end-pinned
  // columns instead of covering them.
  const shaped = tableProps.columns.map(column => column.kind === 'actions'
    ? { ...column, label: column.label ?? t('lumi.table.actions', 'Actions'), width: column.width ?? '72px', align: 'right' as const, fixed: column.fixed ?? 'right' as const }
    : column)
  // Only the skeleton drops interactive chrome. A refetch behind current rows
  // keeps the same columns and checkboxes — swapping them would make the table
  // jump on every filter change — and just ignores input until it settles.
  const columns = loading
    ? shaped.map(column => ({
        ...column,
        sortable: false,
        actions: column.actions ? [] : undefined,
      }))
    : shaped
  return (
    <div className="lumi-data-grid" data-loading={loading || undefined} data-busy={(!loading && disabled) || undefined} aria-busy={unavailable || undefined}>
      {/* Above the scroller: a wide table must not carry the bar off-screen. */}
      {tableProps.selectable && (bulkActions || extras.length) && tableProps.selectedKeys?.length
        ? (
            <div className="lumi-list-page__batch">
              <SelectionBar
                count={tableProps.selectedKeys.length}
                actions={bulkActions ?? []}
                selection={gridSelection(tableProps.selectedKeys, tableProps.rows, tableProps.rowKey, tableProps.tree ? (tableProps.childrenField ?? 'children') : undefined)}
                disabled={unavailable}
                onAction={action => onBulkAction?.({ action, keys: [...tableProps.selectedKeys!] })}
                onClear={() => tableProps.onSelectionChange?.([])}
              />
            </div>
          )
        : null}
      <LumiScrollArea
        orientation="both"
        className="lumi-data-grid__scroll"
        viewportProps={{ 'tabIndex': loading ? undefined : 0, 'role': 'region', 'aria-label': t('lumi.list.scrollRegion', 'Scrollable data table'), 'aria-hidden': loading || undefined }}
      >
        <LumiTableScrollOwner>
          {/* The bar above is the grid's; the table must not draw a second one. */}
          <LumiSelectionExtras extras={NO_EXTRAS}>
            <Table
              {...tableProps}
              columns={columns}
              rows={loading ? [] : tableProps.rows}
              rowKey={tableProps.rowKey}
              loading={Boolean(loading)}
              empty=""
              selectable={loading ? false : tableProps.selectable}
              selectedKeys={loading ? [] : tableProps.selectedKeys}
              onSort={loading ? undefined : guard(tableProps.onSort)}
              onRowClick={loading ? undefined : guard(tableProps.onRowClick)}
              onRowAction={loading ? undefined : guard(tableProps.onRowAction)}
              renderRowActions={loading ? undefined : tableProps.renderRowActions}
              onSelectionChange={loading ? undefined : guard(tableProps.onSelectionChange)}
            />
          </LumiSelectionExtras>
        </LumiTableScrollOwner>
      </LumiScrollArea>
      {visibleState && <LumiEmptyState compact {...visibleState} />}
      <div className="lumi-data-grid__pagination">
        {footerStart ? <div className="lumi-data-grid__footer-start">{footerStart}</div> : null}
        <Pagination
          page={page}
          pageSize={pageSize}
          total={total}
          disabled={unavailable}
          pageSizeOptions={gridPageSizes(pageSize, pageSizeOptions, onPageSizeChange)}
          ariaLabel={ariaLabel}
          showTotal
          onPageChange={unavailable ? ignorePageChange : onPageChange}
          onPageSizeChange={unavailable ? ignorePageChange : onPageSizeChange}
        />
      </div>
    </div>
  )
}
