import type { FilterFieldDef, FilterModel, FilterOption, ListFilterSchema } from '@duxweb/lumi-ui/catalog'
import type { ReactElement, ReactNode } from 'react'
import { useDictionary, useSelect, useToast } from '@duxweb/lumi'
import {
  LumiDateRangePicker,
  LumiDialog,
  LumiFormField,
  LumiInput,
  LumiMultiSelect,
  LumiNumberInput,
  LumiSelect,
  useUiText,
} from '@duxweb/lumi-ui'
import { useEffect, useMemo, useRef, useState } from 'react'
import { LumiSegmented } from './LumiSegmented.js'

export interface LumiExportFormatOption {
  value: string
  label: string
}

export interface LumiExportRequest {
  format: string
  filters: FilterModel
}

export interface LumiExportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title?: string
  description?: string
  /** Available export formats. Defaults to XLSX, CSV and JSON. */
  formats?: readonly LumiExportFormatOption[]
  defaultFormat?: string
  /** Filter schema rendered as default-sized full-width form fields inside the modal. */
  filters?: ListFilterSchema
  /** Filter values copied into the modal each time it opens. */
  initialFilters?: FilterModel
  /** Extra controls placed above the footer, e.g. scope or view options. */
  children?: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  /**
   * Performs the export. Reject or throw on failure so the dialog stays open
   * and raises an error toast; resolve on success to close the dialog.
   */
  onExport: (request: LumiExportRequest) => Promise<void> | void
}

const DEFAULT_FORMATS: readonly LumiExportFormatOption[] = [
  { value: 'xlsx', label: 'XLSX' },
  { value: 'csv', label: 'CSV' },
  { value: 'json', label: 'JSON' },
]

type FieldSource = NonNullable<FilterFieldDef['source']>

function ExportFieldSource({ source, onLoad }: { source: FieldSource, onLoad: (options: FilterOption[]) => void }): ReactElement | null {
  return 'dictionary' in source
    ? <ExportDictionarySource code={source.dictionary} onLoad={onLoad} />
    : <ExportResourceSource source={source} onLoad={onLoad} />
}

function useHandUpOptions(options: FilterOption[], onLoad: (options: FilterOption[]) => void): void {
  const key = options.map(option => `${String(option.value)}:${String(option.label)}`).join('\u0000')
  useEffect(() => {
    onLoad(options)
  }, [key])
}

function ExportDictionarySource({ code, onLoad }: { code: string, onLoad: (options: FilterOption[]) => void }): null {
  const dictionary = useDictionary(code)
  const options = useMemo<FilterOption[]>(
    () => dictionary.options.map(option => ({ label: option.label, value: option.value })),
    [dictionary.options],
  )
  useHandUpOptions(options, onLoad)
  return null
}

function ExportResourceSource({ source, onLoad }: { source: Extract<FieldSource, { resource: string }>, onLoad: (options: FilterOption[]) => void }): null {
  const select = useSelect({
    resource: source.resource,
    labelField: source.labelField ?? 'name',
    valueField: source.valueField ?? 'id',
    pageSize: source.pageSize ?? 200,
  })
  const options = useMemo<FilterOption[]>(
    () => select.options.map(option => ({ label: option.label, value: option.value })),
    [select.options],
  )
  useHandUpOptions(options, onLoad)
  return null
}

function ExportFilterField({
  field,
  options,
  value,
  disabled,
  onChange,
}: {
  field: FilterFieldDef
  options: readonly FilterOption[]
  value: unknown
  disabled: boolean
  onChange: (next: unknown) => void
}): ReactElement {
  const { t } = useUiText()
  const label = field.label
  let control: ReactElement
  if (field.widget === 'select' || field.widget === 'chips') {
    control = (
      <LumiSelect
        value={value === undefined || value === null ? '' : (value as string | number)}
        options={options.map(option => ({ label: option.label, value: option.value as string | number }))}
        placeholder={field.placeholder}
        ariaLabel={label}
        clearable
        disabled={disabled}
        onChange={next => onChange(next === '' || next === null ? undefined : next)}
      />
    )
  }
  else if (field.widget === 'tags') {
    const selected = Array.isArray(value) ? value as (string | number)[] : []
    control = (
      <LumiMultiSelect
        value={selected}
        options={options.map(option => ({ label: option.label, value: option.value as string | number }))}
        placeholder={field.placeholder}
        ariaLabel={label}
        clearable
        disabled={disabled}
        onChange={next => onChange(next.length ? next : undefined)}
      />
    )
  }
  else if (field.widget === 'dateRange') {
    const range = Array.isArray(value) ? value.map(String) : []
    control = (
      <LumiDateRangePicker
        value={range}
        placeholder={field.placeholder}
        ariaLabel={label}
        clearable
        disabled={disabled}
        onChange={next => onChange(next && next.length ? next : undefined)}
      />
    )
  }
  else if (field.widget === 'numberRange') {
    const pair = Array.isArray(value) ? value : [undefined, undefined]
    const from = typeof pair[0] === 'number' ? pair[0] : null
    const to = typeof pair[1] === 'number' ? pair[1] : null
    const updatePair = (nextFrom: number | null, nextTo: number | null): void => {
      if (nextFrom === null && nextTo === null)
        onChange(undefined)
      else
        onChange([nextFrom ?? '', nextTo ?? ''])
    }
    control = (
      <div className="lumi-export-dialog__range">
        <LumiNumberInput
          value={from}
          placeholder={t('lumi.filter.min', 'Min')}
          ariaLabel={`${label} ${t('lumi.filter.min', 'Min')}`}
          disabled={disabled}
          onChange={next => updatePair(next, to)}
        />
        <LumiNumberInput
          value={to}
          placeholder={t('lumi.filter.max', 'Max')}
          ariaLabel={`${label} ${t('lumi.filter.max', 'Max')}`}
          disabled={disabled}
          onChange={next => updatePair(from, next)}
        />
      </div>
    )
  }
  else {
    control = (
      <LumiInput
        value={typeof value === 'string' ? value : value == null ? '' : String(value)}
        placeholder={field.placeholder}
        ariaLabel={label}
        clearable
        disabled={disabled}
        onChange={next => onChange(next === '' ? undefined : next)}
      />
    )
  }
  return (
    <LumiFormField name={field.field} label={label}>
      {control}
    </LumiFormField>
  )
}

/** Dialog for choosing export format, scope, and optional filters before triggering a download. */
export function LumiExportDialog({
  open,
  onOpenChange,
  title,
  description,
  formats = DEFAULT_FORMATS,
  defaultFormat,
  filters,
  initialFilters,
  children,
  confirmLabel,
  cancelLabel,
  onExport,
}: LumiExportDialogProps): ReactElement {
  const { t } = useUiText()
  const toast = useToast()
  const initialFormat = defaultFormat ?? formats[0]?.value ?? 'xlsx'
  const [format, setFormat] = useState(initialFormat)
  const [draftFilters, setDraftFilters] = useState<FilterModel>(() => ({ ...initialFilters }))
  const [loadedOptions, setLoadedOptions] = useState<Record<string, FilterOption[]>>({})
  const [busy, setBusy] = useState(false)
  const runningRef = useRef(false)

  useEffect(() => {
    if (!open)
      return
    setFormat(defaultFormat ?? formats[0]?.value ?? 'xlsx')
    setDraftFilters({ ...initialFilters })
  }, [open, defaultFormat, formats, initialFilters])

  const updateFilter = (field: string, nextValue: unknown): void => {
    setDraftFilters((current) => {
      const next = { ...current }
      if (nextValue === undefined || nextValue === null || nextValue === '')
        delete next[field]
      else
        next[field] = nextValue
      return next
    })
  }

  const handleConfirm = async (): Promise<void> => {
    if (runningRef.current)
      return
    runningRef.current = true
    setBusy(true)
    try {
      await onExport({ format, filters: draftFilters })
      onOpenChange(false)
    }
    catch (error) {
      const message = error instanceof Error && error.message
        ? error.message
        : t('lumi.export.failed', 'Export failed')
      toast.open({ tone: 'danger', message })
    }
    finally {
      runningRef.current = false
      setBusy(false)
    }
  }

  const formatLabel = t('lumi.export.format', 'Format')
  const fields = filters?.fields ?? []
  return (
    <LumiDialog
      open={open}
      onOpenChange={(next) => {
        if (!busy)
          onOpenChange(next)
      }}
      title={title ?? t('lumi.export.title', 'Export')}
      description={description}
      size="md"
      confirmText={confirmLabel ?? t('lumi.export.confirm', 'Export')}
      cancelText={cancelLabel ?? t('lumi.common.cancel', 'Cancel')}
      loading={busy}
      onConfirm={() => {
        void handleConfirm()
      }}
    >
      <div className="lumi-export-dialog">
        {open && fields.filter(field => field.source).map(field => (
          <ExportFieldSource
            key={field.field}
            source={field.source!}
            onLoad={options => setLoadedOptions(current => ({ ...current, [field.field]: options }))}
          />
        ))}
        {formats.length > 0 && (
          <LumiFormField name="format" label={formatLabel}>
            {formats.length <= 4
              ? (
                  <LumiSegmented
                    ariaLabel={formatLabel}
                    value={format}
                    fullWidth
                    options={formats.map(item => ({ value: item.value, label: item.label }))}
                    onChange={setFormat}
                  />
                )
              : (
                  <LumiSelect
                    ariaLabel={formatLabel}
                    value={format}
                    options={formats.map(item => ({ value: item.value, label: item.label }))}
                    onChange={value => setFormat(String(value ?? initialFormat))}
                  />
                )}
          </LumiFormField>
        )}
        {fields.map(field => (
          <ExportFilterField
            key={field.field}
            field={field}
            options={loadedOptions[field.field] ?? field.options ?? []}
            value={draftFilters[field.field]}
            disabled={busy}
            onChange={next => updateFilter(field.field, next)}
          />
        ))}
        {children}
      </div>
    </LumiDialog>
  )
}
