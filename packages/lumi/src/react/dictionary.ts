import type { QueryClient } from '@tanstack/react-query'
import type { LumiContext } from '../core/context.js'
import type { GetListResult } from '../core/index.js'
import { useQueries, useQueryClient } from '@tanstack/react-query'
import { useCallback, useMemo } from 'react'
import { resolveDataTarget } from '../core/context.js'
import { invalidateResourceQueries } from '../core/invalidation.js'
import { listQueryKey } from '../core/query.js'
import { executeRequest } from '../core/services.js'
import { useLumi } from './context.js'
import { useLocale } from './providers.js'

/** The colours a dictionary entry may show in. */
export type DictionaryTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'info'

/** One entry of a dictionary, as choices and cells use it. */
export interface DictionaryOption {
  value: string
  label: string
  tone: DictionaryTone
  /** Not offered as a choice; a record that has it still shows its label. */
  disabled: boolean
}

export interface UseDictionaryResult {
  /** Every entry in order, disabled ones included. */
  options: DictionaryOption[]
  loading: boolean
  error: Error | null
  /** The entry with this value, compared as text. */
  find: (value: unknown) => DictionaryOption | undefined
}

const TONES = new Set<string>(['neutral', 'primary', 'success', 'warning', 'danger', 'info'])
const EMPTY: DictionaryOption[] = []

/** The resource a dictionary's entries are read from. */
export function dictionaryResource(lumi: Pick<LumiContext, 'config'>, code: string): string {
  const template = lumi.config.dictionaries?.resource ?? 'dictionaries/{code}'
  return template.replace('{code}', encodeURIComponent(code))
}

function toOptions(result: GetListResult<Record<string, unknown>>): DictionaryOption[] {
  return (result.data ?? []).map((row) => {
    const value = String(row.value ?? '')
    const tone = String(row.tone ?? 'neutral')
    return {
      value,
      label: String(row.label ?? '') || value,
      tone: (TONES.has(tone) ? tone : 'neutral') as DictionaryTone,
      disabled: row.disabled === true,
    }
  })
}

interface DictionaryQuery {
  queryKey: readonly unknown[]
  retry: boolean
  staleTime: number
  queryFn: (context: { signal: AbortSignal }) => Promise<GetListResult<Record<string, unknown>>>
  select: (result: GetListResult<Record<string, unknown>>) => DictionaryOption[]
}

// The rows stay in the list cache under the dictionary's resource, so a
// write to that resource or its live events refresh them like any list.
function dictionaryQuery(lumi: LumiContext, client: QueryClient, code: string, locale: string, dataProviderName?: string): DictionaryQuery {
  const resource = dictionaryResource(lumi, code)
  return {
    queryKey: listQueryKey(resource, { locale }, dataProviderName),
    retry: false,
    staleTime: 30_000,
    queryFn: ({ signal }: { signal: AbortSignal }) => {
      const target = resolveDataTarget(lumi, { resource, dataProviderName })
      return executeRequest(lumi, () => target.dataProvider.getList<Record<string, unknown>>({ resource: target.resource, signal }), client)
    },
    select: toOptions,
  }
}

function finder(options: DictionaryOption[]): (value: unknown) => DictionaryOption | undefined {
  const byValue = new Map(options.map(option => [option.value, option]))
  return value => (value === undefined || value === null ? undefined : byValue.get(String(value)))
}

/** Reads several dictionaries at once, e.g. one per table column; each code is fetched once and shared. */
export function useDictionaries(codes: readonly string[], options: { dataProviderName?: string } = {}): { get: (code: string) => DictionaryOption[] | undefined, loading: boolean } {
  const lumi = useLumi()
  const client = useQueryClient()
  const locale = useLocale()
  const unique = useMemo(() => [...new Set(codes.filter(Boolean))], [codes.join('\n')])
  const results = useQueries({ queries: unique.map(code => dictionaryQuery(lumi, client, code, locale, options.dataProviderName)) })
  const data = results.map(result => result.data)
  const loading = results.some(result => result.isPending)
  const byCode = useMemo(() => new Map(unique.map((code, index) => [code, data[index]])), [unique, ...data])
  return useMemo(() => ({ get: (code: string) => byCode.get(code), loading }), [byCode, loading])
}

/** One dictionary's entries for a form, a cell or a JS page, e.g. `useDictionary('crm.customer_source')`. */
export function useDictionary(code: string | undefined, options: { dataProviderName?: string } = {}): UseDictionaryResult {
  const codes = useMemo(() => (code ? [code] : []), [code])
  const lumi = useLumi()
  const client = useQueryClient()
  const locale = useLocale()
  const [result] = useQueries({ queries: codes.map(item => dictionaryQuery(lumi, client, item, locale, options.dataProviderName)) })
  const list = result?.data ?? EMPTY
  return useMemo(() => ({
    options: list,
    loading: Boolean(code) && (result?.isPending ?? true),
    error: result?.error ?? null,
    find: finder(list),
  }), [list, code, result?.isPending, result?.error])
}

/** Re-reads a dictionary everywhere it is shown, after its entries changed. */
export function useRefreshDictionary(): (code: string) => Promise<void> {
  const lumi = useLumi()
  const client = useQueryClient()
  return useCallback(code => invalidateResourceQueries(client, lumi, dictionaryResource(lumi, code)), [client, lumi])
}
