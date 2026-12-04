import type { QueryClient } from '@tanstack/react-query'
import type { CanCheck, CanTarget } from '../core/can-directive.js'
import type { CanParams, CanResponse, LumiContext } from '../core/index.js'
import { useQueryClient } from '@tanstack/react-query'
import { useCallback, useSyncExternalStore } from 'react'
import { canParams } from '../core/can-directive.js'
import { normalizeResource } from '../core/path.js'
import { useLumi } from './lumi-context.js'

/** One cache entry per check, shared by `useCan`, `CanAccess` and `$can`. */
export function canQuery(lumi: Pick<LumiContext, 'accessProvider'>, params: CanParams): { queryKey: readonly unknown[], queryFn: () => Promise<CanResponse> } {
  const normalized = { ...params, resource: normalizeResource(params.resource) }
  return {
    queryKey: ['lumi', 'access', normalized],
    queryFn: async () => lumi.accessProvider?.can(normalized) ?? { can: true },
  }
}

/** What the access cache holds, as one string: it changes when an answer arrives or the session resets. */
function accessSnapshot(client: QueryClient): string {
  return client.getQueryCache().findAll({ queryKey: ['lumi', 'access'] }).map(query => `${query.queryHash}=${(query.state.data as CanResponse | undefined)?.can ?? ''}`).join('|')
}

/**
 * Answers permission checks at once from the access cache. An unknown check
 * is false and asks the access provider; the caller renders again when the
 * answer arrives. The Lumi provider binds `$can` to it, before its own
 * query-client provider exists, hence the explicit arguments.
 */
export function useAccessCheck(lumi: Pick<LumiContext, 'accessProvider'>, client: QueryClient): CanCheck {
  const subscribe = useCallback((listener: () => void) => client.getQueryCache().subscribe((event) => {
    const key = event.query.queryKey
    if (key[0] === 'lumi' && key[1] === 'access')
      listener()
  }), [client])
  const snapshot = useSyncExternalStore(subscribe, () => accessSnapshot(client), () => '')
  return useCallback((params) => {
    if (!lumi.accessProvider)
      return true
    const query = canQuery(lumi, params)
    const unknown = (): boolean => {
      const state = client.getQueryState<CanResponse>(query.queryKey)
      // A refused request is not asked again on every render; a session reset clears it.
      return state?.data === undefined && state?.fetchStatus !== 'fetching' && state?.status !== 'error'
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
