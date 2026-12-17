import { createHttpClient, createSseLiveProvider } from '@duxweb/lumi'
import { afterEach, expect, it, vi } from 'vitest'
import { shareLiveStream } from '../src/react/live-stream.js'

afterEach(() => vi.unstubAllGlobals())

it('keeps an ordinary stream when coordination is unavailable', () => {
  vi.stubGlobal('BroadcastChannel', undefined)
  const http = createHttpClient()
  expect(shareLiveStream(http, '/live')).toEqual({ http, url: '/live' })
})

it('relays events only to matching sessions and tenants and hands over a closed reader', async () => {
  const pending = new Map<string, Promise<void>>()
  const request = vi.fn(async (key: string, options: { signal: AbortSignal }, run: () => Promise<void>) => {
    const job = (pending.get(key) ?? Promise.resolve()).then(() => {
      if (!options.signal.aborted)
        return run()
    })
    pending.set(key, job)
    await job
  })
  vi.stubGlobal('navigator', { locks: { request } })
  const streams: ReadableStreamDefaultController<Uint8Array>[] = []
  vi.stubGlobal('fetch', vi.fn(async () => new Response(new ReadableStream<Uint8Array>({
    start: (controller) => { streams.push(controller) },
  }))))
  function open(session: string, tenant: string) {
    const http = createHttpClient({ headers: { Authorization: session }, getTenant: () => tenant })
    const provider = createSseLiveProvider(shareLiveStream(http, '/live'))
    const receive = vi.fn()
    const close = provider.subscribe({ channel: 'notices', onLiveEvent: receive })
    return { close, receive }
  }
  const tabs = [open('first', 'north')]
  try {
    await vi.waitFor(() => expect(streams).toHaveLength(1))
    tabs.push(open('first', 'north'), open('second', 'north'), open('first', 'south'))
    await vi.waitFor(() => {
      expect(request).toHaveBeenCalledTimes(4)
      expect(streams).toHaveLength(3)
    })
    const frame = new TextEncoder().encode('data: {"channel":"notices","type":"updated"}\n\n')
    streams[0]!.enqueue(frame)
    await vi.waitFor(() => expect(tabs[1]!.receive).toHaveBeenCalledOnce())
    expect(tabs.map(tab => tab.receive.mock.calls.length)).toEqual([1, 1, 0, 0])
    tabs[0]!.close()
    await vi.waitFor(() => expect(streams).toHaveLength(4))
    streams[3]!.enqueue(frame)
    await vi.waitFor(() => expect(tabs[1]!.receive).toHaveBeenCalledTimes(2))
  }
  finally {
    tabs.forEach(tab => tab.close())
    await Promise.all(pending.values())
  }
})
