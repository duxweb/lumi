import type { QueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useLumi } from './lumi-context.js'
import { subscribeToProvider } from './subscribe.js'

// The locale each query client last fetched in.
const seen = new WeakMap<QueryClient, string>()

/** Session queries (`['lumi', 'auth' | 'access', …]`) describe the reader, not text. */
const SESSION_SCOPES = new Set(['auth', 'access'])

/**
 * Fetches data again when the reader switches language. Every request
 * carries the locale as `Accept-Language`, and a backend may answer with text
 * it already translated (a permission tree, a menu tree): cached answers are
 * marked stale and the mounted queries refetch, keeping what is on screen
 * until the new answer arrives. Needs an i18n provider with `subscribe`.
 */
export function useLocaleRefresh(client: QueryClient): void {
  const provider = useLumi().i18nProvider
  useEffect(() => {
    if (!provider)
      return
    // Nested providers share a client: the first to hear the change refreshes it once.
    const check = (): void => {
      const next = provider.getLocale()
      const previous = seen.get(client)
      seen.set(client, next)
      if (previous === undefined || previous === next)
        return
      void client.invalidateQueries({
        queryKey: ['lumi'],
        predicate: query => !SESSION_SCOPES.has(query.queryKey[1] as string),
      })
    }
    // A switch made while nothing was listening is caught on mount.
    check()
    return subscribeToProvider(provider, check)
  }, [client, provider])
}
