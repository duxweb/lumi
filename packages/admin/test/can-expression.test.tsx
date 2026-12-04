// @vitest-environment jsdom
import type { DataProvider, LumiContext } from '@duxweb/lumi'
import type { Spec } from '@json-render/core'
import type { ReactNode } from 'react'
import { createLumi, createPermissionMatcher, LumiServicesProvider, LumiSpecPage, resetIdentityQueries, useAccess, validateDocument } from '@duxweb/lumi'
import { QueryClient } from '@tanstack/react-query'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { adminCatalog, adminRegistry } from '../src/react/index.js'

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const roles = [{ id: 1, name: 'Admin' }, { id: 2, name: 'Editor' }]

const dataProvider = {
  getList: async () => ({ data: roles, total: roles.length }),
  getMany: async () => ({ data: [] }),
  getOne: async () => ({ data: {} }),
  create: async () => ({ data: {} }),
  update: async () => ({ data: {} }),
  deleteOne: async () => ({ data: {} }),
} as unknown as DataProvider

/** The config.json rule `"access": { "separator": "." }` over the permission list `me` returns. */
function contextFor(session: { permissions: string[] }): LumiContext {
  const matches = createPermissionMatcher({ separator: '.' })
  return createLumi({
    dataProvider,
    accessProvider: { can: async ({ resource, action }) => ({ can: matches(session.permissions, { resource, action }) }) },
  })
}

const spec = {
  root: 'list',
  state: { list: { page: 1, pageSize: 10 } },
  elements: {
    list: {
      type: 'ListPage',
      props: { title: 'Roles', resource: 'system/role', statePath: '/list', columns: [{ field: 'name', label: 'Name' }, { field: 'actions', kind: 'actions' }] },
      slots: { actions: ['create'], rowActions: ['edit', 'remove'] },
      children: [],
    },
    create: { type: 'Button', props: { label: 'New role' }, visible: { $can: 'system.role.create' } },
    edit: { type: 'Button', props: { label: 'Edit', disabled: { $can: 'system.role.edit', not: true } } },
    remove: { type: 'Popconfirm', props: { title: 'Delete this role?', label: 'Delete' }, visible: { $can: { resource: 'system/role', action: 'delete' } } },
  },
} as unknown as Spec

const roots: Array<{ root: ReturnType<typeof createRoot>, host: HTMLElement }> = []

async function mount(element: ReactNode): Promise<HTMLElement> {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  roots.push({ root, host })
  await act(async () => root.render(element))
  return host
}

async function settle(check: () => boolean, steps = 50): Promise<void> {
  for (let step = 0; step < steps && !check(); step++) {
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 20))
    })
  }
  expect(check()).toBe(true)
}

afterEach(async () => {
  for (const { root, host } of roots.splice(0)) {
    await act(async () => root.unmount())
    host.remove()
  }
  document.body.innerHTML = ''
})

function buttons(host: ParentNode, label: string): HTMLButtonElement[] {
  return [...host.querySelectorAll('button')].filter(button => (button.getAttribute('aria-label') ?? button.textContent ?? '').trim() === label)
}

async function page(permissions: string[]): Promise<{ host: HTMLElement, session: { permissions: string[] }, client: QueryClient }> {
  const session = { permissions }
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const host = await mount(<LumiSpecPage catalog={adminCatalog} registry={adminRegistry} context={contextFor(session)} queryClient={client} spec={spec} agent={false} />)
  await settle(() => buttons(host, 'Edit').length === roles.length)
  return { host, session, client }
}

describe('$can in a page', () => {
  it('passes lumi-check with the default Admin catalog', () => {
    expect(validateDocument(spec, adminCatalog)).toEqual({ valid: true, issues: [] })
    const wrong = { ...spec, elements: { ...spec.elements, create: { ...spec.elements.create, visible: { $can: 'system.role.' } } } }
    expect(validateDocument(wrong, adminCatalog).issues).toEqual([expect.objectContaining({ code: 'invalid_can', path: '/elements/create/visible' })])
  })

  it('hides and disables what the reader may not do, in page actions and in every row', async () => {
    const { host } = await page(['system.role.list', 'system.role.edit'])
    expect(buttons(host, 'Edit').every(button => !button.disabled)).toBe(true)
    expect(buttons(host, 'New role')).toHaveLength(0)
    expect(buttons(host, 'Delete')).toHaveLength(0)
  })

  it('shows them to a reader with the permission, a wildcard or everything', async () => {
    const exact = await page(['system.role.create', 'system.role.delete'])
    await settle(() => buttons(exact.host, 'Delete').length === roles.length)
    expect(buttons(exact.host, 'New role')).toHaveLength(1)
    // Listed but not editable: the control stays, disabled.
    expect(buttons(exact.host, 'Edit').every(button => button.disabled)).toBe(true)

    const branch = await page(['system.*'])
    await settle(() => buttons(branch.host, 'Delete').length === roles.length && buttons(branch.host, 'New role').length === 1)
    expect(buttons(branch.host, 'Edit').every(button => !button.disabled)).toBe(true)

    const superuser = await page(['*'])
    await settle(() => buttons(superuser.host, 'Delete').length === roles.length && buttons(superuser.host, 'New role').length === 1)
    expect(buttons(superuser.host, 'Edit').every(button => !button.disabled)).toBe(true)
  })

  it('answers again once the session changes', async () => {
    const { host, session, client } = await page([])
    expect(buttons(host, 'Delete')).toHaveLength(0)
    session.permissions = ['*']
    await act(async () => resetIdentityQueries(client))
    await settle(() => buttons(host, 'Delete').length === roles.length && buttons(host, 'New role').length === 1)
  })

  it('lets every check pass without an access provider', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const host = await mount(<LumiSpecPage catalog={adminCatalog} registry={adminRegistry} context={createLumi({ dataProvider })} queryClient={client} spec={spec} agent={false} />)
    await settle(() => buttons(host, 'Delete').length === roles.length)
    expect(buttons(host, 'New role')).toHaveLength(1)
  })

  it('gives JavaScript pages the same check through useAccess', async () => {
    function Toolbar(): ReactNode {
      const can = useAccess()
      return (
        <p>
          {can('system.role.delete') ? 'delete ' : ''}
          {can({ resource: 'system/role', action: 'edit' }) ? 'edit ' : ''}
          {can('system.user.delete') ? 'users' : ''}
        </p>
      )
    }
    const host = await mount(
      <LumiServicesProvider context={contextFor({ permissions: ['system.role.*'] })} queryClient={new QueryClient()}>
        <Toolbar />
      </LumiServicesProvider>,
    )
    await settle(() => host.textContent === 'delete edit ')
  })
})
