// @vitest-environment jsdom
import type { DataProvider, GetListParams } from '@duxweb/lumi'
import type { TableProps, TableSlots } from '@duxweb/lumi-ui'
import type { Spec } from '@json-render/core'
import { createLumi, LumiProvider } from '@duxweb/lumi'
import { createStateStore } from '@json-render/core'
import { Renderer } from '@json-render/react'
import { QueryClient } from '@tanstack/react-query'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { adminRegistry } from '../../src/react/index.js'

// Observe the actual table inputs, including fields that have no visible column.
let table: TableProps & TableSlots
vi.mock('@duxweb/lumi-ui', async (original) => {
  const ui = await original<typeof import('@duxweb/lumi-ui')>()
  return {
    ...ui,
    LumiTable: (props: TableProps & TableSlots) => {
      table = props
      return <ui.LumiTable {...props} />
    },
  }
})

async function settle(check: () => boolean): Promise<void> {
  for (let attempt = 0; attempt < 60 && !check(); attempt++) {
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 15))
    })
  }
  expect(check()).toBe(true)
}

it('keeps JSON list aggregates in sync across pages, filters and inline edits without replacing the summary slot', async () => {
  const store = createStateStore({ status: 'open', precision: 2 })
  const spec: Spec = {
    root: 'list',
    elements: {
      list: {
        type: 'ListPage',
        props: {
          resource: 'orders',
          statePath: '/list',
          pageSize: 10,
          search: false,
          filters: [{ field: 'status', operator: 'eq', value: { $state: '/status' } }],
          columns: [
            { field: 'id', label: '#' },
            { field: 'amount', kind: 'number', summary: 'sum', bold: true, precision: { $state: '/precision' } },
            { field: 'paid', kind: 'switch', label: 'Paid', editable: true },
          ],
          defaultAlign: 'right',
          hoverHighlight: { $state: '/highlight' },
          showSummary: true,
          summaryBold: true,
          summaryFixed: false,
          summaryLabel: 'Page total',
          showGrandSummary: true,
          grandSummaryLabel: 'All orders',
          grandSummary: { $state: '/override' },
          aggregate: { url: '/orders/stats', method: 'POST', totalKey: 'count' },
        },
        children: [],
        slots: { summary: ['band'] },
      },
      band: { type: 'Text', props: { text: 'Order overview' }, children: [] },
    },
  }
  let paid = false
  let release!: () => void
  const delayed = new Promise<void>((resolve) => {
    release = resolve
  })
  const getList = vi.fn(async ({ pagination, filters }: GetListParams) => {
    const page = pagination && pagination.page
    const open = filters?.[0]?.value === 'open'
    return { data: [{ id: page, amount: open ? 5 : 9, paid }], total: open ? 25 : 12 }
  })
  const custom = vi.fn(async () => ({ data: { amount: paid ? 55 : 50, count: 0, label: 'USD', missing: null, chart: [3, 7], other: {}, flag: false } }))
  const update = vi.fn(async () => {
    paid = true
    return { data: { paid } }
  })
  const context = createLumi({ dataProvider: { getList, custom, update } as unknown as DataProvider })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const amount = (summary: 'page' | 'grand') => host.querySelector(`tfoot tr[data-summary="${summary}"] td[data-field="amount"] [data-slot="table-summary-value"]`)?.textContent
  try {
    await act(async () => root.render(
      <LumiProvider context={context} registry={adminRegistry} store={store} queryClient={queryClient}>
        <Renderer spec={spec} registry={adminRegistry} />
      </LumiProvider>,
    ))
    await settle(() => table.grandSummary?.count === 25)
    const element = host.querySelector('table')!
    expect(element.hasAttribute('data-hover-highlight')).toBe(false)
    await act(async () => store.set('/highlight', true))
    expect(element.hasAttribute('data-hover-highlight')).toBe(true)
    await act(async () => store.set('/highlight', false))
    expect(element.hasAttribute('data-hover-highlight')).toBe(false)
    expect(getList).toHaveBeenCalledTimes(1)
    expect(table.grandSummary).toEqual({ amount: 50, count: 25, label: 'USD', missing: null })
    expect(amount('page')).toBe('5.00')
    expect(amount('grand')).toBe('50.00')
    expect(host.querySelector('.lumi-list-page__summary')?.textContent).toBe('Order overview')
    expect(table).toMatchObject({ defaultAlign: 'right', showSummary: true, summaryBold: true, summaryFixed: false, summaryLabel: 'Page total', showGrandSummary: true, grandSummaryLabel: 'All orders' })
    expect(table.columns[1]).toMatchObject({ kind: 'number', summary: 'sum', bold: true, precision: 2 })
    expect(custom).toHaveBeenCalledWith(expect.objectContaining({ url: '/orders/stats', method: 'POST', filters: getList.mock.calls[0]![0].filters }))

    await act(async () => host.querySelector<HTMLElement>('[aria-label="Page 2"]')!.click())
    await settle(() => table.rows[0]?.id === 2)
    expect(table.grandSummary?.count).toBe(25)
    expect(custom).toHaveBeenCalledTimes(1)

    const totals = custom.getMockImplementation()!
    custom.mockImplementationOnce(async () => {
      await delayed
      return totals()
    })
    await act(async () => store.set('/status', 'closed'))
    await settle(() => custom.mock.calls.length === 2 && table.grandSummary === undefined)
    expect(getList).toHaveBeenLastCalledWith(expect.objectContaining({ pagination: { page: 1, pageSize: 10 } }))
    expect(custom).toHaveBeenLastCalledWith(expect.objectContaining({ filters: [{ field: 'status', operator: 'eq', value: 'closed' }] }))
    expect(table.rows[0]).toMatchObject({ id: 2, amount: 5 })
    expect(host.querySelector('tfoot tr[data-summary="grand"]')).toBeNull()
    await act(async () => release())
    await settle(() => table.grandSummary?.count === 12)
    expect(table.rows[0]).toMatchObject({ id: 1, amount: 9 })
    expect(amount('page')).toBe('9.00')

    await act(async () => host.querySelector<HTMLElement>('[aria-label="Paid"]')!.click())
    await settle(() => table.grandSummary?.amount === 55)
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ resource: 'orders', id: 1, variables: { paid: true } }))
    expect(table.rows[0]?.paid).toBe(true)
    expect(amount('grand')).toBe('55.00')
    expect(custom).toHaveBeenCalledTimes(3)

    await act(async () => store.set('/override', { amount: 0, label: null }))
    expect(table.grandSummary).toEqual({ amount: 0, label: null })
    expect(amount('grand')).toBe('0.00')
    expect(host.querySelector('.lumi-list-page__summary')?.textContent).toBe('Order overview')
  }
  finally {
    release()
    await act(async () => root.unmount())
    queryClient.clear()
    host.remove()
  }
})
