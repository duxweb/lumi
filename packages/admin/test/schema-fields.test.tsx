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
import { adminCatalog, adminRegistry, LumiSchemaFields } from '../src/react/index.js'

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const drivers = [
  {
    name: 'stripe',
    kind: 'pay',
    label: 'Stripe',
    description: 'Stripe checkout driver',
    fields: [
      { key: 'secret_key', label: 'Secret Key', type: 'password', required: true },
      { key: 'currency', label: 'Currency', type: 'string', default: 'usd' },
      { key: 'sandbox', label: 'Sandbox', type: 'boolean', default: true },
    ],
  },
  {
    name: 'paypal',
    kind: 'pay',
    label: 'PayPal',
    description: 'PayPal checkout driver',
    fields: [
      { key: 'client_id', label: 'Client ID', type: 'string', required: true },
      { key: 'mode', label: 'Mode', type: 'select', default: 'live', options: [{ value: 'live', label: 'Live' }, { value: 'sandbox', label: 'Sandbox' }] },
    ],
  },
  {
    name: 'aliyun',
    kind: 'sms',
    label: 'Aliyun SMS',
    description: 'Aliyun SMS driver',
    fields: [
      { key: 'access_key', label: 'Access Key', type: 'string', required: true },
    ],
  },
  {
    name: 'smtp',
    kind: 'email',
    label: 'SMTP',
    description: 'SMTP email driver',
    fields: [
      { key: 'host', label: 'SMTP Host', type: 'string', required: true },
      { key: 'port', label: 'Port', type: 'number', default: 587 },
    ],
  },
]

function createProvider(listCalls: GetListParams[]): DataProvider {
  return {
    getList: async (params: GetListParams) => {
      listCalls.push(params)
      const kindFilter = params.filters?.find(filter => filter.field === 'kind')
      const data = kindFilter
        ? drivers.filter(row => row.kind === kindFilter.value)
        : drivers
      return { data, total: data.length }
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

describe('schemaFields catalog component', () => {
  it('hides stored values, supports explicit clearing and compares conditions against defaults', async () => {
    const onChange = vi.fn()
    const host = await render(
      <LumiSchemaFields
        fields={[
          { key: 'enabled', type: 'boolean', default: false },
          { key: 'private', type: 'textarea', sensitive: true, visibleWhen: { enabled: false } },
          { key: 'hidden', type: 'password', visibleWhen: { enabled: true } },
        ]}
        value={{ private: '[REDACTED]' }}
        onChange={onChange}
      />,
    )
    const input = host.querySelector('textarea')!
    expect(input.value).toBe('')
    expect(input.placeholder).toContain('Configured')
    expect(host.querySelector('input[type="password"]')).toBeNull()
    const clear = [...host.querySelectorAll('button')].find(button => button.textContent?.includes('Clear saved value'))
    await act(async () => clear!.click())
    expect(onChange).toHaveBeenCalledWith({ enabled: false, private: null })
  })

  it('renders static fields and emits JSON string when valueFormat is json', async () => {
    const onChange = vi.fn()
    const host = await render(
      <LumiSchemaFields
        fields={[
          { key: 'api_key', label: 'API Key', type: 'password', required: true },
          { key: 'timeout', label: 'Timeout', type: 'number', default: 30 },
          { key: 'enabled', label: 'Enabled', type: 'boolean', default: true },
        ]}
        value="{}"
        valueFormat="json"
        onChange={onChange}
      />,
    )

    const input = host.querySelector('input[type="password"]') as HTMLInputElement | null
    expect(input).not.toBeNull()

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
      setter.call(input!, 'sk_live_123')
      input!.dispatchEvent(new Event('input', { bubbles: true }))
    })

    expect(onChange).toHaveBeenCalled()
    const last = onChange.mock.calls.at(-1)![0]
    expect(typeof last).toBe('string')
    const parsed = JSON.parse(last as string)
    expect(parsed.api_key).toBe('sk_live_123')
    expect(parsed.timeout).toBe(30)
    expect(parsed.enabled).toBe(true)
  })

  it('preserves existing loaded values without calling onChange and resets stale keys when switching match', async () => {
    const onChange = vi.fn()
    const listCalls: GetListParams[] = []
    const provider = createProvider(listCalls)
    const store = createStateStore({
      values: {
        driver: 'stripe',
        config_raw: JSON.stringify({ secret_key: 'sk_existing', currency: 'eur', sandbox: false }),
      },
    })

    const spec: Spec = {
      root: 'schema',
      elements: {
        schema: {
          type: 'SchemaFields',
          props: {
            source: { resource: 'finance/drivers', keyField: 'name' },
            match: { $state: '/values/driver' },
            value: { $bindState: '/values/config_raw' },
            valueFormat: 'json',
          },
        },
      },
    }

    const host = await render(
      <Renderer spec={spec} registry={adminRegistry} />,
      provider,
      store,
    )

    expect(listCalls.length).toBeGreaterThan(0)
    expect(host.textContent).toContain('Stripe checkout driver')
    const secretInput = host.querySelector('input[type="password"]') as HTMLInputElement
    expect(secretInput.value).toBe('sk_existing')
    expect(onChange).not.toHaveBeenCalled()

    // Switch driver to paypal -> stale stripe keys should reset to paypal defaults
    await act(async () => {
      store.set('/values/driver', 'paypal')
    })
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 20))
    })

    expect(host.textContent).toContain('PayPal checkout driver')
    const nextConfig = JSON.parse(String(store.get('/values/config_raw')))
    expect(nextConfig).toEqual({ mode: 'live' })
    expect(nextConfig.secret_key).toBeUndefined()
  })

  it('filters remote source with dependsOn pointers', async () => {
    const listCalls: GetListParams[] = []
    const provider = createProvider(listCalls)
    const store = createStateStore({
      values: {
        kind: 'email',
        driver: 'smtp',
        config_raw: '',
      },
    })

    const spec: Spec = {
      root: 'schema',
      elements: {
        schema: {
          type: 'SchemaFields',
          props: {
            source: {
              resource: 'send/drivers',
              keyField: 'name',
              dependsOn: { kind: '/values/kind' },
            },
            match: { $state: '/values/driver' },
            value: { $bindState: '/values/config_raw' },
            valueFormat: 'json',
          },
        },
      },
    }

    const host = await render(
      <Renderer spec={spec} registry={adminRegistry} />,
      provider,
      store,
    )

    expect(listCalls.some(call => call.filters?.some(f => f.field === 'kind' && f.value === 'email'))).toBe(true)
    expect(host.textContent).toContain('SMTP Host')
    expect(JSON.parse(String(store.get('/values/config_raw')))).toEqual({ port: 587 })
  })

  it('validates SchemaFields in adminCatalog', () => {
    const result = validateDocument({
      root: 'schema',
      elements: {
        schema: {
          type: 'SchemaFields',
          props: {
            source: { resource: 'finance/drivers', keyField: 'name' },
            match: { $state: '/values/driver' },
            value: { $bindState: '/values/config_raw' },
            valueFormat: 'json',
            columns: 2,
          },
        },
      },
    }, adminCatalog)
    expect(result.valid).toBe(true)
  })
})
