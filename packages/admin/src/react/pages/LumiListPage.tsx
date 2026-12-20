import type { ReactElement, ReactNode } from 'react'
import type { LumiDataGridProps } from './LumiDataGrid.js'
import type { LumiExportDialogProps } from './LumiExportDialog.js'
import type { LumiFilterBarProps } from './LumiFilterBar.js'
import type { LumiMetricCardProps } from './LumiMetricCard.js'
import type { LumiPageHeaderProps } from './LumiPage.js'
import type { LumiListStat } from './LumiStatStrip.js'
import type { LumiPageState } from './state.js'
import { LumiContextReact, useLumiSpec } from '@duxweb/lumi'
import { LumiIcon, LumiInput, LumiPagination as Pagination, LumiSelectionBar as SelectionBar, useUiText } from '@duxweb/lumi-ui'
import { useContext, useEffect, useId, useMemo, useRef, useState } from 'react'
import { LumiColumnsMenu } from './LumiColumnsMenu.js'
import { gridPageSizes, gridSelection, LumiDataGrid } from './LumiDataGrid.js'
import { LumiExportDialog } from './LumiExportDialog.js'
import { LumiFilterBar } from './LumiFilterBar.js'
import { LumiMetricCard } from './LumiMetricCard.js'
import { LumiPage, LumiPageHeader } from './LumiPage.js'
import { LumiPresetTabs } from './LumiPresetTabs.js'
import { LumiStatStrip } from './LumiStatStrip.js'

export interface LumiListPagePager {
  page: number
  pageSize: number
  total: number
  loading?: boolean
  disabled?: boolean
  pageSizeOptions?: number[]
  onPageChange: LumiDataGridProps['onPageChange']
  onPageSizeChange?: LumiDataGridProps['onPageSizeChange']
}

const JSON_POINTER_SLASH_RE = /~1/g
const JSON_POINTER_TILDE_RE = /~0/g

type ListTableOption
  = | 'striped' | 'columnDividers' | 'headerBold' | 'hoverHighlight' | 'defaultAlign'
    | 'showSummary' | 'summaryBold' | 'summaryFixed' | 'summaryLabel'
    | 'showGrandSummary' | 'grandSummaryLabel' | 'grandSummary'

export interface LumiListPageProps extends LumiPageHeaderProps, Pick<LumiDataGridProps, ListTableOption> {
  grid?: LumiDataGridProps
  /**
   * Replaces the data grid. Card and search lists share the list chrome
   * (title, filters, stats) but not the table.
   */
  results?: ReactNode
  /** Pagination for a custom `results` body. Ignored when `grid` is rendering. */
  pager?: LumiListPagePager
  filters?: LumiFilterBarProps
  /** What sits between the header and the results in place of `filters`, e.g. a FilterBar element of a JSON page. */
  toolbar?: ReactNode
  batchActions?: ReactNode
  state?: LumiPageState
  frameTitle?: string
  frameDescription?: string
  /**
   * Figures that summarise the rows below, shown as independent summary cards.
   * Use this or `kpis`, never both: they say the same thing at two scales.
   */
  stats?: readonly LumiListStat[]
  /** Standalone cards above the results, for figures the table only samples. */
  kpis?: readonly (LumiMetricCardProps & { key: string })[]
  /** Custom summary band (e.g. Query + StatStrip / KPI cards) rendered below the header and above the filters/results. */
  summary?: ReactNode
  /**
   * Offers the reader a column-visibility menu in the toolbar. Ignored when the
   * caller drives `grid.visibleColumns` itself, or when there is no grid.
   */
  columnsMenu?: boolean
  /** Rows behind the leading `All` view, shown as its count. */
  allCount?: number
  /** A side panel beside the results, e.g. a TreeFilter; it stacks above them on narrow screens. */
  aside?: ReactNode
  /**
   * Named views of the same list, as tabs leading the results, e.g. All,
   * Enabled and Disabled. The caller applies the chosen view's filters.
   */
  views?: LumiListViews
  /** A search box at the end of the views band; the caller applies the text. */
  search?: LumiListSearch
  /**
   * Filters kept with the table: a toggle in the band opens them in a panel
   * inside the results surface. Use `filters` or `toolbar` instead for a
   * filter card of its own above the results.
   */
  panel?: LumiListFilterPanel
  /**
   * Optional export modal managed alongside the list page. Triggered by the
   * caller's own button via `open`/`onOpenChange`, and automatically inherits
   * the list's filter schema and active filter values when not overridden.
   */
  exportDialog?: LumiExportDialogProps
}

export interface LumiListFilterPanel {
  /** The filter bar shown in the panel. */
  bar: LumiFilterBarProps
  /** How many filters are set, shown on the toggle while the panel is closed. */
  active: number
  /** Clears every filter; Reset beside the toggle calls it. */
  onReset: () => void
  /** `inline` puts the fields in the band, the default; `panel` puts them behind a toggle. */
  layout?: 'inline' | 'panel'
}

export interface LumiListViews {
  options: readonly { name: string, label: string, count?: number }[]
  value: string
  onChange: (name: string) => void
}

export interface LumiListSearch {
  value: string
  onChange: (value: string) => void
  placeholder?: string
}

/** Extracts a compact per-row summary (up to 6 visible data columns) for agent page-state snapshots. */
export function compactListRows(
  rows: readonly Record<string, unknown>[] | undefined,
  columns: readonly { field: string, kind?: string, label?: unknown, labelField?: string }[] | undefined,
  rowKey = 'id',
): Record<string, unknown>[] {
  if (!rows?.length)
    return []
  const fields = (columns ?? []).filter(col => col.kind !== 'actions').slice(0, 6)
  return rows.slice(0, 15).map((row) => {
    const out: Record<string, unknown> = {}
    if (row[rowKey] !== undefined)
      out[rowKey] = row[rowKey]
    for (const col of fields) {
      const value = col.labelField && row[col.labelField] !== undefined ? row[col.labelField] : row[col.field]
      if (value !== undefined && (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'))
        out[col.field] = value
    }
    return out
  })
}

/** Summary, filters and results each own a distinct surface. */
export function LumiListPage({
  grid,
  striped,
  columnDividers,
  headerBold,
  hoverHighlight,
  defaultAlign,
  showSummary,
  summaryBold,
  summaryFixed,
  summaryLabel,
  showGrandSummary,
  grandSummaryLabel,
  grandSummary,
  results,
  pager,
  filters,
  toolbar,
  batchActions,
  state,
  frameTitle,
  frameDescription,
  stats,
  kpis,
  summary,
  columnsMenu = true,
  allCount,
  aside,
  views,
  search,
  panel,
  exportDialog,
  ...header
}: LumiListPageProps): ReactElement {
  const { t } = useUiText()
  const lumi = useContext(LumiContextReact)
  const insideSpec = Boolean(useLumiSpec())
  const listPageId = useId()
  const agentListRef = useRef({ title: header.title, views, search, panel, filters, grid, pager })
  agentListRef.current = { title: header.title, views, search, panel, filters, grid, pager }
  const agentSpec = useMemo(() => {
    const filterFields = panel?.bar.schema.fields ?? filters?.schema.fields
    const viewOptions = views?.options.filter(option => option.name !== '').map(option => ({ name: option.name, label: option.label }))
    const columns = grid?.columns
      .filter(col => col.kind !== 'actions')
      .map(col => ({ field: col.field, ...(typeof col.label === 'string' ? { label: col.label } : {}) }))
    return {
      root: 'list',
      elements: {
        list: {
          type: 'ListPage',
          props: {
            ...(typeof header.title === 'string' ? { title: header.title } : {}),
            statePath: '/list',
            ...(viewOptions?.length ? { views: viewOptions } : {}),
            ...(filterFields?.length ? { filterFields } : {}),
            ...(search ? { search: true } : { search: false }),
            ...(columns?.length ? { columns } : {}),
          },
        },
      },
    }
  }, [header.title, panel?.bar.schema.fields, filters?.schema.fields, views?.options, search !== undefined, grid?.columns])

  useEffect(() => {
    const bridge = lumi?.agentBridge
    if (insideSpec || !bridge)
      return
    return bridge.registerPage({
      id: listPageId,
      ...(typeof agentListRef.current.title === 'string' ? { title: agentListRef.current.title } : {}),
      spec: agentSpec,
      getState: () => {
        const cur = agentListRef.current
        const filterValue = cur.panel?.bar.value ?? cur.filters?.value ?? {}
        const rowKey = typeof cur.grid?.rowKey === 'string' ? cur.grid.rowKey : 'id'
        return {
          list: {
            ...(cur.views ? { view: cur.views.value } : {}),
            ...(cur.search ? { keyword: cur.search.value } : {}),
            ...(cur.panel || cur.filters ? { filters: filterValue } : {}),
            ...(cur.grid || cur.pager ? { page: cur.grid?.page ?? cur.pager?.page ?? 1, pageSize: cur.grid?.pageSize ?? cur.pager?.pageSize ?? 20, total: cur.grid?.total ?? cur.pager?.total ?? 0 } : {}),
            ...(cur.grid?.selectedKeys ? { selectedKeys: cur.grid.selectedKeys } : {}),
            ...(cur.grid?.rows?.length ? { rows: compactListRows(cur.grid.rows as readonly Record<string, unknown>[], cur.grid.columns, rowKey) } : {}),
          },
        }
      },
      setState: (path, value) => {
        const cur = agentListRef.current
        if (path === '/list/view') {
          cur.views?.onChange(String(value ?? ''))
          return
        }
        if (path === '/list/keyword') {
          cur.search?.onChange(String(value ?? ''))
          return
        }
        if (path === '/list/filters') {
          const next = value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
          ;(cur.panel?.bar.onChange ?? cur.filters?.onChange)?.(next)
          return
        }
        if (path.startsWith('/list/filters/')) {
          const field = path.slice('/list/filters/'.length).replace(JSON_POINTER_SLASH_RE, '/').replace(JSON_POINTER_TILDE_RE, '~')
          const currentFilters = cur.panel?.bar.value ?? cur.filters?.value ?? {}
          ;(cur.panel?.bar.onChange ?? cur.filters?.onChange)?.({ ...currentFilters, [field]: value })
          return
        }
        if (path === '/list/selectedKeys') {
          cur.grid?.onSelectionChange?.(Array.isArray(value) ? value as Array<string | number> : [])
          return
        }
        if (path === '/list/page') {
          const nextPage = Number(value)
          if (Number.isFinite(nextPage) && nextPage >= 1)
            (cur.grid?.onPageChange ?? cur.pager?.onPageChange)?.(nextPage)
        }
      },
      trigger: async () => {},
      focused: () => {
        if (typeof document === 'undefined')
          return undefined
        const active = document.activeElement
        return (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement || active instanceof HTMLSelectElement) && active.name && !active.closest('[data-slot="prompt-input"]')
          ? active.name
          : undefined
      },
      highlight: keys => typeof window !== 'undefined' && window.dispatchEvent(new CustomEvent('lumi:highlight', { detail: { keys } })),
    })
  }, [lumi?.agentBridge, insideSpec, listPageId, agentSpec])
  const showKpis = kpis && kpis.length > 0
  const showStats = !showKpis && stats && stats.length > 0
  const conflicting = Boolean(showKpis && stats && stats.length > 0)
  useEffect(() => {
    if (conflicting)
      console.warn('[lumi-admin] LumiListPage received both `stats` and `kpis`; rendering `kpis` only.')
  }, [conflicting])
  // Row actions are chrome, so they stay out of the column menu and out of the
  // hidden set the caller never asked about.
  const hideable = grid?.columns.filter(column => column.kind !== 'actions') ?? []
  // A column marked `hidden` starts out of view and waits in the column menu.
  const shownByDefault = hideable.filter(column => !column.hidden).map(column => column.field)
  const [visible, setVisible] = useState<string[]>(shownByDefault)
  const managed = Boolean(grid) && columnsMenu && grid?.visibleColumns === undefined && hideable.length > 1
  const known = shownByDefault.join('\u0000')
  useEffect(() => {
    setVisible(known === '' ? [] : known.split('\u0000'))
  }, [known])
  const visibleColumns = managed && grid
    ? [...visible, ...grid.columns.filter(column => column.kind === 'actions').map(column => column.field)]
    : grid?.visibleColumns
  // The column menu closes the filter row on the right, an icon beside the
  // search and filters; the table's footer keeps only the count and pages.
  const menu = managed ? <LumiColumnsMenu className="lumi-list-page__columns" columns={hideable} value={visible} onChange={setVisible} iconOnly /> : undefined
  // Saved views lead the results surface. The page title remains visible above
  // the surface so changing views never changes the page's identity.
  const presets = filters?.schema.presets
  const presetTabs = presets?.length && filters
    ? <LumiPresetTabs presets={presets} value={filters.value ?? {}} allCount={allCount} onChange={next => filters.onChange?.(next)} />
    : undefined
  // Saved views lead the filter row, on the same line as search and filters.
  const filterProps = filters
    ? {
        ...filters,
        ...(presets?.length ? { schema: { ...filters.schema, presets: undefined }, toolbarStart: presetTabs } : {}),
      }
    : undefined
  // The footer carries the count, so a row above the table appears only for
  // views, search or filters, or while rows are selected.
  const viewsStart = filterProps ? undefined : presetTabs
  const viewTabs = views && views.options.length > 1
    ? (
        <div className="lumi-preset-tabs" role="tablist" aria-label={t('lumi.list.savedViews', 'Saved views')}>
          {views.options.map(option => (
            <button key={option.name} type="button" role="tab" aria-selected={option.name === views.value} data-active={option.name === views.value || undefined} onClick={() => views.onChange(option.name)}>
              {option.label}
              {option.count !== undefined && <span className="lumi-preset-tabs__count">{option.count.toLocaleString()}</span>}
            </button>
          ))}
        </div>
      )
    : undefined
  const searchBox = search
    ? (
        // Without a page's own wording the box reads "Search"; the icon backs it up.
        <div className="lumi-list-page__search">
          <LumiIcon name="search" aria-hidden />
          <LumiInput
            type="search"
            clearable
            value={search.value}
            placeholder={search.placeholder ?? t('lumi.list.search', 'Search')}
            ariaLabel={search.placeholder ?? t('lumi.list.search', 'Search')}
            onChange={next => search.onChange(typeof next === 'string' ? next : String(next ?? ''))}
          />
        </div>
      )
    : undefined
  // Filters live in the results surface. A few sit in the band beside the
  // search box; a large set waits behind a toggle that opens a panel under the
  // band. Reset follows the toggle, so it stays in reach with the panel shut.
  const [filtersOpen, setFiltersOpen] = useState(false)
  const filtersInline = Boolean(panel) && panel?.layout !== 'panel'
  const filterReset = panel && !filtersInline && panel.active > 0
    ? <button type="button" className="lumi-list-page__filter-reset" onClick={panel.onReset}>{t('lumi.filter.reset', 'Reset')}</button>
    : undefined
  const filterToggle = panel && filtersInline
    ? <LumiFilterBar {...panel.bar} inline className="lumi-list-page__inline-filters" />
    : panel
      ? (
          <button
            type="button"
            className="lumi-list-page__filter-toggle"
            data-state={filtersOpen ? 'open' : 'closed'}
            data-active={panel.active > 0 || undefined}
            aria-expanded={filtersOpen}
            onClick={() => setFiltersOpen(open => !open)}
          >
            <LumiIcon name="filter" aria-hidden />
            {t('lumi.list.filters', 'Filters')}
            {panel.active > 0 && <span className="lumi-list-page__filter-count">{panel.active}</span>}
          </button>
        )
      : undefined
  const bandEnd = searchBox || filterToggle
    ? (
        <>
          {searchBox}
          {filterToggle}
          {filterReset}
        </>
      )
    : undefined
  const bandStart = viewTabs ?? viewsStart
  const tools = filterProps
    ? <LumiFilterBar {...filterProps} />
    : toolbar
  // A list with nothing but a search box would leave a near-empty row above
  // the table, so the search and column menu join the header's actions.
  const inHeader = !bandStart && !tools && !filterToggle && Boolean(searchBox || menu)
  // Without a filter bar the column menu ends the views row instead.
  const bandMenu = filterProps || inHeader ? undefined : menu
  const bandEndShown = inHeader ? undefined : bandEnd
  const showViews = Boolean(bandStart || bandEndShown || bandMenu)
  const headerActions = inHeader
    ? (
        <>
          {searchBox}
          {menu}
          {header.actions}
        </>
      )
    : header.actions
  // Selected rows take over the views row, so the bar lives here rather than in
  // the grid and the table below it never shifts.
  const selected = grid?.selectable ? grid.selectedKeys ?? [] : []
  const selectionBar = grid && selected.length > 0
    ? (
        <SelectionBar
          count={selected.length}
          actions={grid.bulkActions ?? []}
          selection={gridSelection(selected, grid.rows, grid.rowKey, grid.tree ? (grid.childrenField ?? 'children') : undefined)}
          disabled={grid.loading || grid.disabled}
          onAction={action => grid.onBulkAction?.({ action, keys: [...selected] })}
          onClear={() => grid.onSelectionChange?.([])}
        />
      )
    : undefined
  const batch = batchActions ?? selectionBar
  const title = frameTitle ?? header.title
  const description = frameDescription ?? header.description
  // Page-level choices override the grid independently, including an explicit false.
  const surfaceGrid = grid && {
    ...grid,
    striped: striped ?? grid.striped,
    columnDividers: columnDividers ?? grid.columnDividers,
    headerBold: headerBold ?? grid.headerBold,
    hoverHighlight: hoverHighlight ?? grid.hoverHighlight,
    defaultAlign: defaultAlign ?? grid.defaultAlign,
    showSummary: showSummary ?? grid.showSummary,
    summaryBold: summaryBold ?? grid.summaryBold,
    summaryFixed: summaryFixed ?? grid.summaryFixed,
    summaryLabel: summaryLabel ?? grid.summaryLabel,
    showGrandSummary: showGrandSummary ?? grid.showGrandSummary,
    grandSummaryLabel: grandSummaryLabel ?? grid.grandSummaryLabel,
    grandSummary: grandSummary ?? grid.grandSummary,
  }
  const surface = <ListSurface grid={surfaceGrid} results={results} pager={pager} batch={batch} showViews={showViews} viewsStart={bandStart} viewsEnd={bandEndShown}filterPanel={panel && !filtersInline && filtersOpen ? <LumiFilterBar {...panel.bar} stacked /> : undefined} menu={bandMenu} visibleColumns={visibleColumns} title={title} />
  return (
    <LumiPage className="lumi-list-page" state={state} ariaLabel={header.title}>
      <LumiPageHeader
        title={title}
        description={description}
        actions={headerActions}
        meta={header.meta}
      />
      {showKpis && (
        <div className="lumi-metric-cards" data-scale="sm">
          {kpis.map(({ key, ...card }) => <LumiMetricCard key={key} {...card} scale="sm" />)}
        </div>
      )}
      {showStats && <LumiStatStrip items={stats} />}
      {summary != null && summary !== false && <div className="lumi-list-page__summary">{summary}</div>}
      {/* Selected rows take the filter row's place, so the table never shifts. */}
      {/* The column menu is pinned to the row's top right corner, so however the
          filters wrap it stays on the first line instead of falling to its own. */}
      {tools && !batch && (
        <div className="lumi-list-page__toolbar" data-columns={filterProps && menu ? '' : undefined}>
          {tools}
          {filterProps && menu}
        </div>
      )}
      {aside
        ? (
            <div className="lumi-list-page__layout">
              <aside className="lumi-list-page__aside">{aside}</aside>
              <div className="lumi-list-page__main">{surface}</div>
            </div>
          )
        : surface}
      {exportDialog && (
        <LumiExportDialog
          {...exportDialog}
          filters={exportDialog.filters ?? panel?.bar.schema ?? filters?.schema}
          initialFilters={exportDialog.initialFilters ?? panel?.bar.value ?? filters?.value}
        />
      )}
    </LumiPage>
  )
}

function ListSurface({ grid, results, pager, batch, showViews, viewsStart, viewsEnd, filterPanel, menu, visibleColumns, title }: {
  grid?: LumiDataGridProps
  results?: ReactNode
  pager?: LumiListPagePager
  batch?: ReactNode
  showViews: boolean
  viewsStart?: ReactNode
  viewsEnd?: ReactNode
  filterPanel?: ReactNode
  menu?: ReactNode
  visibleColumns?: LumiDataGridProps['visibleColumns']
  title?: string
}): ReactElement {
  const { t } = useUiText()
  // Views, search and filters are a card of their own above the results card.
  // A selection takes over that card's row, so the table never shifts.
  const band = batch
    ? <div className="lumi-list-page__batch">{batch}</div>
    : showViews && (
      <div className="lumi-list-page__views" data-columns={menu ? '' : undefined}>
        {viewsStart}
        {viewsEnd && <div className="lumi-list-page__views-end">{viewsEnd}</div>}
        {menu}
      </div>
    )
  return (
    <>
      {(band || filterPanel) && (
        <div className="lumi-list-page__bar">
          {band}
          {filterPanel && <div className="lumi-list-page__filters">{filterPanel}</div>}
        </div>
      )}
      <section className="lumi-list-page__surface" data-layout={grid ? 'table' : 'custom'} aria-label={t('lumi.list.resultsOf', '{title} results', { title })}>
        {results
          ? <div className="lumi-list-page__results">{results}</div>
          : grid && (
          // The list draws the selection bar in its views row; the grid suppresses its own while keeping selection extras for row-level AI references.
            <LumiDataGrid {...grid} bulkActions={undefined} hideSelectionBar visibleColumns={visibleColumns} />
          )}
        {results && pager && (
          <div className="lumi-data-grid__pagination">
            <Pagination
              page={pager.page}
              pageSize={pager.pageSize}
              total={pager.total}
              disabled={pager.loading || pager.disabled}
              pageSizeOptions={gridPageSizes(pager.pageSize, pager.pageSizeOptions, pager.onPageSizeChange)}
              ariaLabel={t('lumi.list.pagination', 'Results pagination')}
              showTotal
              onPageChange={pager.onPageChange}
              onPageSizeChange={pager.onPageSizeChange}
            />
          </div>
        )}
      </section>
    </>
  )
}
