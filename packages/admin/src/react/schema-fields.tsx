import type { Filter } from '@duxweb/lumi'
import type { ValidationCheck } from '@json-render/core'
import type { BaseComponentProps } from '@json-render/react'
import type { ReactElement } from 'react'
import type { LumiSchemaFieldsProps, LumiSchemaFieldsSource, SchemaFieldSpec } from './pages/LumiSchemaFields.js'
import { useList } from '@duxweb/lumi'
import { useBoundProp, useFieldValidation, useStateStore } from '@json-render/react'
import { useMemo } from 'react'
import { LumiSchemaFields } from './pages/LumiSchemaFields.js'

type SchemaFieldsContext = BaseComponentProps<
  LumiSchemaFieldsProps & {
    source?: LumiSchemaFieldsSource
    checks?: ValidationCheck[]
  }
>

function isEmptyDep(value: unknown): boolean {
  return value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)
}

function resolveItemKey(item: Record<string, unknown>, keyField?: string): string {
  const raw = keyField
    ? item[keyField]
    : (item.name ?? item.code ?? item.value ?? item.id)
  return raw === undefined || raw === null ? '' : String(raw)
}

function RemoteSchemaFields({ context }: { context: SchemaFieldsContext }): ReactElement | null {
  const { props, bindings, emit } = context
  const { source, checks, fields: _staticFields, value: initial, ...rest } = props
  const [value, setValue] = useBoundProp<LumiSchemaFieldsProps['value']>(initial, bindings?.value)
  const config = useMemo(() => (checks ? { checks } : undefined), [checks])
  const validation = useFieldValidation(bindings?.value ?? '', config)

  const store = useStateStore()
  const dependsOn = source?.dependsOn ?? {}
  const depFields = Object.keys(dependsOn)
  const currentDeps = Object.fromEntries(depFields.map(field => [field, store.get(dependsOn[field]!)]))
  const depKey = JSON.stringify(currentDeps)
  const deps = useMemo(() => currentDeps, [depKey])
  const ready = depFields.every(field => !isEmptyDep(deps[field]))

  const filters = useMemo<Filter[]>(() => {
    const base = source?.filters ?? []
    const extra: Filter[] = depFields
      .filter(field => !isEmptyDep(deps[field]))
      .map(field => ({ field, operator: 'eq' as const, value: deps[field] }))
    return [...base, ...extra]
  }, [source?.filters, depKey])

  const list = useList<Record<string, unknown>>({
    resource: source!.resource,
    dataProviderName: source?.dataProviderName,
    meta: source?.meta,
    filters,
    pagination: { page: 1, pageSize: source?.pageSize ?? 200 },
    enabled: Boolean(source?.resource) && ready,
  })

  const rows = list.data?.data ?? []
  const matchKey = rest.match === null || rest.match === undefined ? '' : String(rest.match)
  const matched = useMemo(() => {
    if (!matchKey)
      return undefined
    return rows.find(item => resolveItemKey(item, source?.keyField) === matchKey)
  }, [rows, matchKey, source?.keyField])

  const fieldsField = source?.fieldsField ?? 'fields'
  const descriptionField = source?.descriptionField ?? 'description'
  const resolvedFields = Array.isArray(matched?.[fieldsField])
    ? matched[fieldsField] as SchemaFieldSpec[]
    : []
  const resolvedDescription = rest.description
    ?? (typeof matched?.[descriptionField] === 'string' ? matched[descriptionField] as string : undefined)

  return (
    <LumiSchemaFields
      {...rest}
      fields={resolvedFields}
      description={resolvedDescription}
      value={value}
      loading={Boolean(rest.loading) || (ready && list.isLoading)}
      invalid={Boolean(rest.invalid) || !validation.isValid}
      onChange={(next) => {
        setValue(next)
        emit('change')
      }}
    />
  )
}

export function SchemaFieldsBody(context: BaseComponentProps): ReactElement | null {
  const typed = context as SchemaFieldsContext
  if (typed.props.source)
    return <RemoteSchemaFields context={typed} />

  const { props, bindings, emit } = typed
  const { checks, source: _source, value: initial, ...rest } = props
  const [value, setValue] = useBoundProp<LumiSchemaFieldsProps['value']>(initial, bindings?.value)
  const config = useMemo(() => (checks ? { checks } : undefined), [checks])
  const validation = useFieldValidation(bindings?.value ?? '', config)

  return (
    <LumiSchemaFields
      {...rest}
      value={value}
      invalid={Boolean(rest.invalid) || !validation.isValid}
      onChange={(next) => {
        setValue(next)
        emit('change')
      }}
    />
  )
}
