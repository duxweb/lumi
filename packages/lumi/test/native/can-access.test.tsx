// @vitest-environment jsdom
import type { Spec } from '@json-render/core'
import { createLumi } from '@duxweb/lumi'
import { createStateStore } from '@json-render/core'
import { defineRegistry, Renderer } from '@json-render/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as canDirective from '../../src/core/can-directive'
import { canQuery, useAccessCheck } from '../../src/react/access'
import { LumiCanAccess, lumiCatalog, LumiProvider, lumiRegistry, useSpecAccess } from '../../src/react/index'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const can = vi.fn(async ({ action }: { action: string }) => action === 'delete' ? { can: false, reason: 'Managers only' } : { can: true })
const context = createLumi({ dataProvider: { getList: async () => ({ data: [], total: 0 }) } as never, accessProvider: { can } })

async function mount(node: React.ReactNode): Promise<HTMLElement> {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  await act(async () => root.render(node))
  await act(async () => {
    await vi.waitFor(() => expect(can).toHaveBeenCalled())
    await new Promise(resolve => setTimeout(resolve, 0))
  })
  return host
}

describe('canAccess', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    can.mockClear()
  })

  it('shows children when allowed and the fallback when refused', async () => {
    const host = await mount(
      <LumiProvider context={context} registry={{}}>
        <LumiCanAccess resource="orders" action="edit"><button type="button">Edit</button></LumiCanAccess>
        <LumiCanAccess resource="orders" action="delete" fallback={<span>No access</span>}><button type="button">Delete</button></LumiCanAccess>
      </LumiProvider>,
    )
    expect(host.textContent).toBe('EditNo access')
  })

  it('renders the fallback slot in JSON and writes the result for other elements to bind', async () => {
    // A plain text element stands in for any UI component bound to the result.
    const { registry: text } = defineRegistry(lumiCatalog as never, { components: { Text: ({ props }: { props: { text?: unknown } }) => <i>{String(props.text)}</i> } } as never)
    const spec = {
      root: 'gate',
      elements: {
        gate: { type: 'CanAccess', props: { resource: 'orders', action: 'delete', resultPath: '/access/delete' }, children: ['remove'], slots: { fallback: ['locked'] } },
        remove: { type: 'Text', props: { text: 'Delete' }, children: [] },
        locked: { type: 'Text', props: { text: 'Locked' }, children: [] },
      },
    } as unknown as Spec
    const store = createStateStore({})
    const host = await mount(
      <LumiProvider context={context} registry={{ ...lumiRegistry, ...text }} store={store}>
        <Renderer spec={spec} registry={{ ...lumiRegistry, ...text }} />
      </LumiProvider>,
    )
    expect(host.textContent).toBe('Locked')
    expect(store.get('/access/delete')).toEqual({ can: false, loading: false, reason: 'Managers only' })
  })

  it('scopes useSpecAccess so unrelated access queries do not rebuild the resolved spec', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const spec = {
      root: 'page',
      elements: {
        page: { type: 'Box', props: {}, children: ['edit'] },
        edit: { type: 'Box', props: {}, visible: { $can: 'orders.edit' } },
      },
    } as unknown as Spec

    const resolveSpy = vi.spyOn(canDirective, 'resolveSpecAccess')
    let renders = 0
    let latestSpec: Spec | undefined
    function Probe(): null {
      renders += 1
      latestSpec = useSpecAccess(spec)
      return null
    }

    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    try {
      await act(async () => {
        root.render(
          <LumiProvider context={context} queryClient={queryClient} registry={{}}>
            <Probe />
          </LumiProvider>,
        )
      })
      await act(async () => {
        await vi.waitFor(() => expect(latestSpec?.elements.edit?.visible).toBe(true))
        await new Promise(resolve => setTimeout(resolve, 0))
      })

      const rendersAfterOwn = renders
      const resolvesAfterOwn = resolveSpy.mock.calls.length
      const resolvedRef = latestSpec

      // Settle an unrelated access query in the same QueryClient.
      await act(async () => {
        await queryClient.fetchQuery(canQuery(context, { resource: 'users', action: 'delete' }))
        queryClient.setQueryData(canQuery(context, { resource: 'reports', action: 'export' }).queryKey, { can: true })
        await new Promise(resolve => setTimeout(resolve, 0))
      })

      expect(renders).toBe(rendersAfterOwn)
      expect(resolveSpy).toHaveBeenCalledTimes(resolvesAfterOwn)
      expect(latestSpec).toBe(resolvedRef)

      // Updating the referenced permission still rebuilds the resolved spec.
      await act(async () => {
        queryClient.setQueryData(canQuery(context, { resource: 'orders', action: 'edit' }).queryKey, { can: false })
        await new Promise(resolve => setTimeout(resolve, 0))
      })

      expect(renders).toBe(rendersAfterOwn + 1)
      expect(resolveSpy).toHaveBeenCalledTimes(resolvesAfterOwn + 1)
      expect(latestSpec?.elements.edit?.visible).toBe(false)
    }
    finally {
      await act(async () => root.unmount())
      resolveSpy.mockRestore()
    }
  })

  it('sets gcTime: Infinity on canQuery and refetches in background on invalidateQueries without flickering', async () => {
    let allow = true
    let resolveNext: ((res: { can: boolean }) => void) | undefined
    const can = vi.fn(async () => {
      if (can.mock.calls.length === 1)
        return { can: allow }
      return new Promise<{ can: boolean }>((resolve) => {
        resolveNext = resolve
      })
    })
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const context = createLumi({
      dataProvider: { getList: vi.fn(), getOne: vi.fn(), create: vi.fn(), update: vi.fn(), deleteOne: vi.fn() },
      accessProvider: { can },
    })

    expect(canQuery(context, { resource: 'orders', action: 'edit' }).gcTime).toBe(Number.POSITIVE_INFINITY)

    const seenValues: boolean[] = []
    function Probe(): null {
      const check = useAccessCheck(context, queryClient, [{ resource: 'orders', action: 'edit' }])
      seenValues.push(check({ resource: 'orders', action: 'edit' }))
      return null
    }

    const host = document.createElement('div')
    const root = createRoot(host)
    try {
      await act(async () => {
        root.render(<QueryClientProvider client={queryClient}><Probe /></QueryClientProvider>)
      })
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 0))
      })
      expect(seenValues.at(-1)).toBe(true)
      expect(can).toHaveBeenCalledTimes(1)

      // Invalidate the query: must keep returning true during background refetch (no flicker) and trigger refetch.
      allow = false
      const beforeInvalidateLen = seenValues.length
      await act(async () => {
        await queryClient.invalidateQueries({ queryKey: ['lumi', 'access'] })
        await new Promise(resolve => setTimeout(resolve, 0))
      })
      expect(can).toHaveBeenCalledTimes(2)
      expect(seenValues.slice(beforeInvalidateLen).every(v => v === true)).toBe(true)

      await act(async () => {
        resolveNext?.({ can: false })
        await new Promise(resolve => setTimeout(resolve, 0))
      })
      expect(seenValues.at(-1)).toBe(false)
    }
    finally {
      await act(async () => root.unmount())
    }
  })
})
