// @vitest-environment jsdom
import type { DataProvider } from '@duxweb/lumi'
import type { Spec } from '@json-render/core'
import { createLumi } from '@duxweb/lumi'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { createMemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createAdmin } from '../src/react/createAdmin.js'

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const cleanups: Array<() => Promise<void>> = []
afterEach(async () => {
  for (const cleanup of cleanups.splice(0))
    await cleanup()
})

async function mount(type: 'FormPage' | 'SettingsForm', required = false) {
  const update = vi.fn(async () => {
    throw Object.assign(new Error('Invalid settings'), { errors: [{ path: 'title', message: 'The site name is reserved.' }] })
  })
  const dataProvider = {
    getList: async () => ({ data: [], total: 0 }),
    getOne: async () => ({ data: { title: 'Initial' } }),
    create: update,
    update,
    deleteOne: async () => ({ data: {} }),
  } as unknown as DataProvider
  const spec = {
    root: 'form',
    elements: {
      form: {
        type,
        props: { resource: 'preferences', id: 1, title: 'Site settings', valuesPath: '/values', initialValues: { title: 'Initial' }, ...(type === 'SettingsForm' ? { saveMode: 'manual' } : {}) },
        children: ['title'],
      },
      title: {
        type: 'FormField',
        props: { name: 'title', label: 'Site name', value: { $bindState: '/values/title' }, ...(required ? { checks: [{ type: 'required', message: 'Enter a site name.' }] } : {}) },
        children: [],
      },
    },
  } as unknown as Spec
  let router: ReturnType<typeof createMemoryRouter> | undefined
  const admin = createAdmin({
    context: createLumi({ dataProvider, toastProvider: { open: () => 'test' } }),
    manifest: { app: { id: 'form-fields' }, routes: [{ path: '/', page: { spec } }] },
    shell: ({ children }) => <main>{children}</main>,
    createRouter: (routes) => {
      router = createMemoryRouter(routes)
      return router
    },
  })
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  await act(async () => root.render(<admin.App />))
  await act(async () => {
    await new Promise(resolve => setTimeout(resolve, 10))
  })
  const input = container.querySelector<HTMLInputElement>('input[name="title"]')!
  expect(input, container.innerHTML).not.toBeNull()
  const change = async (value: string): Promise<void> => {
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
  }
  const save = async (): Promise<void> => {
    await act(async () => {
      Array.from(container.querySelectorAll('button')).find(button => button.textContent === 'Save')!.click()
      await new Promise(resolve => setTimeout(resolve, 0))
    })
  }
  cleanups.push(async () => {
    await act(async () => root.unmount())
    router?.dispose()
    container.remove()
  })
  return { container, input, change, save, update }
}

describe('native form field errors', () => {
  for (const type of ['FormPage', 'SettingsForm'] as const) {
    it(`shows server field errors in ${type}`, async () => {
      const form = await mount(type)
      await form.change('Reserved')
      await form.save()
      expect(form.update).toHaveBeenCalledOnce()
      expect(form.container.textContent).toContain('The site name is reserved.')
      expect(form.input.getAttribute('aria-invalid')).toBe('true')
    })
  }

  it('stops a manual settings save when native field validation fails', async () => {
    const form = await mount('SettingsForm', true)
    await form.change('')
    await form.save()
    expect(form.update).not.toHaveBeenCalled()
    expect(form.container.textContent).toContain('Enter a site name.')
  })
})
