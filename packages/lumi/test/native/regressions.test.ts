import { describe, expect, it, vi } from 'vitest'
import { createJsonLoader, getCachedDateTimeFormat, getCachedNumberFormat, getCachedRelativeTimeFormat, parseAgentStream } from '../../src/index.js'

describe('lumi core regressions', () => {
  it('parseAgentStream exits immediately when signal is already aborted', async () => {
    let reads = 0
    let canceled = false
    const stream = new ReadableStream<Uint8Array>({
      pull() {
        reads += 1
      },
      cancel() {
        canceled = true
      },
    })
    const controller = new AbortController()
    controller.abort()

    const chunks: unknown[] = []
    for await (const chunk of parseAgentStream(stream, controller.signal))
      chunks.push(chunk)

    expect(chunks).toEqual([])
    expect(reads).toBe(0)
    expect(canceled).toBe(true)
  })

  it('createJsonLoader caps cache size to maxEntries and evicts stale ETag entries past grace window', async () => {
    vi.useFakeTimers()
    try {
      const fetcher = vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input)
        return new Response(JSON.stringify({ url }), {
          status: 200,
          headers: { 'content-type': 'application/json', 'etag': `etag-${url}` },
        })
      })
      const loader = createJsonLoader<{ url: string }>(
        () => ({ valid: true, issues: [] }),
        { fetcher: fetcher as unknown as typeof fetch, cacheTime: 1000, maxEntries: 2, staleEtagGraceMs: 5000 },
      )

      await loader.load('/a.json')
      await loader.load('/b.json')
      await loader.load('/c.json')

      // maxEntries=2 evicted /a.json, kept /b.json and /c.json.
      expect(loader.peek('/a.json')).toBeUndefined()
      expect(loader.peek('/b.json')).toEqual({ url: '/b.json' })
      expect(loader.peek('/c.json')).toEqual({ url: '/c.json' })

      // Advance past cacheTime (1000ms) + staleEtagGraceMs (5000ms).
      vi.advanceTimersByTime(7000)
      await loader.load('/d.json')

      // Stale ETag entries /b.json and /c.json should be evicted on write.
      expect(loader.peek('/b.json')).toBeUndefined()
      expect(loader.peek('/c.json')).toBeUndefined()
      expect(loader.peek('/d.json')).toEqual({ url: '/d.json' })
    }
    finally {
      vi.useRealTimers()
    }
  })

  it('caches Intl formatters across calls with equivalent options', () => {
    const n1 = getCachedNumberFormat('en-US', { style: 'currency', currency: 'USD' })
    const n2 = getCachedNumberFormat('en-US', { currency: 'USD', style: 'currency' })
    expect(n1).toBe(n2)

    const d1 = getCachedDateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' })
    const d2 = getCachedDateTimeFormat('en-US', { timeStyle: 'short', dateStyle: 'medium' })
    expect(d1).toBe(d2)

    const r1 = getCachedRelativeTimeFormat('en-US', { numeric: 'auto' })
    const r2 = getCachedRelativeTimeFormat('en-US', { numeric: 'auto' })
    expect(r1).toBe(r2)
  })
})
