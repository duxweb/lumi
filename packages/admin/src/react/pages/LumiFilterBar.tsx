import type { FiltersProps } from '@duxweb/lumi-ui'
import type { FilterFieldDef, FilterOption } from '@duxweb/lumi-ui/catalog'
import type { ReactElement, ReactNode } from 'react'
import { useDictionary, useSelect } from '@duxweb/lumi'
import { LumiFilters as Filters, useUiText } from '@duxweb/lumi-ui'
import { useEffect, useMemo, useState } from 'react'

export interface LumiFilterBarProps extends FiltersProps {
  title?: string
  description?: string
  /** Leading toolbar controls that choose the current view. */
  toolbarStart?: ReactNode
  /** Trailing toolbar controls that act on the view rather than the query. */
  toolbarEnd?: ReactNode
  /** Every field as a named row, for a panel a toggle opens. */
  stacked?: boolean
  /** The fields as one row of compact controls, for a list band. */
  inline?: boolean
  className?: string
}

/**
 * A filter bar wherever it is used. A field with a `source` gets its options
 * from that resource, so pages never copy database rows into `options`.
 */
export function LumiFilterBar({ title, description, className, schema, ...filters }: LumiFilterBarProps): ReactElement {
  const { t } = useUiText()
  const [loaded, setLoaded] = useState<Record<string, FilterOption[]>>({})
  const resolved = useMemo(() => ({
    ...schema,
    fields: schema.fields.map(field => field.source ? { ...field, options: loaded[field.field] ?? field.options ?? [] } : field),
  }), [schema, loaded])
  return (
    <section className={['lumi-filter-bar', className].filter(Boolean).join(' ')} aria-label={title ?? t('lumi.list.filters', 'Filters')}>
      {title && <h2 className="sr-only">{title}</h2>}
      {schema.fields.filter(field => field.source).map(field => (
        <FilterSource key={field.field} source={field.source!} onLoad={options => setLoaded(current => ({ ...current, [field.field]: options }))} />
      ))}
      <Filters {...filters} schema={resolved} />
      {description && (
        <div className="lumi-filter-bar__copy">
          <p>{description}</p>
        </div>
      )}
    </section>
  )
}

type FieldSource = NonNullable<FilterFieldDef['source']>

/** Loads one field's options from its resource or dictionary and hands them up; it renders nothing. */
function FilterSource({ source, onLoad }: { source: FieldSource, onLoad: (options: FilterOption[]) => void }): ReactElement | null {
  return 'dictionary' in source
    ? <DictionaryFilterSource code={source.dictionary} onLoad={onLoad} />
    : <ResourceFilterSource source={source} onLoad={onLoad} />
}

function useHandUp(options: FilterOption[], onLoad: (options: FilterOption[]) => void): void {
  const key = options.map(option => `${String(option.value)}:${String(option.label)}`).join('\u0000')
  useEffect(() => {
    onLoad(options)
    // `key` stands for the options, which are a new array on every render.
  }, [key])
}

function ResourceFilterSource({ source, onLoad }: { source: Extract<FieldSource, { resource: string }>, onLoad: (options: FilterOption[]) => void }): null {
  const select = useSelect({ resource: source.resource, labelField: source.labelField, valueField: source.valueField, childrenField: source.childrenField, pageSize: source.pageSize ?? 100 })
  useHandUp(select.options.map(option => ({ label: String(option.label), value: option.value as string | number })), onLoad)
  return null
}

// Disabled entries still filter: records that hold them are found by them.
function DictionaryFilterSource({ code, onLoad }: { code: string, onLoad: (options: FilterOption[]) => void }): null {
  const dictionary = useDictionary(code)
  useHandUp(dictionary.options.map(option => ({ label: option.label, value: option.value })), onLoad)
  return null
}
