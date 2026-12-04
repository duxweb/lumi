import type { BaseComponentProps } from '@json-render/react'
import type { ComponentType, ReactElement } from 'react'
import { useDictionaries } from '@duxweb/lumi'
import { useMemo } from 'react'

interface DictionaryColumn {
  dictionary?: string
  kind?: string
  editable?: boolean
  options?: Array<{ label: string, value: string | number | boolean }>
  valueMap?: Record<string, string>
  toneMap?: Record<string, string>
}

/**
 * Fills each column that names a `dictionary` from it: the labels and tones
 * a cell shows, and the choices of an editable cell, which leave out
 * disabled entries. Such a column is a badge unless its `kind` is set. What
 * the column sets itself wins.
 */
export function useDictionaryColumns<C extends DictionaryColumn>(columns: C[]): C[]
export function useDictionaryColumns<C extends DictionaryColumn>(columns: C[] | undefined): C[] | undefined
export function useDictionaryColumns<C extends DictionaryColumn>(columns: C[] | undefined): C[] | undefined {
  const codes = useMemo(() => columns?.flatMap(column => (column.dictionary ? [column.dictionary] : [])) ?? [], [columns])
  const { get } = useDictionaries(codes)
  return useMemo(() => columns?.map((column) => {
    if (!column.dictionary)
      return column
    const entries = get(column.dictionary) ?? []
    return {
      ...column,
      kind: column.kind ?? 'badge',
      valueMap: { ...Object.fromEntries(entries.map(entry => [entry.value, entry.label])), ...column.valueMap },
      toneMap: { ...Object.fromEntries(entries.map(entry => [entry.value, entry.tone])), ...column.toneMap },
      options: column.options ?? (column.editable ? entries.filter(entry => !entry.disabled).map(entry => ({ label: entry.label, value: entry.value })) : undefined),
    }
  }), [columns, get])
}

/**
 * Wraps a registry entry whose `columns` may name dictionaries, such as Table.
 * An entry from `defineRegistry` receives the element, not its props, so the
 * columns are read from and written back to whichever the entry takes.
 */
export function withDictionaryColumns(Entry: ComponentType<any>) {
  return function DictionaryColumns(context: BaseComponentProps<any> & { element?: { props: Record<string, unknown> } }): ReactElement {
    const props = (context.element?.props ?? context.props) as Record<string, unknown>
    const columns = useDictionaryColumns(props.columns as DictionaryColumn[] | undefined)
    return context.element
      ? <Entry {...context} element={{ ...context.element, props: { ...props, columns } }} />
      : <Entry {...context} props={{ ...props, columns }} />
  }
}
