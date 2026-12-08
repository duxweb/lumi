import type { ValidationCheck } from '@json-render/core'
import type { BaseComponentProps } from '@json-render/react'
import type { ComponentType, ReactElement } from 'react'
import type { OptionsSource } from '../catalog/options.js'
import type { ID } from '../core/index.js'
import { useBoundProp, useFieldValidation, useStateStore } from '@json-render/react'
import { useEffect, useMemo, useRef } from 'react'
import { dictionarySourceSchema, isDictionarySource, optionsSourceSchema } from '../catalog/options.js'
import { useDictionary } from './dictionary.js'
import { useSelect } from './select.js'

export type { DictionarySource, OptionsSource } from '../catalog/options.js'

export interface ConnectOptionsConfig {
  /** Shape of the bound value: one option value, a list of them, or free text that only takes suggestions. */
  mode?: 'single' | 'multiple' | 'text'
  /** Host callback prop → catalog event it emits, beyond `change`. */
  events?: Record<string, string>
}

type Mode = NonNullable<ConnectOptionsConfig['mode']>

function isEmpty(value: unknown): boolean {
  return value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0)
}

function emptyValue(mode: Mode): null | [] | '' {
  return mode === 'multiple' ? [] : mode === 'text' ? '' : null
}

interface BoundControl {
  rest: Record<string, unknown>
  value: unknown
  hostProps: Record<string, unknown> & { onChange: (next: unknown) => void }
}

function useBoundControl({ props, bindings, emit }: BaseComponentProps, events: Record<string, string>): BoundControl {
  const { checks, source: _source, ...rest } = props as Record<string, unknown> & { checks?: ValidationCheck[], source?: unknown }
  const [value, setValue] = useBoundProp(props.value, bindings?.value)
  const config = useMemo(() => (checks ? { checks } : undefined), [checks])
  const validation = useFieldValidation(bindings?.value ?? '', config)
  const controlled = bindings?.value !== undefined || props.value !== undefined
  const handlers = Object.fromEntries(Object.entries(events).map(([prop, event]) => [prop, () => emit(event)]))
  return {
    rest,
    value,
    hostProps: {
      ...rest,
      ...handlers,
      ...(controlled ? { value } : {}),
      invalid: Boolean(props.invalid) || !validation.isValid,
      error: props.error ?? validation.errors[0],
      onChange: (next: unknown) => {
        setValue(next)
        emit('change')
      },
    },
  }
}

interface ConnectedProps {
  context: BaseComponentProps
  Component: ComponentType<any>
  mode: Mode
  events: Record<string, string>
}

function StaticOptions({ context, Component, events }: ConnectedProps): ReactElement {
  const { hostProps } = useBoundControl(context, events)
  return <Component {...hostProps} />
}

function RemoteOptions({ context, Component, mode, events }: ConnectedProps): ReactElement {
  const { rest, value, hostProps } = useBoundControl(context, events)
  const source: OptionsSource = optionsSourceSchema.parse(context.props.source)
  const store = useStateStore()
  const dependsOn = source.dependsOn ?? {}
  const fields = Object.keys(dependsOn)
  const current = Object.fromEntries(fields.map(field => [field, store.get(dependsOn[field]!)]))
  const depKey = JSON.stringify(current)
  // Keyed by value: the store returns fresh objects on every read.
  const deps = useMemo(() => current, [depKey])
  const ready = fields.every(field => !isEmpty(deps[field]))
  const select = useSelect({
    resource: source.resource,
    dataProviderName: source.dataProviderName,
    meta: source.meta,
    filters: source.filters,
    labelField: source.labelField,
    valueField: source.valueField,
    descriptionField: source.descriptionField,
    avatarField: source.avatarField,
    imageField: source.imageField,
    childrenField: source.childrenField,
    searchField: source.searchField,
    pageSize: source.pageSize,
    dependsOn: fields,
    deps,
    selected: mode === 'text' ? undefined : value as ID | ID[] | null | undefined,
    enabled: ready,
  })

  // A changed parent invalidates the child's value. Filling an empty parent
  // (a record loading into the form) is not a change and keeps the child.
  const previous = useRef(deps)
  const clearOnChange = source.clearOnDependencyChange ?? true
  useEffect(() => {
    const before = previous.current
    previous.current = deps
    if (before === deps || !clearOnChange)
      return
    const changed = fields.some(field => !isEmpty(before[field]) && JSON.stringify(before[field]) !== JSON.stringify(deps[field]))
    if (changed && !isEmpty(value))
      hostProps.onChange(emptyValue(mode))
  }, [deps])

  return (
    <Component
      {...hostProps}
      options={select.options}
      selectedOptions={select.selectedOptions}
      loading={Boolean(rest.loading) || select.loading}
      loadingMore={select.loadingMore}
      hasMore={select.hasMore}
      total={select.total}
      filterable={rest.filterable ?? true}
      disabled={Boolean(rest.disabled) || !ready}
      onSearch={source.searchField ? select.search : undefined}
      onLoadMore={select.loadMore}
    />
  )
}

/**
 * Compose a native registry entry for a choice control (Select, MultiSelect,
 * AutoComplete, Mention, Transfer) whose options may come from a `source`
 * resource. Without `source` the control keeps its static `options` and needs
 * no Lumi data services.
 */
export function connectOptions(Component: ComponentType<any>, config: ConnectOptionsConfig = {}): (context: BaseComponentProps) => ReactElement {
  const mode = config.mode ?? 'single'
  const events = config.events ?? {}
  return withDictionaryOptions((context: BaseComponentProps): ReactElement => {
    return context.props.source
      ? <RemoteOptions context={context} Component={Component} mode={mode} events={events} />
      : <StaticOptions context={context} Component={Component} mode={mode} events={events} />
  })
}

function chosenValues(value: unknown): Set<string> {
  const list = Array.isArray(value) ? value : isEmpty(value) ? [] : [value]
  return new Set(list.map(String))
}

function DictionaryOptions({ context, Entry }: { context: BaseComponentProps & { element?: { props: Record<string, unknown> } }, Entry: ComponentType<any> }): ReactElement {
  const rawProps = (context.element?.props ?? context.props) as Record<string, unknown>
  const { source: raw, ...props } = rawProps
  const source = dictionarySourceSchema.parse(raw)
  const dictionary = useDictionary(source.dictionary, { dataProviderName: source.dataProviderName })
  const chosen = chosenValues(props.value)
  // A disabled entry is no longer offered, but the one a record holds still shows its label.
  const numeric = source.valueType === 'number'
  const options = dictionary.options
    .filter(option => (!option.disabled || chosen.has(option.value)) && (!numeric || Number.isFinite(Number(option.value))))
    .map(option => ({
      label: option.label,
      value: numeric ? Number(option.value) : option.value,
      ...(option.disabled ? { disabled: true } : {}),
    }))
  const nextProps = { ...props, options, loading: Boolean(props.loading) || dictionary.loading }
  return context.element
    ? <Entry {...context} element={{ ...context.element, props: nextProps }} />
    : <Entry {...context} props={nextProps} />
}

/**
 * Wrap a native registry entry whose element takes `options` (a select, a
 * radio or checkbox group) so `"source": { "dictionary": "<code>" }` fills
 * them from that dictionary. Any other `source` reaches the entry unchanged.
 * An entry from `defineRegistry` receives `{ element }`, while a raw definition
 * receives `{ props }`; both are handled transparently.
 */
export function withDictionaryOptions(Entry: ComponentType<any>): (context: BaseComponentProps & { element?: { props: Record<string, unknown> } }) => ReactElement {
  return function DictionaryEntry(context: BaseComponentProps & { element?: { props: Record<string, unknown> } }): ReactElement {
    const props = (context.element?.props ?? context.props) as Record<string, unknown>
    return isDictionarySource(props.source)
      ? <DictionaryOptions context={context} Entry={Entry} />
      : <Entry {...context} />
  }
}
