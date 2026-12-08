import type { QueryClient } from '@tanstack/react-query'
import type { CanCheck, CanTarget } from '../core/can-directive.js'
import type { CanParams, CanResponse, LumiContext } from '../core/index.js'
import { hashKey, useQueryClient } from '@tanstack/react-query'
import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { canParams } from '../core/can-directive.js'
import { normalizeResource } from '../core/path.js'
import { useLumi } from './lumi-context.js'

function canQueryKey(params: CanParams): readonly unknown[] {
  return ['lumi', 'access', { ...params, resource: normalizeResource(params.resource) }]
}

/** One cache entry per check, shared by `useCan`, `CanAccess` and `$can`. */
export function canQuery(lumi: Pick<LumiContext, 'accessProvider'>, params: CanParams): { queryKey: readonly unknown[], queryFn: () => Promise<CanResponse>, gcTime: number } {
  const normalized = { ...params, resource: normalizeResource(params.resource) }
  return {
    queryKey: ['lumi', 'access', normalized],
    queryFn: async () => lumi.accessProvider?.can(normalized) ?? { can: true },
    gcTime: Number.POSITIVE_INFINITY,
  }
}

/** What the access cache holds, as one string: it changes when an answer arrives, is invalidated, or the session resets. */
function accessSnapshot(client: QueryClient): string {
  return client.getQueryCache().findAll({ queryKey: ['lumi', 'access'] }).filter(query => query.state.data !== undefined || (query.state.isInvalidated && query.state.status !== 'error')).map(query => `${query.queryHash}=${(query.state.data as CanResponse | undefined)?.can ?? ''}${query.state.isInvalidated && query.state.status !== 'error' ? '!' : ''}`).join('|')
}

interface ScopedAccessQuery {
  queryKey: readonly unknown[]
  queryHash: string
}

/**
 * Answers permission checks at once from the access cache. An unknown check
 * is false and asks the access provider; the caller renders again when the
 * answer arrives. When `scope` is supplied, only changes to those specific
 * permission queries trigger a re-render.
 */
export function useAccessCheck(lumi: Pick<LumiContext, 'accessProvider'>, client: QueryClient, scope?: readonly CanParams[]): CanCheck {
  const scoped = useMemo<{ queries: ScopedAccessQuery[], hashes: ReadonlySet<string> } | undefined>(() => {
    if (!scope)
      return undefined
    const seen = new Set<string>()
    const queries: ScopedAccessQuery[] = []
    for (const params of scope) {
      const queryKey = canQueryKey(params)
      const queryHash = hashKey(queryKey)
      if (!seen.has(queryHash)) {
        seen.add(queryHash)
        queries.push({ queryKey, queryHash })
      }
    }
    return { queries, hashes: seen }
  }, [scope])

  const subscribe = useCallback((listener: () => void) => {
    if (scoped && scoped.queries.length === 0)
      return () => {}
    return client.getQueryCache().subscribe((event) => {
      if (scoped) {
        if (scoped.hashes.has(event.query.queryHash))
          listener()
        return
      }
      const key = event.query.queryKey
      if (key[0] === 'lumi' && key[1] === 'access')
        listener()
    })
  }, [client, scoped])

  const getSnapshot = useCallback((): string => {
    if (!scoped)
      return accessSnapshot(client)
    if (scoped.queries.length === 0)
      return ''
    return scoped.queries
      .map((query) => {
        const state = client.getQueryState<CanResponse>(query.queryKey)
        return `${query.queryHash}=${state?.data?.can ?? ''}${state?.isInvalidated && state.status !== 'error' ? '!' : ''}`
      })
      .join('|')
  }, [client, scoped])

  const snapshot = useSyncExternalStore(subscribe, getSnapshot, () => '')
  return useCallback((params) => {
    if (!lumi.accessProvider)
      return true
    const query = canQuery(lumi, params)
    const unknown = (): boolean => {
      const state = client.getQueryState<CanResponse>(query.queryKey)
      // A refused request is not asked again on every render; a session reset clears it.
      if (state?.fetchStatus === 'fetching' || state?.status === 'error')
        return false
      if (state?.isInvalidated)
        return true
      return state?.data === undefined
    }
    // The cache tells its listeners at once, and this runs while a component
    // renders: the request starts after the render instead.
    if (unknown()) {
      queueMicrotask(() => {
        if (unknown())
          void client.fetchQuery(query).catch(() => undefined)
      })
    }
    return client.getQueryState<CanResponse>(query.queryKey)?.data?.can === true
    // The snapshot is the reason to renew: the cache is read live.
  }, [lumi, client, snapshot])
}

/**
 * `can('system.role.delete')` or `can({ resource, action })`: whether the
 * reader may, answered at once like `$can` in a page. It is false until the
 * access provider has answered, and the component renders again when it has.
 */
export function useAccess(): (permission: CanTarget | CanParams) => boolean {
  const check = useAccessCheck(useLumi(), useQueryClient())
  return useCallback(permission => check(canParams(permission)), [check])
}
