// @vitest-environment jsdom
import type { DataProvider } from '@duxweb/lumi'
import type { Spec } from '@json-render/core'
import { createLumi } from '@duxweb/lumi'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { createMemoryRouter } from 'react-router'
import { expect, it, vi } from 'vitest'
import { createAdmin } from '../src/react/createAdmin.js'

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

it('stores a form response before its saved action switches to a one-time result', async () => {
  const create = vi.fn(async () => ({ data: { token: 'one-time-test-value' } }))
  const dataProvider = { getList: async () => ({ data: [], total: 0 }), getOne: async () => ({ data: {} }), create, update: create, deleteOne: create } as unknown as DataProvider
  const spec = {
    root: 'page',
    state: { created: false },
    elements: {
      page: { type: 'Page', props: {}, children: ['form', 'result'] },
      form: { type: 'FormPage', props: { resource: 'tokens', title: 'Create token', valuesPath: '/values', resultPath: '/result', initialValues: { name: '' } }, children: ['name'], visible: { $state: '/created', eq: false }, on: { saved: { action: 'setState', params: { statePath: '/created', value: true } } } },
      name: { type: 'FormField', props: { name: 'name', label: 'Name', value: { $bindState: '/values/name' } }, children: [] },
      result: { type: 'Textarea', props: { value: { $state: '/result/data/token' }, readonly: true }, children: [], visible: { $state: '/created' } },
    },
  } as unknown as Spec
  let router: ReturnType<typeof createMemoryRouter> | undefined
  const admin = createAdmin({ context: createLumi({ dataProvider }), manifest: { app: { id: 'one-time' }, routes: [{ path: '/', page: { spec } }] }, shell: ({ children }) => <main>{children}</main>, createRouter: routes => (router = createMemoryRouter(routes)) })
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  try {
    await act(async () => root.render(<admin.App />))
    await act(async () => {
      const input = container.querySelector('input')!
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'Client')
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await act(async () => {
      Array.from(container.querySelectorAll('button')).find(button => button.textContent === 'Save')!.click()
      await new Promise(resolve => setTimeout(resolve, 20))
    })
    expect(create).toHaveBeenCalledOnce()
    expect(container.querySelector('textarea')?.value).toBe('one-time-test-value')
    expect(Array.from(container.querySelectorAll('button')).some(button => button.textContent === 'Save')).toBe(false)
  }
  finally {
    await act(async () => root.unmount())
    router?.dispose()
    container.remove()
  }
})
