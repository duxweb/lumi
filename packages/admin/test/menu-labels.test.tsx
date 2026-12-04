// @vitest-environment jsdom
import type { DataProvider } from '@duxweb/lumi'
import type { ComponentRegistry } from '@json-render/react'
import type { PropsWithChildren, ReactElement } from 'react'
import type { AdminManifest } from '../src/catalog.js'
import type { ShellContextValue } from '../src/react/types.js'
import { createI18nProvider, createLumi } from '@duxweb/lumi'
import { defineCatalog } from '@json-render/core'
import { schema } from '@json-render/react/schema'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { createMemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { adminCatalogDefinitions, adminManifestSchema, adminMenuRoutes, createAdminMenu, flattenAdminMenuPages, resolveAdminLabel, validateAdminManifest, withAdminMenuRoutes } from '../src/catalog.js'
import { createAdmin, useShell } from '../src/react/index.js'

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const dataProvider = {
  getList: async () => ({ data: [], total: 0 }),
  getOne: async () => ({ data: {} }),
  create: async () => ({ data: {} }),
  update: async () => ({ data: {} }),
  deleteOne: async () => ({ data: {} }),
} as unknown as DataProvider

const registry: ComponentRegistry = {
  Badge: ({ element }) => <span data-testid="page-content">{String((element.props as { label?: unknown }).label ?? '')}</span>,
}

function page(label: string): AdminManifest['routes'][number]['page'] {
  return {
    spec: { root: 'page', elements: { page: { type: 'Badge', props: { label }, children: [] } } },
  }
}

const messages = {
  'en-US': { 'menu.roles': 'Roles', 'menu.system': 'System', 'menu.access': 'Access' },
  'zh-CN': { 'menu.roles': '角色', 'menu.system': '系统', 'menu.access': '权限' },
}

function manifest(layout: 'single' | 'dual' = 'dual'): AdminManifest {
  const module = { name: 'system', label: 'System module', labelKey: 'menu.system', labels: { 'zh-CN': '系统管理' } }
  const group = { name: 'access', label: 'Access group', labelKey: 'menu.access' }
  return {
    app: { id: 'menu-labels', title: 'Labels', layout, tabs: true },
    routes: [
      { name: 'home', path: '/', page: page('Home') },
      { name: 'system.role.list', path: '/roles', page: page('Roles page'), menu: { label: 'Roles', labelKey: 'menu.roles' } },
      { name: 'system.user.list', path: '/users', page: page('Users page'), menu: { label: 'Users' } },
    ],
    menu: [
      { type: 'page', name: 'home', label: 'Home', labels: { 'en-US': 'Start', 'zh-CN': '首页' }, path: '/', module, group },
      // Entered text for one language only: the key covers the other.
      { type: 'page', name: 'system.role.list', label: 'Roles', labelKey: 'menu.roles', labels: { 'zh-CN': '岗位' }, path: '/roles', module, group },
      // No key and nothing entered for Chinese: English, the shared fallback, shows.
      { type: 'page', name: 'system.user.list', label: 'user', labels: { 'en-US': 'People', 'ja-JP': 'ユーザー' }, path: '/users', module, group },
      { type: 'link', name: 'docs', label: 'Docs', labels: { 'zh-CN': '文档', 'en-US': 'Docs' }, href: 'https://docs.example.com/guide', module, group },
      { type: 'iframe', name: 'report', label: 'Report', labels: { 'zh-CN': '报表', 'en-US': 'Report' }, path: '/embed/7', iframe: 'https://bi.example.com/sales', module, group },
    ],
  }
}

async function renderAdmin(options: Parameters<typeof createAdmin>[0]): Promise<{ container: HTMLDivElement, cleanup: () => Promise<void> }> {
  const admin = createAdmin(options)
  await admin.ready()
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  await act(async () => root.render(<admin.App />))
  return {
    container,
    cleanup: async () => {
      await act(async () => root.unmount())
      container.remove()
      admin.dispose()
    },
  }
}

const memoryRouter = (initialEntries = ['/']) => (routes: Parameters<typeof createMemoryRouter>[0]) => createMemoryRouter(routes, { initialEntries })

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
})

describe('menu labels per locale', () => {
  const translate = (table: Record<string, string>) => (key: string, _params?: Record<string, unknown>, fallback?: string): string => table[key] ?? fallback ?? key

  it('prefers the entered text, then the key, then English or any entered text, then the label', () => {
    const zh = translate({ 'menu.roles': '角色' })
    const none = translate({})
    // 1. The text entered for the reader's language.
    expect(resolveAdminLabel({ label: 'Roles', labelKey: 'menu.roles', labels: { 'zh-CN': '岗位' } }, 'zh-CN', zh)).toBe('岗位')
    // 2. The key, when it translates; an empty entry counts as missing.
    expect(resolveAdminLabel({ label: 'Roles', labelKey: 'menu.roles', labels: { 'zh-CN': '  ', 'en-US': 'Positions' } }, 'zh-CN', zh)).toBe('角色')
    // 3. English, then any other entered text.
    expect(resolveAdminLabel({ label: 'Roles', labelKey: 'menu.roles', labels: { 'ja-JP': 'ロール', 'en-US': 'Positions' } }, 'zh-CN', none)).toBe('Positions')
    expect(resolveAdminLabel({ label: 'Roles', labels: { 'en-US': '', 'ja-JP': 'ロール' } }, 'zh-CN', none)).toBe('ロール')
    // 4. The label.
    expect(resolveAdminLabel({ label: 'Roles', labelKey: 'menu.roles', labels: {} }, 'zh-CN', none)).toBe('Roles')
    expect(resolveAdminLabel({ label: 'Roles' }, 'zh-CN', none)).toBe('Roles')
    // A locale named like an object member is not an entry.
    expect(resolveAdminLabel({ label: 'Roles', labels: {} }, 'constructor', none)).toBe('Roles')
  })

  it('accepts labels on entries, groups, modules and route menus, and refuses other shapes', () => {
    expect(adminManifestSchema.safeParse(manifest()).success).toBe(true)
    const routeLabels = manifest()
    routeLabels.routes[1]!.menu!.labels = { 'zh-CN': '岗位' }
    expect(adminManifestSchema.safeParse(routeLabels).success).toBe(true)
    const wrong = manifest() as unknown as { menu: Array<Record<string, unknown>> }
    wrong.menu[0]!.labels = { 'zh-CN': 3 }
    expect(adminManifestSchema.safeParse(wrong).success).toBe(false)
  })

  it('keeps labels on menu items, turns an iframe entry into a page and keeps a link out of the pages', () => {
    const menu = createAdminMenu(manifest())
    expect(menu.map(item => item.type)).toEqual(['page', 'page', 'page', 'link', 'page'])
    expect(menu[1]).toMatchObject({ labels: { 'zh-CN': '岗位' }, labelKey: 'menu.roles', module: { labels: { 'zh-CN': '系统管理' } } })
    expect(menu[3]).toMatchObject({ type: 'link', href: 'https://docs.example.com/guide' })
    expect(menu[4]).toMatchObject({ type: 'page', path: '/embed/7' })
    expect(flattenAdminMenuPages(menu).map(item => item.path)).toEqual(['/', '/roles', '/users', '/embed/7'])
  })

  it('adds a route for each iframe entry, unless a manifest route already takes its path', () => {
    expect(adminMenuRoutes(manifest())).toEqual([{
      name: 'report',
      path: '/embed/7',
      page: { iframe: 'https://bi.example.com/sales' },
      menu: { label: 'Report', labels: { 'zh-CN': '报表', 'en-US': 'Report' }, hidden: true },
    }])
    const guarded = manifest()
    Object.assign(guarded.menu![4]!, { access: { resource: 'report', action: 'view' } })
    expect(adminMenuRoutes(guarded)[0]).toMatchObject({ access: { resource: 'report', action: 'view' } })
    const declared = manifest()
    declared.routes.push({ name: 'embed', path: '/embed/7', page: { iframe: 'https://other.example.com' } })
    expect(adminMenuRoutes(declared)).toEqual([])
    expect(withAdminMenuRoutes(declared)).toBe(declared)
    expect(withAdminMenuRoutes(manifest()).routes).toHaveLength(4)
  })

  it('validates link and iframe entries without a route of their own', () => {
    const catalog = defineCatalog(schema, adminCatalogDefinitions)
    const valid = manifest()
    valid.routes = valid.routes.map(route => ({ ...route, page: { src: '/pages/x.json' } }))
    expect(validateAdminManifest(valid, catalog)).toEqual({ valid: true, issues: [] })
    const repeated = structuredClone(valid)
    repeated.menu!.push({ type: 'iframe', name: 'again', label: 'Again', path: '/embed/7', iframe: 'https://bi.example.com/other' })
    expect(validateAdminManifest(repeated, catalog).issues).toEqual([expect.objectContaining({ code: 'duplicate_menu_path' })])
    const parametrised = structuredClone(valid) as unknown as { menu: Array<Record<string, unknown>> }
    parametrised.menu[4]!.path = '/embed/:id'
    expect(validateAdminManifest(parametrised, catalog).valid).toBe(false)
    const targeted = structuredClone(valid) as unknown as { menu: Array<Record<string, unknown>> }
    targeted.menu[3]!.target = '_top'
    expect(validateAdminManifest(targeted, catalog).valid).toBe(false)
  })

  it('shows navigation, breadcrumbs and open tabs in the new language without a reload', async () => {
    const i18n = createI18nProvider({ locale: 'en-US', fallbackLocale: 'en-US', translations: messages })
    let facade!: ShellContextValue
    function ProbeShell({ children }: PropsWithChildren): ReactElement {
      facade = useShell()
      return <div>{children}</div>
    }
    const mounted = await renderAdmin({
      context: createLumi({ dataProvider, i18nProvider: i18n }),
      registry,
      manifest: manifest(),
      shell: ProbeShell,
      createRouter: memoryRouter(['/', '/roles']),
    })
    const snapshot = (): Record<string, unknown> => ({
      menu: facade.menu.map(item => item.label),
      module: facade.modules.map(item => item.label),
      group: facade.groups.map(item => item.label),
      breadcrumbs: facade.active.breadcrumbs.map(item => item.label),
      tabs: facade.tabs.items.map(tab => tab.label),
    })
    await act(async () => facade.navigation.navigate('/users'))
    await act(async () => facade.navigation.navigate('/embed/7'))
    await act(async () => facade.navigation.navigate('/roles'))
    expect(snapshot()).toEqual({
      menu: ['Start', 'Roles', 'People', 'Docs', 'Report'],
      module: ['System'],
      group: ['Access'],
      breadcrumbs: ['System', 'Access', 'Roles'],
      tabs: ['Start', 'Roles', 'People', 'Report'],
    })
    const page = mounted.container.querySelector('[data-testid="page-content"]')

    await act(async () => i18n.changeLocale('zh-CN'))
    expect(snapshot()).toEqual({
      menu: ['首页', '岗位', 'People', '文档', '报表'],
      // Entered text wins over the key for the module; the group has only the key.
      module: ['系统管理'],
      group: ['权限'],
      breadcrumbs: ['系统管理', '权限', '岗位'],
      tabs: ['首页', '岗位', 'People', '报表'],
    })
    // The page stayed mounted: the language changed in place.
    expect(mounted.container.querySelector('[data-testid="page-content"]')).toBe(page)
    await mounted.cleanup()
  })

  it('draws a link as an anchor to a new tab and opens an iframe entry inside the shell', async () => {
    const i18n = createI18nProvider({ locale: 'zh-CN', fallbackLocale: 'en-US', translations: messages })
    const mounted = await renderAdmin({
      context: createLumi({ dataProvider, i18nProvider: i18n }),
      registry,
      manifest: manifest('single'),
      createRouter: memoryRouter(),
    })
    const link = mounted.container.querySelector<HTMLAnchorElement>('[data-testid="nav-docs"]')!
    expect(link.tagName).toBe('A')
    expect(link.getAttribute('href')).toBe('https://docs.example.com/guide')
    expect(link.target).toBe('_blank')
    expect(link.rel).toBe('noopener noreferrer')
    expect(link.textContent).toBe('文档')

    const frame = mounted.container.querySelector<HTMLAnchorElement>('[data-testid="nav-report"]')!
    expect(frame.textContent).toBe('报表')
    await act(async () => frame.click())
    expect(frame.getAttribute('aria-current')).toBe('page')
    expect(mounted.container.querySelector('iframe')?.getAttribute('src')).toBe('https://bi.example.com/sales')
    await mounted.cleanup()
  })
})
