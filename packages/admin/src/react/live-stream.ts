import type { HttpClient, SseLiveProviderOptions } from '@duxweb/lumi'

async function streamKey(url: string, headers: HeadersInit | undefined): Promise<string | undefined> {
  const signed = new Headers(headers)
  if (!signed.has('Authorization'))
    return undefined
  const input = new TextEncoder().encode(JSON.stringify([url, [...signed]]))
  const digest = await crypto.subtle.digest('SHA-256', input)
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('')
}

/** Hold one network reader per signed stream. Closing its tab hands the lock to the next reader. */
export function shareLiveStream(http: HttpClient, url: string): SseLiveProviderOptions {
  if (!globalThis.navigator?.locks || !globalThis.crypto?.subtle || typeof BroadcastChannel === 'undefined')
    return { http, url }

  // Check the actual signed request too. Waiting for the lock or renewing
  // after a 401 can replace the session. A mismatch rejoins on the next retry.
  const scopes = new WeakMap<AbortSignal, string>()
  const client = http.extend({
    fetcher: async (input, init) => {
      const expected = init?.signal && scopes.get(init.signal)
      if (expected && expected !== await streamKey(String(input), init?.headers))
        throw new Error('The live session changed')
      return fetch(input, init)
    },
  })
  const coordinate: SseLiveProviderOptions['coordinate'] = async (signal, receive, listen) => {
    const prepared = await http.prepare({ method: 'GET', url: http.url(url), headers: { Accept: 'text/event-stream' } })
    const key = await streamKey(prepared.url, prepared.headers)
    signal.throwIfAborted()
    if (!key)
      return listen(receive)

    // Lock names are enumerable. Keep the channel name separate and never
    // put credentials in either name or in the messages sent to other tabs.
    let bus: BroadcastChannel
    try {
      bus = new BroadcastChannel(`lumi:events:${key.slice(32)}`)
    }
    catch {
      return listen(receive)
    }
    bus.onmessage = ({ data }) => {
      if (!signal.aborted && typeof data?.channel === 'string' && typeof data.type === 'string')
        receive(data)
    }
    let acquired = false
    try {
      await navigator.locks.request(`lumi:live:${key.slice(0, 32)}`, { signal }, async () => {
        acquired = true
        signal.throwIfAborted()
        scopes.set(signal, key)
        await listen((event) => {
          if (!signal.aborted) {
            bus.postMessage(event)
            receive(event)
          }
        })
      })
    }
    catch (error) {
      if (acquired || signal.aborted)
        throw error
      bus.close()
      await listen(receive)
    }
    finally {
      bus.close()
    }
  }
  return { http: client, url, coordinate }
}
