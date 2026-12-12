import type { Filter, Meta } from '@duxweb/lumi'
import type { OptionValue, SelectProps } from '@duxweb/lumi-ui'
import type { ReactElement } from 'react'
import {
  LumiButton,
  LumiCodeEditor,
  LumiDatePicker,
  LumiDateTimePicker,
  LumiFormField,
  LumiInput,
  LumiMultiSelect,
  LumiNumberInput,
  LumiSelect,
  LumiSkeleton,
  LumiSwitch,
  LumiTagsInput,
  LumiTextarea,
  useUiText,
} from '@duxweb/lumi-ui'
import { useEffect, useMemo, useRef } from 'react'

export type SchemaFieldOption = string | number | {
  value: string | number
  label: string
  description?: string
  disabled?: boolean
}

export interface SchemaFieldSpec {
  key?: string
  name?: string
  label?: string
  type?: string
  required?: boolean
  /** Write-only field. A configured value is represented by the redaction marker. */
  sensitive?: boolean
  /** Show only when every referenced field matches the supplied scalar. */
  visibleWhen?: Record<string, string | number | boolean>
  default?: unknown
  placeholder?: string
  help?: string
  description?: string
  options?: SchemaFieldOption[]
  language?: string
  rows?: number
  min?: number
  max?: number
  step?: number
  disabled?: boolean
  readonly?: boolean
}

export interface LumiSchemaFieldsSource {
  resource: string
  dataProviderName?: string
  meta?: Meta
  filters?: Filter[]
  dependsOn?: Record<string, string>
  keyField?: string
  fieldsField?: string
  labelField?: string
  descriptionField?: string
  pageSize?: number
}

export interface LumiSchemaFieldsProps {
  fields?: SchemaFieldSpec[]
  match?: string | number | null
  value?: Record<string, unknown> | string | null
  valueFormat?: 'object' | 'json'
  onChange?: (value: Record<string, unknown> | string) => void
  title?: string
  description?: string
  showDescription?: boolean
  emptyText?: string
  columns?: 1 | 2
  loading?: boolean
  disabled?: boolean
  readonly?: boolean
  invalid?: boolean
  ariaLabel?: string
  className?: string
}

function fieldKeyOf(field: SchemaFieldSpec): string {
  return String(field.key ?? field.name ?? '').trim()
}

function normalizeType(type?: string): string {
  return (type ?? 'string').trim().toLowerCase()
}

function normalizeOptions(options?: SchemaFieldOption[]): NonNullable<SelectProps['options']> {
  if (!Array.isArray(options))
    return []
  return options.map((item) => {
    if (typeof item === 'string' || typeof item === 'number')
      return { value: item, label: String(item) }
    return {
      value: item.value,
      label: item.label,
      description: item.description,
      disabled: item.disabled,
    }
  })
}

function parseObjectValue(value: Record<string, unknown> | string | null | undefined): Record<string, unknown> {
  if (value === null || value === undefined || value === '')
    return {}
  if (typeof value === 'string') {
    try {
      const parsed: unknown = JSON.parse(value)
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed))
        return parsed as Record<string, unknown>
    }
    catch {}
    return {}
  }
  if (typeof value === 'object' && !Array.isArray(value))
    return value
  return {}
}

function coerceDefault(type: string, raw: unknown): unknown {
  if (raw === undefined || raw === null)
    return undefined
  switch (type) {
    case 'boolean':
    case 'bool':
    case 'switch':
      if (typeof raw === 'boolean')
        return raw
      if (typeof raw === 'string') {
        const lower = raw.trim().toLowerCase()
        if (lower === 'true' || lower === '1')
          return true
        if (lower === 'false' || lower === '0')
          return false
      }
      return Boolean(raw)
    case 'number':
    case 'integer':
    case 'int':
    case 'float': {
      if (typeof raw === 'number' && !Number.isNaN(raw))
        return raw
      if (typeof raw === 'string' && raw.trim() !== '') {
        const parsed = Number(raw)
        if (!Number.isNaN(parsed))
          return parsed
      }
      return undefined
    }
    case 'string_list':
    case 'tags':
    case 'array':
      if (Array.isArray(raw))
        return raw.map(item => String(item))
      if (typeof raw === 'string' && raw.trim() !== '')
        return raw.split(',').map(item => item.trim()).filter(Boolean)
      return []
    case 'multi_select':
    case 'multiselect':
      if (Array.isArray(raw))
        return raw
      return []
    default:
      if (raw === '')
        return undefined
      return raw
  }
}

function buildDefaults(fields: SchemaFieldSpec[]): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  for (const field of fields) {
    const key = fieldKeyOf(field)
    if (!key || field.sensitive)
      continue
    const type = normalizeType(field.type)
    const coerced = coerceDefault(type, field.default)
    if (coerced !== undefined)
      result[key] = coerced
  }
  return result
}

function isWideField(type: string): boolean {
  return type === 'textarea' || type === 'multiline' || type === 'code' || type === 'json'
}

/**
 * Dynamic form fields driven by a declarative field schema (either passed
 * directly via `fields` or loaded from a backend resource and matched against
 * `match`). Emits either a plain object or a JSON string depending on
 * `valueFormat`.
 */
export function LumiSchemaFields(props: LumiSchemaFieldsProps): ReactElement | null {
  const {
    fields = [],
    match,
    value,
    valueFormat,
    onChange,
    title,
    description,
    showDescription = true,
    emptyText,
    columns = 1,
    loading = false,
    disabled = false,
    readonly = false,
    invalid = false,
    ariaLabel,
    className,
  } = props

  const { t } = useUiText()
  const format: 'object' | 'json' = valueFormat ?? (typeof value === 'string' ? 'json' : 'object')
  const parsed = useMemo(() => parseObjectValue(value), [value])
  const defaults = useMemo(() => buildDefaults(fields), [fields])
  const matchKey = match === null || match === undefined ? '' : String(match)

  const serialize = (next: Record<string, unknown>): Record<string, unknown> | string =>
    format === 'json' ? JSON.stringify(next) : next

  const prevMatchRef = useRef<string>(matchKey)
  const initializedRef = useRef<boolean>(false)

  useEffect(() => {
    if (loading)
      return
    const prev = prevMatchRef.current
    if (!initializedRef.current) {
      initializedRef.current = true
      prevMatchRef.current = matchKey
      if (matchKey !== '' && Object.keys(parsed).length === 0 && Object.keys(defaults).length > 0)
        onChange?.(serialize(defaults))
      return
    }
    if (prev === matchKey)
      return
    prevMatchRef.current = matchKey
    if (prev !== '' && matchKey !== '') {
      // User switched from one non-empty driver/kind to another: reset stale keys.
      onChange?.(serialize(defaults))
    }
    else if (prev === '' && matchKey !== '') {
      // Initial selection (create) or async record load (edit).
      // Preserve loaded values; only seed defaults if the current object is empty.
      if (Object.keys(parsed).length === 0 && Object.keys(defaults).length > 0)
        onChange?.(serialize(defaults))
    }
  }, [matchKey, loading, defaults])

  const updateField = (key: string, nextValue: unknown): void => {
    const next: Record<string, unknown> = {
      ...defaults,
      ...parsed,
      [key]: nextValue,
    }
    onChange?.(serialize(next))
  }

  if (loading) {
    return (
      <div className={className ?? 'space-y-3'} data-slot="schema-fields" data-loading="true" aria-label={ariaLabel}>
        <LumiSkeleton className="h-9 w-full" />
        <LumiSkeleton className="h-9 w-full" />
      </div>
    )
  }

  const values = { ...defaults, ...parsed }
  const validFields = fields.filter(field => fieldKeyOf(field) !== ''
    && Object.entries(field.visibleWhen ?? {}).every(([key, expected]) => values[key] === expected))
  const visibleDescription = showDescription ? description : undefined

  if (validFields.length === 0) {
    if (!emptyText && !visibleDescription)
      return null
    return (
      <div className={className ?? 'space-y-2'} data-slot="schema-fields" aria-label={ariaLabel}>
        {title && <div className="text-sm font-medium text-foreground">{title}</div>}
        {visibleDescription && <p className="text-xs text-muted-foreground">{visibleDescription}</p>}
        {emptyText && <p className="text-xs text-muted-foreground">{emptyText}</p>}
      </div>
    )
  }

  const gridClass = columns === 2
    ? 'grid grid-cols-1 gap-4 sm:grid-cols-2'
    : 'grid grid-cols-1 gap-4'

  return (
    <div
      className={className ?? 'space-y-4 rounded-lg border border-border/70 bg-muted/20 p-4'}
      data-slot="schema-fields"
      aria-label={ariaLabel}
    >
      {(title || visibleDescription) && (
        <div className="space-y-1">
          {title && <div className="text-sm font-medium text-foreground">{title}</div>}
          {visibleDescription && <p className="text-xs text-muted-foreground">{visibleDescription}</p>}
        </div>
      )}
      <div className={gridClass}>
        {validFields.map((field) => {
          const key = fieldKeyOf(field)
          const type = normalizeType(field.type)
          const label = field.label || key
          const help = field.help ?? field.description
          const fieldDisabled = Boolean(disabled || field.disabled)
          const fieldReadonly = Boolean(readonly || field.readonly)
          const configured = field.sensitive && values[key] === '[REDACTED]'
          const rawValue = configured ? '' : values[key]
          const placeholder = configured ? t('lumi.schemaFields.configured', 'Configured. Enter a new value to replace it.') : field.placeholder
          const spanClass = columns === 2 && isWideField(type) ? 'sm:col-span-2' : undefined

          let control: ReactElement
          switch (type) {
            case 'password':
            case 'secret':
              control = (
                <LumiInput
                  type="password"
                  value={rawValue === undefined || rawValue === null ? '' : String(rawValue)}
                  placeholder={placeholder}
                  disabled={fieldDisabled}
                  readonly={fieldReadonly}
                  invalid={invalid}
                  onChange={next => updateField(key, next)}
                />
              )
              break
            case 'textarea':
            case 'multiline':
              control = (
                <LumiTextarea
                  value={rawValue === undefined || rawValue === null ? '' : String(rawValue)}
                  placeholder={placeholder}
                  rows={field.rows ?? 3}
                  disabled={fieldDisabled}
                  readonly={fieldReadonly}
                  invalid={invalid}
                  onChange={next => updateField(key, next)}
                />
              )
              break
            case 'number':
            case 'integer':
            case 'int':
            case 'float': {
              const numeric = typeof rawValue === 'number'
                ? rawValue
                : (typeof rawValue === 'string' && rawValue.trim() !== '' && !Number.isNaN(Number(rawValue)) ? Number(rawValue) : null)
              control = (
                <LumiNumberInput
                  value={numeric}
                  placeholder={placeholder}
                  min={field.min}
                  max={field.max}
                  step={field.step ?? (type === 'integer' || type === 'int' ? 1 : undefined)}
                  disabled={fieldDisabled}
                  readonly={fieldReadonly}
                  invalid={invalid}
                  onChange={next => updateField(key, next)}
                />
              )
              break
            }
            case 'boolean':
            case 'bool':
            case 'switch':
              control = (
                <LumiSwitch
                  value={Boolean(rawValue)}
                  disabled={fieldDisabled}
                  readonly={fieldReadonly}
                  invalid={invalid}
                  onChange={next => updateField(key, next)}
                />
              )
              break
            case 'select':
            case 'enum':
              control = (
                <LumiSelect
                  options={normalizeOptions(field.options)}
                  value={(rawValue === undefined || rawValue === '' ? null : rawValue) as OptionValue | null}
                  placeholder={placeholder}
                  disabled={fieldDisabled}
                  readonly={fieldReadonly}
                  invalid={invalid}
                  onChange={next => updateField(key, next)}
                />
              )
              break
            case 'multi_select':
            case 'multiselect':
              control = (
                <LumiMultiSelect
                  options={normalizeOptions(field.options)}
                  value={Array.isArray(rawValue) ? rawValue as OptionValue[] : []}
                  placeholder={placeholder}
                  disabled={fieldDisabled}
                  readonly={fieldReadonly}
                  invalid={invalid}
                  onChange={next => updateField(key, next)}
                />
              )
              break
            case 'string_list':
            case 'tags':
            case 'array':
              control = (
                <LumiTagsInput
                  value={Array.isArray(rawValue) ? rawValue.map(item => String(item)) : []}
                  placeholder={placeholder}
                  disabled={fieldDisabled}
                  readonly={fieldReadonly}
                  invalid={invalid}
                  onChange={next => updateField(key, next)}
                />
              )
              break
            case 'date':
              control = (
                <LumiDatePicker
                  value={typeof rawValue === 'string' ? rawValue : null}
                  placeholder={placeholder}
                  disabled={fieldDisabled}
                  readonly={fieldReadonly}
                  invalid={invalid}
                  onChange={next => updateField(key, next)}
                />
              )
              break
            case 'datetime':
              control = (
                <LumiDateTimePicker
                  value={typeof rawValue === 'string' ? rawValue : null}
                  placeholder={placeholder}
                  disabled={fieldDisabled}
                  readonly={fieldReadonly}
                  invalid={invalid}
                  onChange={next => updateField(key, next)}
                />
              )
              break
            case 'code':
            case 'json':
              control = (
                <LumiCodeEditor
                  language={field.language ?? (type === 'json' ? 'json' : 'text')}
                  value={typeof rawValue === 'string' ? rawValue : (rawValue ? JSON.stringify(rawValue, null, 2) : '')}
                  disabled={fieldDisabled}
                  readonly={fieldReadonly}
                  invalid={invalid}
                  onChange={next => updateField(key, next)}
                />
              )
              break
            default:
              control = (
                <LumiInput
                  value={rawValue === undefined || rawValue === null ? '' : String(rawValue)}
                  placeholder={placeholder}
                  disabled={fieldDisabled}
                  readonly={fieldReadonly}
                  invalid={invalid}
                  onChange={next => updateField(key, next)}
                />
              )
              break
          }

          return (
            <LumiFormField
              key={key}
              name={key}
              label={label}
              help={help}
              required={field.required}
              disabled={fieldDisabled}
              readonly={fieldReadonly}
              className={spanClass}
            >
              {control}
              {configured && !fieldReadonly && (
                <LumiButton
                  size="sm"
                  appearance="outline"
                  label={t('lumi.schemaFields.clear', 'Clear saved value')}
                  disabled={fieldDisabled}
                  onClick={() => updateField(key, null)}
                />
              )}
            </LumiFormField>
          )
        })}
      </div>
    </div>
  )
}
