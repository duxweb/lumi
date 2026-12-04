// @vitest-environment jsdom
import type { DataProvider } from '@duxweb/lumi'
import { createHttpClient, createI18nProvider, createLumi, createSimpleDataProvider } from '@duxweb/lumi'
import { QueryClient } from '@tanstack/react-query'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LumiProvider, LumiServicesProvider, useCan, useList } from '../../src/react/index'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const titles: Record<string, string> = { 'en-US': 'Roles', 'zh-CN': '角色' }

async function settle(check: () => boolean): Promise<void> {
  for (let step = 0; step < 50 && !check(); step++) {
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 10))
    })
  }
  expect(check()).toBe(true)
}

function Tree(): React.ReactNode {
  const list = useList<{ id: number, title: string }>({ resource: 'permissions' })
  return <p data-fetching={list.isFetching || undefined}>{list.data?.data.map(row => row.title).join(',') ?? 'loading'}</p>
}

describe('locale refresh', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('fetches mounted data again in the new language and keeps the old rows meanwhile', async () => {
    const i18nProvider = createI18nProvider({ locale: 'en-US' })
    // The server translates by the locale header every request carries.
    const sent: string[] = []
    const http = createHttpClient({
      getLocale: () => i18nProvider.getLocale(),
      fetcher: (async (_url: string, init: RequestInit) => {
        const locale = (init.headers as Record<string, string>)['Accept-Language']!
        sent.push(locale)
        return new Response(JSON.stringify({ data: [{ id: 1, title: titles[locale] }], meta: { total: 1 } }), { status: 200, headers: { 'Content-Type': 'application/json' } })
      }) as typeof fetch,
    })
    const context = createLumi({ dataProvider: createSimpleDataProvider({ apiUrl: 'https://api.test', http }), i18nProvider })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    await act(async () => root.render(
      // Two providers on one client, as an Admin's pages are: the data is fetched once per switch.
      <LumiProvider context={context} registry={{}} queryClient={client}>
        <LumiProvider context={context} registry={{}} queryClient={client}>
          <Tree />
        </LumiProvider>
      </LumiProvider>,
    ))
    await settle(() => host.textContent === 'Roles')
    expect(sent).toEqual(['en-US'])

    await act(async () => i18nProvider.changeLocale('zh-CN'))
    // No flash of an empty state while the new answer is on its way.
    expect(host.textContent).not.toBe('loading')
    await settle(() => host.textContent === '角色')
    expect(sent).toEqual(['en-US', 'zh-CN'])

    // The same locale again asks for nothing.
    await act(async () => i18nProvider.changeLocale('zh-CN'))
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 20))
    })
    expect(sent).toEqual(['en-US', 'zh-CN'])
    await act(async () => root.unmount())
  })

  it('marks unmounted data stale and leaves the session checks alone', async () => {
    const i18nProvider = createI18nProvider({ locale: 'en-US' })
    const getList = vi.fn(async () => ({ data: [{ id: 1, title: titles[i18nProvider.getLocale()] }], total: 1 }))
    const can = vi.fn(async () => ({ can: true }))
    const context = createLumi({ dataProvider: { getList } as unknown as DataProvider, i18nProvider, accessProvider: { can } })
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
    function Gate(): React.ReactNode {
      return <i>{String(useCan({ resource: 'permissions', action: 'list' }).data?.can)}</i>
    }
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    const render = (showTree: boolean): Promise<void> => act(async () => root.render(
      <LumiServicesProvider context={context} queryClient={client}>
        <Gate />
        {showTree && <Tree />}
      </LumiServicesProvider>,
    ))
    await render(true)
    await settle(() => host.textContent === 'trueRoles')
    await render(false)
    await act(async () => i18nProvider.changeLocale('zh-CN'))
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 20))
    })
    // Nothing mounted reads the list, so nothing is requested yet.
    expect(getList).toHaveBeenCalledTimes(1)
    expect(can).toHaveBeenCalledTimes(1)
    // Coming back, the stale answer is replaced even though it never expires by time.
    await render(true)
    await settle(() => host.textContent === 'true角色')
    expect(getList).toHaveBeenCalledTimes(2)
    expect(can).toHaveBeenCalledTimes(1)
    await act(async () => root.unmount())
  })
})
