// @vitest-environment jsdom
import { createI18nProvider, createLumi, LumiProvider } from '@duxweb/lumi'
import { act, memo } from 'react'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'
import { LumiAdminShellProvider, useShell, useShellChrome, useShellSearch } from '../src/react/components/ShellContext.js'
import { ShellFilteredMenuGroups, ShellSearch } from '../src/react/components/ShellParts.js'
import { adminRegistry } from '../src/react/registry.js'

const TEST_MENU = [
  { type: 'page' as const, name: 'dashboard', label: 'Dashboard', path: '/', icon: 'home' },
  { type: 'page' as const, name: 'orders', label: 'Orders', path: '/orders', icon: 'shopping-bag' },
  { type: 'page' as const, name: 'customers', label: 'Customers', path: '/customers', icon: 'users' },
]

describe('shellContext search isolation', () => {
  it('typing in sidebar search does not re-render static shell chrome consumers while keeping useShell() backward-compatible', async () => {
    const lumi = createLumi({ i18nProvider: createI18nProvider({ locale: 'en-US' }) })
    let chromeRenders = 0
    let searchRenders = 0
    let fullShellRenders = 0
    let latestFullShellQuery = ''
    let setViaFullShell: ((value: string) => void) | undefined

    const StaticChromeConsumer = memo(() => {
      const chrome = useShellChrome()
      chromeRenders += 1
      return <span data-testid="chrome-title">{chrome.app.title}</span>
    })

    const SearchConsumer = memo(() => {
      const { query } = useShellSearch()
      searchRenders += 1
      return <span data-testid="search-query">{query}</span>
    })

    const FullShellConsumer = memo(() => {
      const shell = useShell()
      fullShellRenders += 1
      latestFullShellQuery = shell.navigation.query
      setViaFullShell = shell.navigation.setQuery
      return <span data-testid="full-shell-query">{shell.navigation.query}</span>
    })

    const SidebarNav = memo(() => {
      const chrome = useShellChrome()
      return <ShellFilteredMenuGroups groups={chrome.groups} />
    })

    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = createRoot(host)

    await act(async () => {
      root.render(
        <MemoryRouter initialEntries={['/']}>
          <LumiProvider context={lumi} registry={adminRegistry}>
            <LumiAdminShellProvider app={{ id: 'test-app', title: 'Test Admin' }} menu={TEST_MENU}>
              <StaticChromeConsumer />
              <SearchConsumer />
              <FullShellConsumer />
              <ShellSearch className="test-search" minWidth={768} />
              <SidebarNav />
            </LumiAdminShellProvider>
          </LumiProvider>
        </MemoryRouter>,
      )
    })

    // Let initial mount queries (e.g. useIdentity) settle before measuring search keystrokes.
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 0))
    })

    const initialChromeRenders = chromeRenders
    const initialSearchRenders = searchRenders
    const initialFullShellRenders = fullShellRenders

    expect(host.querySelector('[data-testid="nav-dashboard"]')).toBeTruthy()
    expect(host.querySelector('[data-testid="nav-orders"]')).toBeTruthy()
    expect(host.querySelector('[data-testid="nav-customers"]')).toBeTruthy()

    const input = host.querySelector<HTMLInputElement>('[data-testid="admin-menu-search"]')!
    expect(input).toBeTruthy()

    // Simulate typing into the sidebar search input
    const nativeSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    for (const next of ['o', 'or', 'ord']) {
      await act(async () => {
        nativeSetter.call(input, next)
        input.dispatchEvent(new Event('input', { bubbles: true }))
      })
    }

    // Static chrome consumer MUST NOT have re-rendered at all!
    expect(chromeRenders).toBe(initialChromeRenders)
    // Search & legacy useShell consumers MUST have updated
    expect(searchRenders).toBe(initialSearchRenders + 3)
    expect(fullShellRenders).toBe(initialFullShellRenders + 3)
    expect(latestFullShellQuery).toBe('ord')
    expect(host.querySelector('[data-testid="search-query"]')?.textContent).toBe('ord')
    expect(host.querySelector('[data-testid="full-shell-query"]')?.textContent).toBe('ord')
    // Filtered menu shows only Orders
    expect(host.querySelector('[data-testid="nav-orders"]')).toBeTruthy()
    expect(host.querySelector('[data-testid="nav-customers"]')).toBeNull()

    // Clearing via legacy useShell().navigation.setQuery also leaves chrome untouched
    await act(async () => {
      setViaFullShell?.('')
    })
    expect(chromeRenders).toBe(initialChromeRenders)
    expect(latestFullShellQuery).toBe('')
    expect(host.querySelector('[data-testid="nav-customers"]')).toBeTruthy()

    await act(async () => {
      root.unmount()
    })
    host.remove()
  })
})
