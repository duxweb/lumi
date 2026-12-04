// @vitest-environment jsdom
import type { DataProvider } from '@duxweb/lumi'
import type { Spec } from '@json-render/core'
import { createI18nProvider, createLumi } from '@duxweb/lumi'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { createMemoryRouter } from 'react-router'
import { expect, it, vi } from 'vitest'
import { createAdmin } from '../src/react/createAdmin.js'

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

it('translates API record keys again when the current locale changes', async () => {
  const i18n = createI18nProvider({ locale: 'en-US', translations: {
    'en-US': { 'audit.login': '{actor} signed in', 'audit.ok': 'Successful' },
    'fr-FR': { 'audit.login': 'FR login {actor}', 'audit.ok': 'FR successful' },
  } })
  const spec = { root: 'list', elements: { list: { type: 'RecordList', props: { items: [{ key: '1', titleKey: 'audit.login', titleParams: { actor: 'Ada' }, status: { labelKey: 'audit.ok' }, timestamp: '2026-11-17T12:00:00Z' }] }, children: [] } } } as unknown as Spec
  const context = createLumi({ i18nProvider: i18n, dataProvider: {} as DataProvider })
  let router: ReturnType<typeof createMemoryRouter> | undefined
  const admin = createAdmin({ context, manifest: { app: { id: 'record-translation' }, routes: [{ path: '/', page: { spec } }] }, shell: ({ children }) => <main>{children}</main>, createRouter: routes => (router = createMemoryRouter(routes)) })
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  try {
    await act(async () => root.render(<admin.App />))
    expect(container.textContent).toContain('Ada signed in')
    expect(container.textContent).toContain('Successful')
    await act(async () => i18n.changeLocale('fr-FR'))
    expect(container.textContent).toContain('FR login Ada')
    expect(container.textContent).toContain('FR successful')
    expect(container.textContent).not.toContain('Ada signed in')
  }
  finally {
    await act(async () => root.unmount())
    router?.dispose()
    container.remove()
  }
})

it('renders query-bound records and chart points after an initially empty response', async () => {
  let resolve: (value: unknown) => void = () => {}
  const pending = new Promise(done => (resolve = done))
  const context = createLumi({ dataProvider: { getList: async () => ({ data: [], total: 0 }), custom: async () => pending } as unknown as DataProvider })
  const spec = { root: 'page', elements: {
    page: { type: 'Page', props: {}, children: ['query', 'records', 'chart'] },
    query: { type: 'Query', props: { resource: 'stats', operation: 'custom', url: '/stats', resultPath: '/result' }, children: [] },
    records: { type: 'RecordList', props: { items: { $state: '/result/data/activity' } }, children: [] },
    chart: { type: 'BarChart', props: { ariaLabel: 'Changes', points: { $state: '/result/data/points' } }, children: [] },
  } } as unknown as Spec
  let router: ReturnType<typeof createMemoryRouter> | undefined
  const admin = createAdmin({ context, manifest: { app: { id: 'async-records' }, routes: [{ path: '/', page: { spec } }] }, shell: ({ children }) => <main>{children}</main>, createRouter: routes => (router = createMemoryRouter(routes)) })
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  try {
    await act(async () => root.render(<admin.App />))
    await act(async () => {
      resolve({ data: { activity: [{ key: '1', title: 'Loaded record' }], points: [{ key: 'today', label: 'Today', value: 3 }] } })
      await new Promise(done => setTimeout(done, 0))
    })
    await vi.waitFor(async () => {
      await act(async () => {
        await new Promise(done => setTimeout(done, 10))
      })
      expect(container.textContent).toContain('Loaded record')
      expect(container.querySelectorAll('.lumi-bar-chart__column')).toHaveLength(1)
    })
  }
  finally {
    await act(async () => root.unmount())
    router?.dispose()
    container.remove()
  }
})
