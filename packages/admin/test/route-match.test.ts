import { describe, expect, it } from 'vitest'
import { findBestAdminPath } from '../src/react/routeMatch.js'

const menuCandidates = [
  { name: 'system.dashboard', path: '/' },
  { name: 'report.definition.list', path: '/report/list' },
  { name: 'report.export.list', path: '/report/exports' },
  { name: 'report.published.daily', path: '/report/v/daily' },
  { name: 'cms.collection.list', path: '/cms/collections' },
  { name: 'cms.entry.posts', path: '/cms/entries/posts' },
  { name: 'orders-list', path: '/orders/list' },
  { name: 'products-list', path: '/products/list' },
  { name: 'products', path: '/products' },
  { name: 'settings', path: '/settings' },
  { name: 'settings-profile', path: '/settings/profile' },
  { name: 'user', path: '/users/:id' },
  { name: 'files', path: '/files/*' },
  { name: 'system.user.list', path: '/system/users' },
] as const

describe('findBestAdminPath', () => {
  it('matches exact static, dynamic, splat, and published routes first', () => {
    expect(findBestAdminPath(menuCandidates, '/')?.name).toBe('system.dashboard')
    expect(findBestAdminPath(menuCandidates, '/report/list')?.name).toBe('report.definition.list')
    expect(findBestAdminPath(menuCandidates, '/users/42')?.name).toBe('user')
    expect(findBestAdminPath(menuCandidates, '/files/reports/2026')?.name).toBe('files')
    expect(findBestAdminPath(menuCandidates, '/report/v/daily')?.name).toBe('report.published.daily')
  })

  it('matches strict non-root path prefixes before upward fallbacks', () => {
    expect(findBestAdminPath(menuCandidates, '/products/42')?.name).toBe('products')
    expect(findBestAdminPath(menuCandidates, '/settings/profile/security')?.name).toBe('settings-profile')
  })

  it('associates hidden sibling routes by same-resource dotted route name', () => {
    expect(findBestAdminPath(menuCandidates, '/report/builder', { routeName: 'report.definition.create' })?.name).toBe('report.definition.list')
    expect(findBestAdminPath(menuCandidates, '/report/builder/42', { routeName: 'report.definition.edit' })?.name).toBe('report.definition.list')
    expect(findBestAdminPath(menuCandidates, '/report/v/draft', { routeName: 'report.definition.view' })?.name).toBe('report.definition.list')
    expect(findBestAdminPath(menuCandidates, '/cms/builder', { routeName: 'cms.collection.create' })?.name).toBe('cms.collection.list')
  })

  it('walks upward along static URL segments when route names do not share a resource', () => {
    expect(findBestAdminPath(menuCandidates, '/orders/create')?.name).toBe('orders-list')
    expect(findBestAdminPath(menuCandidates, '/system/notices', { routeName: 'system.notice.page' })?.name).toBe('system.user.list')
  })

  it('falls back to root only when no closer menu association exists', () => {
    expect(findBestAdminPath(menuCandidates, '/standalone')?.name).toBe('system.dashboard')
  })
})
