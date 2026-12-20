import type { RichTextAiConfig, RichTextAiFetcher } from '@duxweb/lumi-ui'
import type { FilterModel } from '@duxweb/lumi-ui/catalog'
import type { BaseComponentProps } from '@json-render/react'
import type { ComponentType, ReactElement } from 'react'
import type { z } from 'zod'
import { composeDefinitions, connectOptions, connectTree, connectUpload, dataProviderHttp, dataProviderPath, lumiRegistry, useForm, useFormatDate, useLumi, useLumiSpec, useOne, useTable, useUpload, withDictionaryOptions } from '@duxweb/lumi'
import { LumiAutoComplete, LumiCascader, LumiCascaderPanel, LumiImageGrid, LumiMention, LumiMultiSelect, LumiRichText, LumiSelect, LumiTransfer, LumiTree, LumiTreeSelect, LumiUpload, rowActionsRenderer, uiRegistry, useUiText } from '@duxweb/lumi-ui'
import { filterConditionsToQueryFilters, filterModelToConditions } from '@duxweb/lumi-ui/catalog'
import { chartRegistry } from '@duxweb/lumi-ui/charts'
import { uploadRequestSchema } from '@duxweb/lumi/catalog'
import { defineCatalog } from '@json-render/core'
import {
  defineRegistry,
  useBoundProp,
  useStateStore,
  useValidation,
  ValidationProvider,
} from '@json-render/react'
import { schema } from '@json-render/react/schema'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  adminCatalogDefinitions,
  adminComponentDefinitions,
} from '../catalog/index.js'
import { AssistantContextElement } from './assistant-context.js'
import { ChoiceMatrixBody } from './choice-matrix.js'
import { LumiAuthForm } from './components/LumiAuthLayout.js'
import { useDictionaryColumns, withDictionaryColumns } from './dictionary-columns.js'
import { AdminFormField, FormFieldErrors } from './form-fields.js'
import { AdminInclude } from './include.js'
import { lazyPanel, loadAgentBundle } from './lazy-panel.js'
import { LumiAuditLog } from './pages/LumiAuditLog.js'
import { LumiBarChart } from './pages/LumiBarChart.js'
import { LumiDashboardCard } from './pages/LumiDashboardCard.js'
import { LumiDashboardPage } from './pages/LumiDashboardPage.js'
import { LumiDataGrid } from './pages/LumiDataGrid.js'
import { LumiDetailPage } from './pages/LumiDetailPage.js'
import { exampleSpec, LumiExample } from './pages/LumiExample.js'
import { LumiFilterBar } from './pages/LumiFilterBar.js'
import { LumiFormPage } from './pages/LumiFormPage.js'
import { LumiFunnelChart } from './pages/LumiFunnelChart.js'
import { LumiHeatmap } from './pages/LumiHeatmap.js'
import { compactListRows, LumiListPage } from './pages/LumiListPage.js'
import { LumiMatrixChart } from './pages/LumiMatrixChart.js'
import { LumiMetricCard } from './pages/LumiMetricCard.js'
import { LumiPage, LumiPageHeader } from './pages/LumiPage.js'
import { LumiPageFrame } from './pages/LumiPageFrame.js'
import { LumiPipeline } from './pages/LumiPipeline.js'
import { LumiProportionList } from './pages/LumiProportionList.js'
import { LumiRecordList } from './pages/LumiRecordList.js'
import { LumiSegmented } from './pages/LumiSegmented.js'
import { LumiSettingsForm } from './pages/LumiSettingsForm.js'
import { LumiSettingsPage } from './pages/LumiSettingsPage.js'
import { LumiStatStrip } from './pages/LumiStatStrip.js'
import { LumiEmptyState } from './pages/state.js'
import { SchemaFieldsBody } from './schema-fields.js'
import { RecordPickerBody, TreeFilterBody } from './tree-fields.js'

// The same aggregate may also contain chart series or other non-cell data.
function summaryValues(aggregate: Record<string, unknown>): Record<string, number | string | null> {
  return Object.fromEntries(Object.entries(aggregate).filter((entry): entry is [string, string | number | null] => {
    const value = entry[1]
    return value === null || typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value))
  }))
}

const LazyPromptInput = lazyPanel(loadAgentBundle, 'AdminPromptInput')
const LazyAgentMentionPicker = lazyPanel(loadAgentBundle, 'AgentMentionPickerBody')
const LazyAgentWorkspace = lazyPanel(loadAgentBundle, 'LumiAgentWorkspaceInner')
const LazyArticle = lazyPanel(() => import('./pages/LumiArticle.js'), 'LumiArticle')
const LazySkuEditor = lazyPanel(() => import('./pages/LumiSkuEditor.js'), 'LumiSkuEditor')
const LazyKanban = lazyPanel(() => import('./pages/LumiKanban.js'), 'LumiKanban')
const LazyScheduleCalendar = lazyPanel(() => import('./pages/LumiScheduleCalendar.js'), 'LumiScheduleCalendar')

/** The page sizes a ListPage offers unless its `pageSizeOptions` names others or `false`. */
const LIST_PAGE_SIZES = [10, 20, 30, 50, 100]

/**
 * Resolves unified AI props (`ai` + signed `aiFetcher`) for `LumiRichText` from
 * `lumi.config.ai` merged with an optional per-editor override.
 * Pass `false` to explicitly disable AI on a specific editor even when global
 * `lumi.config.ai` is configured.
 */
export function useRichTextAi(override?: RichTextAiConfig | false): {
  ai?: RichTextAiConfig | false
  aiFetcher?: RichTextAiFetcher
} {
  const lumi = useLumi()
  const globalAi = lumi.config.ai

  return useMemo(() => {
    if (override === false)
      return { ai: false }
    if (!globalAi && !override)
      return {}

    const merged: RichTextAiConfig = {
      ...globalAi,
      ...override,
      ...(globalAi?.headers || override?.headers
        ? { headers: { ...globalAi?.headers, ...override?.headers } }
        : {}),
    }
    const providerName = merged.dataProviderName
    const client = dataProviderHttp(lumi, providerName)
    const aiFetcher: RichTextAiFetcher = (url, init) =>
      client.fetch(dataProviderPath(lumi, providerName, url), init)

    return { ai: merged, aiFetcher }
  }, [lumi, globalAi, override])
}

export const adminCatalog = defineCatalog(schema, adminCatalogDefinitions)
const pageCatalog = defineCatalog(schema, {
  components: {
    ...adminComponentDefinitions,
    FormField: adminCatalogDefinitions.components.FormField,
    Upload: adminCatalogDefinitions.components.Upload,
    ImageGrid: adminCatalogDefinitions.components.ImageGrid,
    RichText: adminCatalogDefinitions.components.RichText,
    Tree: adminCatalogDefinitions.components.Tree,
    TreeSelect: adminCatalogDefinitions.components.TreeSelect,
    Cascader: adminCatalogDefinitions.components.Cascader,
    CascaderPanel: adminCatalogDefinitions.components.CascaderPanel,
    Select: adminCatalogDefinitions.components.Select,
    MultiSelect: adminCatalogDefinitions.components.MultiSelect,
    AutoComplete: adminCatalogDefinitions.components.AutoComplete,
    Mention: adminCatalogDefinitions.components.Mention,
    Transfer: adminCatalogDefinitions.components.Transfer,
    PromptInput: adminCatalogDefinitions.components.PromptInput,
    AgentMentionPicker: adminCatalogDefinitions.components.AgentMentionPicker,
  },
  actions: {},
})
const { registry: pages } = defineRegistry(pageCatalog, {
  components: {
    FormField: AdminFormField,
    DashboardPage: ({ props, children, slots }) => (
      <LumiDashboardPage {...props} {...slots}>
        {children}
      </LumiDashboardPage>
    ),
    DetailPage: ({ props, children, slots }) => (
      <LumiDetailPage {...props} {...slots}>
        {children}
      </LumiDetailPage>
    ),
    EmptyState: ({ props, slots }) => <LumiEmptyState {...props} {...slots} />,
    SettingsPage: ({ props, children, slots, bindings, emit }) => {
      const [value, setValue] = useBoundProp(props.value, bindings?.value)
      return (
        <LumiSettingsPage
          {...props}
          {...slots}
          sections={props.sections.map(section => ({
            ...section,
            content: section.content ?? children,
          }))}
          value={value}
          onChange={(next) => {
            setValue(next)
            emit('change')
          }}
        />
      )
    },
    FilterBar: ({ props, slots, bindings, emit }) => {
      const [value, setValue] = useBoundProp(props.value, bindings?.value)
      return (
        <LumiFilterBar
          {...props}
          {...slots}
          value={value}
          onChange={(next) => {
            setValue(next)
            emit('change')
          }}
        />
      )
    },
    DataGrid: ({ props, bindings, emit, slots }) => {
      const [page, setPage] = useBoundProp(props.page, bindings?.page)
      const [pageSize, setPageSize] = useBoundProp(
        props.pageSize,
        bindings?.pageSize,
      )
      const [sorters, setSorters] = useBoundProp(
        props.sorters,
        bindings?.sorters,
      )
      const [selectedKeys, select] = useBoundProp(
        props.selectedKeys,
        bindings?.selectedKeys,
      )
      const [, row] = useBoundProp(props.activeRow, bindings?.activeRow)
      const [, action] = useBoundProp(
        props.activeAction,
        bindings?.activeAction,
      )
      const gridCallbacksRef = useRef({ row, action, emit, rowActions: slots?.rowActions, rowsPath: bindings?.rows })
      gridCallbacksRef.current = { row, action, emit, rowActions: slots?.rowActions, rowsPath: bindings?.rows }
      const handleRowClick = useCallback((next: Record<string, unknown>) => {
        gridCallbacksRef.current.row(next)
        gridCallbacksRef.current.emit('rowClick')
      }, [])
      const handleRowAction = useCallback((next: { action: string, row: Record<string, unknown> }) => {
        gridCallbacksRef.current.row(next.row)
        gridCallbacksRef.current.action(next.action)
        gridCallbacksRef.current.emit('rowAction')
      }, [])
      const hasRowActions = Boolean(slots?.rowActions)
      const renderRowActions = useMemo(() => {
        if (!hasRowActions)
          return undefined
        return (item: Record<string, unknown>, index: number) =>
          rowActionsRenderer(gridCallbacksRef.current.rowActions, gridCallbacksRef.current.row, gridCallbacksRef.current.rowsPath)?.(item, index)
      }, [hasRowActions])
      return (
        <LumiDataGrid
          {...props}
          page={page ?? props.page}
          pageSize={pageSize ?? props.pageSize}
          sorters={sorters}
          selectedKeys={selectedKeys}
          onPageChange={(next) => {
            setPage(next)
            emit('pageChange')
          }}
          onPageSizeChange={(next) => {
            // A new size starts on the first page, in the same update.
            if ((page ?? props.page) !== 1)
              setPage(1)
            setPageSize(next)
            emit('pageSizeChange')
          }}
          onSort={(next) => {
            setSorters(next)
            emit('sort')
          }}
          onSelectionChange={(next) => {
            select(next)
            emit('selectionChange')
          }}
          onRowClick={handleRowClick}
          onRowAction={handleRowAction}
          onBulkAction={(next) => {
            action(next.action)
            emit('bulkAction')
          }}
          renderRowActions={renderRowActions}
        />
      )
    },
    Page: ({ props, children }) => <LumiPage {...props}>{children}</LumiPage>,
    PageHeader: ({ props, slots }) => <LumiPageHeader {...props} {...slots} />,
    PageFrame: ({ props, children, slots }) => (
      <LumiPageFrame {...props} {...slots}>
        {children}
      </LumiPageFrame>
    ),
    Example: ExampleBody,
    Upload: connectUpload(LumiUpload),
    ImageGrid: connectUpload(LumiImageGrid),
    RichText: ({ props, bindings, emit }) => {
      const { upload: request, ai: aiOverride, ...ui } = props
      const [value, setValue] = useBoundProp(ui.value, bindings?.value)
      const lumi = useLumi()
      const { uploadFile } = useUpload(uploadRequestSchema.parse(request ?? {}))
      const aiProps = useRichTextAi(aiOverride)
      const handleUpload = useCallback(async (file: File) => {
        try {
          const res = await uploadFile(file)
          return { url: res.url, name: res.name ?? file.name, size: res.size ?? file.size }
        }
        catch (error) {
          if (!(error instanceof Error && error.name === 'AbortError')) {
            const message = error instanceof Error ? error.message : String(error)
            lumi.toastProvider?.open({ tone: 'danger', message: message.trim() || 'Upload failed' })
          }
          throw error
        }
      }, [lumi, uploadFile])
      return (
        <LumiRichText
          {...ui}
          {...aiProps}
          value={value}
          onUpload={handleUpload}
          onChange={(next) => {
            setValue(next)
            emit('change')
          }}
        />
      )
    },
    Tree: connectTree(LumiTree, { expanded: true, move: true }),
    TreeSelect: connectTree(LumiTreeSelect),
    Cascader: connectTree(LumiCascader, { itemsProp: 'options' }),
    CascaderPanel: connectTree(LumiCascaderPanel, { itemsProp: 'options' }),
    Select: connectOptions(LumiSelect),
    MultiSelect: connectOptions(LumiMultiSelect, { mode: 'multiple' }),
    AutoComplete: connectOptions(LumiAutoComplete, { mode: 'text', events: { onSelect: 'select' } }),
    Mention: connectOptions(LumiMention, { mode: 'text', events: { onSelect: 'select' } }),
    Transfer: connectOptions(LumiTransfer, { mode: 'multiple' }),
    PromptInput: context => <LazyPromptInput {...context} />,
    AgentMentionPicker: context => <LazyAgentMentionPicker {...context} />,
    AgentWorkspace: ({ props }) => <LazyAgentWorkspace {...props} />,
    TreeFilter: TreeFilterBody,
    RecordPicker: RecordPickerBody,
    SchemaFields: SchemaFieldsBody,
    ChoiceMatrix: ChoiceMatrixBody,
    AssistantContext: AssistantContextElement,
    AuditLog: ({ props }) => <LumiAuditLog {...props} />,
    Include: ({ props }) => <AdminInclude src={props.src} params={props.params} />,
    ListPage: ({ props, bindings, emit, slots }) => {
      // The element's flat `pageSize` is the hook's first page size.
      const { pageSize, pageSizeOptions = LIST_PAGE_SIZES, views, search, filterFields, filterLayout } = props
      const store = useStateStore()
      const basePath = typeof props.statePath === 'string' && props.statePath.startsWith('/') ? props.statePath : undefined
      const [localModel, setLocalModel] = useState<FilterModel>({})
      const rawStoreModel = basePath ? store.get(`${basePath}/filters`) : undefined
      const model: FilterModel = basePath
        ? (rawStoreModel && typeof rawStoreModel === 'object' && !Array.isArray(rawStoreModel) ? rawStoreModel as FilterModel : {})
        : localModel
      const setModel = useCallback((next: FilterModel) => {
        if (basePath)
          store.set(`${basePath}/filters`, next)
        else
          setLocalModel(next)
      }, [basePath, store])
      const conditions = useMemo(() => filterFields?.length ? filterModelToConditions(filterFields, model) : [], [filterFields, model])
      const columns = useDictionaryColumns(props.columns)
      const lumi = useLumi()
      // The chosen view and the search text narrow the list beside its own filters.
      // Store them under `${statePath}` when set so the agent bridge can read and update them.
      const [localView, setLocalView] = useState('')
      const rawStoreView = basePath ? store.get(`${basePath}/view`) : undefined
      const view = basePath ? (typeof rawStoreView === 'string' ? rawStoreView : '') : localView
      const setView = useCallback((next: string) => {
        if (basePath)
          store.set(`${basePath}/view`, next)
        else
          setLocalView(next)
      }, [basePath, store])
      const [localKeyword, setLocalKeyword] = useState('')
      const rawStoreKeyword = basePath ? store.get(`${basePath}/keyword`) : undefined
      const storeKeyword = basePath ? (typeof rawStoreKeyword === 'string' ? rawStoreKeyword : '') : localKeyword
      const [text, setText] = useState(storeKeyword)
      useEffect(() => {
        setText(storeKeyword)
      }, [storeKeyword])
      useEffect(() => {
        const trimmed = text.trim()
        if (trimmed === storeKeyword)
          return
        const timer = setTimeout(() => {
          if (basePath)
            store.set(`${basePath}/keyword`, trimmed)
          else
            setLocalKeyword(trimmed)
        }, 300)
        return () => clearTimeout(timer)
      }, [text, storeKeyword, basePath, store])
      const keyword = storeKeyword
      const searchField = typeof search === 'object' ? search.field ?? 'keyword' : 'keyword'
      const filters = useMemo(() => [
        ...(props.filters ?? []),
        ...(views?.find(item => item.name === view)?.filters ?? []),
        ...(search !== false && keyword ? [{ field: searchField, operator: 'eq' as const, value: keyword }] : []),
        ...filterConditionsToQueryFilters(conditions),
      ], [props.filters, views, view, search, keyword, searchField, conditions])
      const table = useTable({
        resource: props.resource,
        dataProviderName: props.dataProviderName,
        meta: props.meta,
        statePath: props.statePath,
        syncWithLocation: props.syncWithLocation,
        aggregate: props.aggregate,
        filters,
        ...(pageSize ? { pagination: { pageSize } } : {}),
      })
      // useTable keeps the previous snapshot during a refresh. Keep its rows, but
      // never present its grand totals as the answer to a new filter or edit.
      const refreshing = table.query.fetchStatus !== 'idle' || table.query.isPlaceholderData
        || Boolean(table.aggregateQuery && (table.aggregateQuery.fetchStatus !== 'idle' || table.aggregateQuery.isPlaceholderData))
      const grandSummary = !table.query.isSuccess || refreshing
        ? undefined
        : props.grandSummary ?? (table.aggregate && summaryValues(table.aggregate))
      const summaryRef = useRef({ rows: table.rows, total: table.total, page: table.page, pageSize: table.pageSize, rowKey: props.rowKey ?? 'id', columns })
      summaryRef.current = { rows: table.rows, total: table.total, page: table.page, pageSize: table.pageSize, rowKey: props.rowKey ?? 'id', columns }
      useEffect(() => lumi.agentBridge?.registerState('listSummary', () => {
        const cur = summaryRef.current
        return {
          total: cur.total,
          page: cur.page,
          pageSize: cur.pageSize,
          rowKey: cur.rowKey,
          rows: compactListRows(cur.rows as readonly Record<string, unknown>[], cur.columns, cur.rowKey),
        }
      }), [lumi.agentBridge])
      const [boundSelectedKeys, boundSelect] = useBoundProp(
        props.selectedKeys,
        bindings?.selectedKeys,
      )
      const rawStoreSelected = basePath && !bindings?.selectedKeys ? store.get(`${basePath}/selectedKeys`) : undefined
      const selectedKeys = bindings?.selectedKeys
        ? boundSelectedKeys
        : (Array.isArray(rawStoreSelected) ? rawStoreSelected as Array<string | number> : boundSelectedKeys)
      const select = useCallback((values: Array<string | number>) => {
        if (bindings?.selectedKeys)
          boundSelect(values)
        else if (basePath)
          store.set(`${basePath}/selectedKeys`, values)
        else
          boundSelect(values)
      }, [bindings?.selectedKeys, boundSelect, basePath, store])
      const { t } = useUiText()
      const [, boundRow] = useBoundProp(props.activeRow, bindings?.activeRow)
      const row = useCallback((value: Record<string, unknown>) => {
        if (bindings?.activeRow)
          boundRow(value)
        else if (basePath)
          store.set(`${basePath}/row`, value)
        else
          boundRow(value)
      }, [bindings?.activeRow, boundRow, basePath, store])
      const [, action] = useBoundProp(
        props.activeAction,
        bindings?.activeAction,
      )
      const listCallbacksRef = useRef({
        row,
        action,
        emit,
        lumi,
        t,
        table,
        dataProviderName: props.dataProviderName,
        resource: props.resource,
        rowKey: props.rowKey,
        meta: props.meta,
        rowActions: slots?.rowActions,
      })
      listCallbacksRef.current = {
        row,
        action,
        emit,
        lumi,
        t,
        table,
        dataProviderName: props.dataProviderName,
        resource: props.resource,
        rowKey: props.rowKey,
        meta: props.meta,
        rowActions: slots?.rowActions,
      }
      const handleCellEdit = useCallback(async ({ row: edited, field, value }: { row: Record<string, unknown>, field: string, value: unknown }) => {
        const cur = listCallbacksRef.current
        try {
          await cur.lumi.getDataProvider(cur.dataProviderName).update({
            resource: cur.resource,
            id: edited[cur.rowKey ?? 'id'] as string | number,
            variables: { [field]: value },
            meta: cur.meta,
          })
        }
        catch (error) {
          cur.lumi.notificationProvider?.open({
            tone: 'danger',
            title: cur.t('lumi.table.saveFailed', 'The change could not be saved'),
            description: error instanceof Error ? error.message : undefined,
          })
          throw error
        }
        finally {
          await Promise.all([cur.table.query.refetch(), cur.table.aggregateQuery?.refetch()])
        }
      }, [])
      const handleRowClick = useCallback((value: Record<string, unknown>) => {
        listCallbacksRef.current.row(value)
        listCallbacksRef.current.emit('rowClick')
      }, [])
      const handleRowAction = useCallback((value: { action: string, row: Record<string, unknown> }) => {
        listCallbacksRef.current.row(value.row)
        listCallbacksRef.current.action(value.action)
        listCallbacksRef.current.emit('rowAction')
      }, [])
      const hasRowActions = Boolean(slots?.rowActions)
      const renderRowActions = useMemo(() => {
        if (!hasRowActions)
          return undefined
        return (item: Record<string, unknown>, index: number) =>
          rowActionsRenderer(listCallbacksRef.current.rowActions, listCallbacksRef.current.row)?.(item, index)
      }, [hasRowActions])
      return (
        <LumiListPage
          striped={props.striped}
          columnDividers={props.columnDividers}
          headerBold={props.headerBold}
          hoverHighlight={props.hoverHighlight}
          defaultAlign={props.defaultAlign}
          showSummary={props.showSummary}
          summaryBold={props.summaryBold}
          summaryFixed={props.summaryFixed}
          summaryLabel={props.summaryLabel}
          showGrandSummary={props.showGrandSummary}
          grandSummaryLabel={props.grandSummaryLabel}
          grandSummary={grandSummary}
          title={props.title ?? t('lumi.list.results', 'Results')}
          description={props.description}
          state={props.state}
          actions={slots?.actions}
          summary={slots?.summary}
          aside={slots?.aside}
          toolbar={slots?.toolbar}
          views={views?.length
            ? { options: [{ name: '', label: t('lumi.common.all', 'All') }, ...views.map(item => ({ name: item.name, label: item.label }))], value: view, onChange: setView }
            : undefined}
          panel={filterFields?.length
            ? {
                bar: { schema: { fields: filterFields }, applyMode: 'immediate', value: model, onChange: setModel },
                active: conditions.length,
                onReset: () => setModel({}),
                layout: filterLayout ?? (filterFields.length > 4 ? 'panel' : 'inline'),
              }
            : undefined}
          search={search === false
            ? undefined
            : { value: text, onChange: setText, placeholder: typeof search === 'object' ? search.placeholder : undefined }}
          grid={{
            rows: table.rows,
            columns,
            rowKey: props.rowKey,
            tree: props.tree,
            childrenField: props.childrenField,
            defaultExpandDepth: props.defaultExpandDepth,
            // A value changed in its cell is saved as an update of that one field.
            onCellEdit: handleCellEdit,
            page: table.page,
            pageSize: table.pageSize,
            total: table.total,
            loading: table.query.isPending,
            disabled: refreshing && !table.query.isPending,
            sorters: table.sorters,
            selectedKeys,
            selectable: props.selectable,
            bulkActions: props.bulkActions,
            onPageChange: table.setPage,
            pageSizeOptions: pageSizeOptions || undefined,
            onPageSizeChange: table.setPageSize,
            onSort: table.setSorters,
            onSelectionChange: (values) => {
              select(values)
              emit('selectionChange')
            },
            onRowClick: handleRowClick,
            onRowAction: handleRowAction,
            onBulkAction: (value) => {
              action(value.action)
              emit('bulkAction')
            },
            renderRowActions,
            aiReference: props.aiReference,
            state: table.query.error
              ? {
                  kind: 'error',
                  title: t('lumi.list.loadFailed', 'Could not load records'),
                  reason: table.query.error.message,
                  nextStep: t('lumi.page.tryRefresh', 'Try refreshing the page'),
                  actionLabel: t('lumi.common.retry', 'Retry'),
                  onAction: () => {
                    void table.query.refetch()
                  },
                }
              : undefined,
          }}
        />
      )
    },
    FormPage: context => (
      <ValidationProvider>
        <NativeFormPage {...context} />
      </ValidationProvider>
    ),
    AuthForm: () => <LumiAuthForm />,
    SettingsForm: context => (
      <ValidationProvider>
        <NativeSettingsForm {...context} />
      </ValidationProvider>
    ),
    DashboardCard: ({ props, children, slots }) => (
      <LumiDashboardCard {...props} action={slots?.action} footer={slots?.footer}>
        {children}
      </LumiDashboardCard>
    ),
    MetricCard: ({ props }) => <LumiMetricCard {...props} />,
    StatStrip: ({ props }) => <LumiStatStrip {...props} />,
    MatrixChart: ({ props }) => <LumiMatrixChart {...props} />,
    Heatmap: ({ props }) => <LumiHeatmap {...props} />,
    BarChart: ({ props }) => <LumiBarChart {...props} points={props.points ?? []} />,
    ProportionList: ({ props }) => <LumiProportionList {...props} />,
    RecordList: NativeRecordList,
    Article: ({ props, children, slots }) => <LazyArticle {...props} {...slots}>{children}</LazyArticle>,
    Pipeline: ({ props }) => <LumiPipeline {...props} />,
    FunnelChart: ({ props }) => <LumiFunnelChart {...props} />,
    Segmented: ({ props, bindings, emit }) => {
      const [value, setValue] = useBoundProp(props.value, bindings?.value)
      return (
        <LumiSegmented
          {...props}
          value={value ?? props.value}
          onChange={(next) => {
            setValue(next)
            emit('change')
          }}
        />
      )
    },
    SkuEditor: ({ props, bindings, emit }) => {
      const [value, setValue] = useBoundProp(props.value, bindings?.value)
      const [errors, setErrors] = useBoundProp(props.errors, bindings?.errors)
      return (
        <LazySkuEditor
          {...props}
          value={value}
          errors={errors}
          onErrorsChange={bindings?.errors ? setErrors : undefined}
          onChange={(next) => {
            setValue(next)
            emit('change')
          }}
        />
      )
    },
    Kanban: ({ props, bindings, emit }) => {
      const { value: _value, move: _move, activeColumn: _column, activeCard: _card, ...rest } = props
      const [value, setValue] = useBoundProp(props.value, bindings?.value)
      const [, setMove] = useBoundProp(props.move, bindings?.move)
      const [, setColumn] = useBoundProp(props.activeColumn, bindings?.activeColumn)
      const [, setCard] = useBoundProp(props.activeCard, bindings?.activeCard)
      return (
        <LazyKanban
          {...rest}
          value={value ?? props.value}
          onValueChange={next => setValue(next as typeof props.value)}
          onMove={(next) => {
            setMove(next)
            emit('move')
          }}
          onAdd={(next) => {
            setColumn(next)
            emit('add')
          }}
          onCardClick={(next) => {
            setCard(next.id)
            emit('cardClick')
          }}
        />
      )
    },
    ScheduleCalendar: ({ props, bindings, emit }) => {
      const { view: _view, date: _date, activeDate: _day, activeEvent: _event, ...rest } = props
      const [view, setView] = useBoundProp(props.view, bindings?.view)
      const [date, setDate] = useBoundProp(props.date, bindings?.date)
      const [, setDay] = useBoundProp(props.activeDate, bindings?.activeDate)
      const [, setEvent] = useBoundProp(props.activeEvent, bindings?.activeEvent)
      return (
        <LazyScheduleCalendar
          {...rest}
          view={view}
          date={date}
          onViewChange={(next) => {
            setView(next)
            emit('viewChange')
          }}
          onDateChange={(next) => {
            setDate(next)
            emit('dateChange')
          }}
          onDayClick={(next) => {
            setDay(next)
            emit('dayClick')
          }}
          onEventClick={(next) => {
            setEvent(next.id)
            emit('eventClick')
          }}
        />
      )
    },
  },
})
// Admin pages replace the plain UI Upload and ImageGrid with the service-connected ones.
export const adminRegistry = composeDefinitions(
  lumiRegistry,
  uiRegistry,
  chartRegistry,
  pages,
  {
    // A dictionary `source` fills the plain choice groups; a column's `dictionary` names its values.
    RadioGroup: withDictionaryOptions(uiRegistry.RadioGroup as ComponentType<any>),
    CheckboxGroup: withDictionaryOptions(uiRegistry.CheckboxGroup as ComponentType<any>),
    Table: withDictionaryColumns(uiRegistry.Table as ComponentType<any>),
  },
  { override: ['FormField', 'RadioGroup', 'CheckboxGroup', 'Table', 'Upload', 'ImageGrid', 'RichText', 'Tree', 'TreeSelect', 'Cascader', 'CascaderPanel', 'Select', 'MultiSelect', 'AutoComplete', 'Mention', 'Transfer', 'PromptInput', 'AgentMentionPicker'] },
)

function ExampleBody({ props, children }: BaseComponentProps<z.input<typeof adminComponentDefinitions.Example.props>>): ReactElement {
  const spec = useLumiSpec()
  const source = useMemo(() => {
    const example = spec && exampleSpec(spec, props.id)
    return example && JSON.stringify(example, null, 2)
  }, [spec, props.id])
  return <LumiExample {...props} source={source}>{children}</LumiExample>
}

function NativeRecordList({ props }: BaseComponentProps<z.input<typeof adminComponentDefinitions.RecordList.props>>): ReactElement {
  const { translate } = useUiText()
  const formatDate = useFormatDate()
  const items = (props.items ?? []).map(item => ({
    ...item,
    title: item.titleKey ? translate(item.titleKey, item.titleParams, item.title ?? item.titleKey) : item.title ?? item.key,
    status: item.status && {
      tone: item.status.tone,
      label: item.status.labelKey ? translate(item.status.labelKey, undefined, item.status.label ?? item.status.labelKey) : item.status.label ?? '',
    },
    meta: item.timestamp ? formatDate(item.timestamp, { dateStyle: 'short', timeStyle: 'short' }) : item.meta,
  }))
  return <LumiRecordList {...props} items={items} />
}

function NativeFormPage({
  props,
  children,
  emit,
  slots,
}: BaseComponentProps<
  z.input<typeof adminComponentDefinitions.FormPage.props>
>): ReactElement {
  const { t } = useUiText()
  const store = useStateStore()
  const validation = useValidation()
  const record = useOne({
    resource: props.resource,
    id: props.id,
    dataProviderName: props.dataProviderName,
    meta: props.meta,
    enabled: props.id !== undefined,
  })
  const form = useForm({
    ...props,
    initialValues: props.initialValues ?? record.data?.data,
  })
  const state
    = props.id !== undefined && record.isPending
      ? { kind: 'loading' as const }
      : record.error
        ? {
            kind: 'error' as const,
            title: t('lumi.detail.loadFailed', 'Could not load record'),
            reason: record.error.message,
            nextStep: t('lumi.page.tryRefresh', 'Try refreshing the page'),
          }
        : props.state
  return (
    <LumiFormPage
      title={props.title}
      description={props.description}
      layout={props.layout}
      saveLabel={props.saveLabel}
      savedToast={props.savedToast}
      state={state}
      form={form}
      aside={slots?.aside}
      actions={slots?.actions}
      beforeSubmit={() => validation.validateAll()}
      onSaved={(result) => {
        if (props.resultPath)
          store.set(props.resultPath, result)
        emit('saved')
      }}
    >
      <FormFieldErrors.Provider value={{ valuesPath: form.valuesPath, errors: form.errors }}>
        {children}
      </FormFieldErrors.Provider>
    </LumiFormPage>
  )
}

function NativeSettingsForm({
  props,
  children,
  emit,
}: BaseComponentProps<
  z.input<typeof adminComponentDefinitions.SettingsForm.props>
>): ReactElement {
  const validation = useValidation()
  const loads = props.id !== undefined && props.initialValues === undefined
  const record = useOne<Record<string, unknown>>({
    resource: props.resource,
    id: props.id,
    dataProviderName: props.dataProviderName,
    meta: props.meta,
    enabled: loads,
  })
  const data = record.data?.data
  const loaded = data && props.fields
    ? Object.fromEntries(props.fields.map(field => [field, data[field]]))
    : data
  const form = useForm({
    resource: props.resource,
    id: props.id,
    dataProviderName: props.dataProviderName,
    meta: props.meta,
    valuesPath: props.valuesPath,
    rules: props.rules as Parameters<typeof useForm>[0]['rules'],
    initialValues: props.initialValues ?? loaded,
  })
  return (
    <LumiSettingsForm
      form={form}
      label={props.title}
      description={props.description}
      columns={props.columns}
      saveMode={props.saveMode}
      saveLabel={props.saveLabel}
      disabled={loads && record.isPending}
      beforeSubmit={() => validation.validateAll()}
      onSaved={() => emit('saved')}
    >
      <FormFieldErrors.Provider value={{ valuesPath: form.valuesPath, errors: form.errors }}>
        {children}
      </FormFieldErrors.Provider>
    </LumiSettingsForm>
  )
}
