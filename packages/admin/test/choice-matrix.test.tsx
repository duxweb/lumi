// @vitest-environment jsdom
import type { DataProvider, GetListParams } from '@duxweb/lumi'
import type { Spec } from '@json-render/core'
import type { ReactNode } from 'react'
import { createLumi, LumiProvider } from '@duxweb/lumi'
import { validateDocument } from '@duxweb/lumi/catalog'
import { createStateStore } from '@json-render/core'
import { Renderer } from '@json-render/react'
import { QueryClient } from '@tanstack/react-query'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { adminCatalog, adminRegistry, LumiChoiceMatrix } from '../src/react/index.js'

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const scenes = [
  { code: 'finance.withdrawal.approved', label: 'Withdrawal Approved', group: 'finance', group_label: 'Finance' },
  { code: 'subscription.expiring', label: 'Subscription Expiring', group: 'subscription', group_label: 'Subscription' },
]

const kinds = [
  { code: 'inbox', label: 'Inbox' },
  { code: 'email', label: 'Email' },
  { code: 'webhook', label: 'Webhook' },
]

function createProvider(calls: GetListParams[]): DataProvider {
  return {
    getList: async (params: GetListParams) => {
      calls.push(params)
      if (params.resource === 'send/scenes')
        return { data: scenes, total: scenes.length }
      if (params.resource === 'send/kinds')
        return { data: kinds, total: kinds.length }
      return { data: [], total: 0 }
    },
    getMany: async () => ({ data: [] }),
    getOne: async () => ({ data: {} }),
    create: async () => ({ data: {} }),
    update: async () => ({ data: {} }),
    deleteOne: async () => ({ data: {} }),
  } as unknown as DataProvider
}

const roots: Array<{ root: ReturnType<typeof createRoot>, host: HTMLElement }> = []

async function render(
  element: ReactNode,
  provider = createProvider([]),
  store?: ReturnType<typeof createStateStore>,
): Promise<HTMLElement> {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  roots.push({ root, host })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  await act(async () => {
    root.render(
      <LumiProvider context={createLumi({ dataProvider: provider })} registry={adminRegistry} store={store} queryClient={queryClient}>
        {element}
      </LumiProvider>,
    )
  })
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 30))
  })
  return host
}

afterEach(async () => {
  while (roots.length > 0) {
    const item = roots.pop()!
    await act(async () => item.root.unmount())
    item.host.remove()
  }
})

describe('choiceMatrix catalog component', () => {
  it('toggles cells and emits list valueFormat', async () => {
    const onChange = vi.fn()
    const host = await render(
      <LumiChoiceMatrix
        rows={[
          { key: 'r1', label: 'Withdrawal Approved', group: 'finance', groupLabel: 'Finance' },
        ]}
        columns={[
          { key: 'inbox', label: 'Inbox' },
          { key: 'email', label: 'Email' },
        ]}
        value={{ r1: ['inbox'] }}
        selectAll={false}
        onChange={onChange}
      />,
    )

    const checkboxes = [...host.querySelectorAll<HTMLButtonElement>('[role="checkbox"]')]
    expect(checkboxes).toHaveLength(2)
    await act(async () => {
      checkboxes[1]!.click()
    })

    expect(onChange).toHaveBeenCalledWith({ r1: ['inbox', 'email'] })
  })

  it('loads rowsSource and columnsSource in JSON Spec and updates bound state', async () => {
    const calls: GetListParams[] = []
    const store = createStateStore({
      values: {
        matrix: {
          'finance.withdrawal.approved': ['inbox'],
          'subscription.expiring': [],
        },
      },
    })
    const spec: Spec = {
      root: 'matrix',
      elements: {
        matrix: {
          type: 'ChoiceMatrix',
          props: {
            rowsSource: { resource: 'send/scenes', keyField: 'code', labelField: 'label', groupField: 'group', groupLabelField: 'group_label' },
            columnsSource: { resource: 'send/kinds', keyField: 'code', labelField: 'label' },
            value: { $bindState: '/values/matrix' },
            selectAll: false,
          },
        },
      },
    }

    const host = await render(<Renderer spec={spec} registry={adminRegistry} />, createProvider(calls), store)
    expect(host.textContent).toContain('Withdrawal Approved')
    expect(host.textContent).toContain('Webhook')

    const checkboxes = [...host.querySelectorAll<HTMLButtonElement>('[role="checkbox"]')]
    expect(checkboxes).toHaveLength(6)
    await act(async () => {
      checkboxes[2]!.click() // finance.withdrawal.approved x webhook
    })

    expect(store.get('/values/matrix')).toEqual({
      'finance.withdrawal.approved': ['inbox', 'webhook'],
      'subscription.expiring': [],
    })
  })

  it('validates ChoiceMatrix in adminCatalog', () => {
    const result = validateDocument({
      root: 'matrix',
      elements: {
        matrix: {
          type: 'ChoiceMatrix',
          props: {
            rowsSource: { resource: 'send/scenes', keyField: 'code' },
            columnsSource: { resource: 'send/kinds', keyField: 'code' },
            value: { $bindState: '/values/matrix' },
            variant: 'embedded',
            searchable: true,
            collapsible: true,
            showSummary: true,
          },
        },
      },
    }, adminCatalog)
    expect(result.valid).toBe(true)
  })

  it('shows indeterminate state on row and column select-all checkboxes when partially selected', async () => {
    const host = await render(
      <LumiChoiceMatrix
        rows={[
          { key: 'r1', label: 'Row 1', group: 'g1', groupLabel: 'Group 1' },
          { key: 'r2', label: 'Row 2', group: 'g1', groupLabel: 'Group 1' },
        ]}
        columns={[
          { key: 'c1', label: 'Col 1' },
          { key: 'c2', label: 'Col 2' },
        ]}
        value={{ r1: ['c1'], r2: [] }}
      />,
    )

    const col1SelectAll = host.querySelector<HTMLButtonElement>('[role="checkbox"][aria-label="Col 1"]')
    const row1SelectAll = host.querySelector<HTMLButtonElement>('[role="checkbox"][aria-label="Row 1"]')
    const col2SelectAll = host.querySelector<HTMLButtonElement>('[role="checkbox"][aria-label="Col 2"]')
    expect(col1SelectAll?.getAttribute('data-state')).toBe('indeterminate')
    expect(row1SelectAll?.getAttribute('data-state')).toBe('indeterminate')
    expect(col2SelectAll?.getAttribute('data-state')).toBe('unchecked')
  })

  it('supports collapsible groups and searchable filtering while preserving hidden selections', async () => {
    const onChange = vi.fn()
    const host = await render(
      <LumiChoiceMatrix
        rows={[
          { key: 'r1', label: 'Withdrawal Approved', group: 'finance', groupLabel: 'Finance' },
          { key: 'r2', label: 'Subscription Expiring', group: 'sub', groupLabel: 'Subscription' },
        ]}
        columns={[
          { key: 'inbox', label: 'Inbox' },
        ]}
        value={{ r1: ['inbox'], r2: [] }}
        selectAll={false}
        searchable
        collapsible
        onChange={onChange}
      />,
    )

    // Collapse Finance group
    const toggleBtn = [...host.querySelectorAll<HTMLButtonElement>('.lumi-choice-matrix__group-toggle')][0]!
    await act(async () => {
      toggleBtn.click()
    })
    expect(host.textContent).not.toContain('Withdrawal Approved')
    expect(host.textContent).toContain('Subscription Expiring')

    // Search for "Subscription" and toggle its checkbox; r1 must remain selected
    const input = host.querySelector<HTMLInputElement>('input')!
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      setter?.call(input, 'Subscription')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    const cell = host.querySelector<HTMLButtonElement>('[role="checkbox"][aria-label="Subscription Expiring - Inbox"]')!
    await act(async () => {
      cell.click()
    })
    expect(onChange).toHaveBeenCalledWith({
      r1: ['inbox'],
      r2: ['inbox'],
    })
  })

  it('renders slots.rowActions and writes clicked row to activeRow', async () => {
    const calls: GetListParams[] = []
    const store = createStateStore({
      matrix: { row: {} },
      values: { matrix: {} },
    })
    const spec: Spec = {
      root: 'matrix',
      elements: {
        matrix: {
          type: 'ChoiceMatrix',
          props: {
            rowsSource: { resource: 'send/scenes', keyField: 'code', labelField: 'label', groupField: 'group', groupLabelField: 'group_label' },
            columnsSource: { resource: 'send/kinds', keyField: 'code', labelField: 'label' },
            value: { $bindState: '/values/matrix' },
            activeRow: { $bindState: '/matrix/row' },
            statusHeader: 'Template',
            actionsHeader: 'Actions',
            selectAll: false,
          },
          slots: {
            rowStatus: ['statusBadge'],
            rowActions: ['tplBtn'],
          },
          children: [],
        },
        statusBadge: {
          type: 'Badge',
          props: { label: 'Default', tone: 'neutral', appearance: 'soft' },
          children: [],
        },
        tplBtn: {
          type: 'Button',
          props: { label: 'Template', size: 'sm', appearance: 'ghost' },
          children: [],
        },
      },
    }

    const host = await render(<Renderer spec={spec} registry={adminRegistry} />, createProvider(calls), store)
    expect(host.querySelectorAll('.lumi-choice-matrix__status-cell')).toHaveLength(2)
    const buttons = [...host.querySelectorAll<HTMLButtonElement>('.lumi-choice-matrix__actions-cell button')]
    expect(buttons).toHaveLength(2)
    await act(async () => {
      buttons[0]!.click()
    })
    expect(store.get('/matrix/row')).toMatchObject({
      key: 'finance.withdrawal.approved',
      code: 'finance.withdrawal.approved',
      label: 'Withdrawal Approved',
    })
  })

  it('filters Tabs by visibleValues and hides single bar when hideSingleBar is set', async () => {
    const store = createStateStore({ kinds: ['sms'] })
    const spec: Spec = {
      root: 'tabs',
      elements: {
        tabs: {
          type: 'Tabs',
          props: {
            visibleValues: { $state: '/kinds' },
            hideSingleBar: true,
            items: [
              { value: 'default', label: 'Default' },
              { value: 'sms', label: 'SMS' },
              { value: 'email', label: 'Email' },
            ],
          },
          children: ['pDefault', 'pSms', 'pEmail'],
        },
        pDefault: { type: 'Text', props: { text: 'DEFAULT_PANEL' }, children: [] },
        pSms: { type: 'Text', props: { text: 'SMS_PANEL' }, children: [] },
        pEmail: { type: 'Text', props: { text: 'EMAIL_PANEL' }, children: [] },
      },
    }
    const host = await render(<Renderer spec={spec} registry={adminRegistry} />, createProvider([]), store)
    expect(host.querySelector('[role="tablist"]')).toBeNull()
    expect(host.textContent).toContain('SMS_PANEL')
    expect(host.textContent).not.toContain('DEFAULT_PANEL')
  })
})
