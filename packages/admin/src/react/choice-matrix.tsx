import type { ValidationCheck } from '@json-render/core'
import type { BaseComponentProps } from '@json-render/react'
import type { ReactElement } from 'react'
import type {
  ChoiceMatrixColumn,
  ChoiceMatrixRow,
  ChoiceMatrixSource,
  LumiChoiceMatrixProps,
} from './pages/LumiChoiceMatrix.js'
import { useList } from '@duxweb/lumi'
import { rowActionsRenderer } from '@duxweb/lumi-ui'
import { useBoundProp, useFieldValidation } from '@json-render/react'
import { useMemo, useRef } from 'react'
import { LumiChoiceMatrix } from './pages/LumiChoiceMatrix.js'

type ChoiceMatrixContext = BaseComponentProps<
  LumiChoiceMatrixProps & {
    rowsSource?: ChoiceMatrixSource
    columnsSource?: ChoiceMatrixSource
    activeRow?: Record<string, unknown>
    checks?: ValidationCheck[]
  }
>

function strField(item: Record<string, unknown>, field?: string, fallbacks: string[] = []): string {
  if (field && item[field] !== undefined && item[field] !== null)
    return String(item[field])
  for (const key of fallbacks) {
    if (item[key] !== undefined && item[key] !== null)
      return String(item[key])
  }
  return ''
}

export function ChoiceMatrixBody(context: BaseComponentProps): ReactElement {
  const { props, bindings, emit, slots } = context as ChoiceMatrixContext
  const { rowsSource, columnsSource, checks, activeRow: initialActiveRow, value: initial, rows: staticRows, columns: staticColumns, ...rest } = props
  const [value, setValue] = useBoundProp<LumiChoiceMatrixProps['value']>(initial, bindings?.value)
  const [, setActiveRow] = useBoundProp<Record<string, unknown> | undefined>(initialActiveRow, bindings?.activeRow)
  const callbacksRef = useRef({ setActiveRow, rowStatus: slots?.rowStatus, rowActions: slots?.rowActions })
  callbacksRef.current = { setActiveRow, rowStatus: slots?.rowStatus, rowActions: slots?.rowActions }
  const hasRowStatus = Boolean(slots?.rowStatus)
  const renderRowStatus = useMemo(() => {
    if (!hasRowStatus)
      return undefined
    return (item: Record<string, unknown>, index: number) =>
      rowActionsRenderer(callbacksRef.current.rowStatus, callbacksRef.current.setActiveRow)?.(item, index)
  }, [hasRowStatus])
  const hasRowActions = Boolean(slots?.rowActions)
  const renderRowActions = useMemo(() => {
    if (!hasRowActions)
      return undefined
    return (item: Record<string, unknown>, index: number) =>
      rowActionsRenderer(callbacksRef.current.rowActions, callbacksRef.current.setActiveRow)?.(item, index)
  }, [hasRowActions])
  const config = useMemo(() => (checks ? { checks } : undefined), [checks])
  const validation = useFieldValidation(bindings?.value ?? '', config)

  const rowsList = useList<Record<string, unknown>>({
    resource: rowsSource?.resource ?? '',
    dataProviderName: rowsSource?.dataProviderName,
    meta: rowsSource?.meta,
    filters: rowsSource?.filters,
    pagination: { page: 1, pageSize: rowsSource?.pageSize ?? 200 },
    enabled: Boolean(rowsSource?.resource),
  })

  const colsList = useList<Record<string, unknown>>({
    resource: columnsSource?.resource ?? '',
    dataProviderName: columnsSource?.dataProviderName,
    meta: columnsSource?.meta,
    filters: columnsSource?.filters,
    pagination: { page: 1, pageSize: columnsSource?.pageSize ?? 100 },
    enabled: Boolean(columnsSource?.resource),
  })

  const resolvedRows = useMemo<ChoiceMatrixRow[]>(() => {
    if (!rowsSource?.resource)
      return staticRows ?? []
    const items = rowsList.data?.data ?? []
    return items
      .map((item): ChoiceMatrixRow => {
        const key = strField(item, rowsSource.keyField, ['key', 'code', 'value', 'id'])
        const label = strField(item, rowsSource.labelField, ['label', 'name', 'title']) || key
        const description = strField(item, rowsSource.descriptionField, ['description']) || undefined
        const group = strField(item, rowsSource.groupField, ['group']) || undefined
        const groupLabel = strField(item, rowsSource.groupLabelField, ['group_label', 'groupLabel']) || undefined
        const rawCols = rowsSource.columnsField ? item[rowsSource.columnsField] : (item.columns ?? item.supported_kinds)
        const cols = Array.isArray(rawCols) && rawCols.length > 0 ? rawCols.map(c => String(c)) : undefined
        return {
          key,
          label,
          description,
          group,
          groupLabel,
          disabled: Boolean(item.disabled),
          columns: cols,
          raw: item,
        }
      })
      .filter(row => row.key !== '')
  }, [rowsSource, staticRows, rowsList.data])

  const resolvedColumns = useMemo<ChoiceMatrixColumn[]>(() => {
    if (!columnsSource?.resource)
      return staticColumns ?? []
    const items = colsList.data?.data ?? []
    return items
      .map((item): ChoiceMatrixColumn => {
        const key = strField(item, columnsSource.keyField, ['key', 'code', 'value', 'id'])
        const label = strField(item, columnsSource.labelField, ['label', 'name', 'title']) || key
        const description = strField(item, columnsSource.descriptionField, ['description']) || undefined
        return {
          key,
          label,
          description,
          disabled: Boolean(item.disabled),
        }
      })
      .filter(col => col.key !== '')
  }, [columnsSource, staticColumns, colsList.data])

  const isLoading = Boolean(rest.loading)
    || (Boolean(rowsSource?.resource) && rowsList.isLoading)
    || (Boolean(columnsSource?.resource) && colsList.isLoading)

  return (
    <LumiChoiceMatrix
      {...rest}
      rows={resolvedRows}
      columns={resolvedColumns}
      value={value}
      loading={isLoading}
      invalid={Boolean(rest.invalid) || !validation.isValid}
      renderRowStatus={renderRowStatus}
      renderRowActions={renderRowActions}
      onChange={(next) => {
        setValue(next)
        emit('change')
      }}
    />
  )
}
