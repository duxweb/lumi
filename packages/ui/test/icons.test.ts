import { describe, expect, it } from 'vitest'
import { hugeiconsExportName, loadOutlineIcon, loadOutlineIconNames } from '../src/icons.js'

describe('icons by name', () => {
  it('maps kebab and prefixed names to HugeIcons exports', () => {
    expect(hugeiconsExportName('delivery-truck-01')).toBe('DeliveryTruck01Icon')
    expect(hugeiconsExportName('hugeicons:user-group')).toBe('UserGroupIcon')
    expect(hugeiconsExportName('DeliveryTruck01Icon')).toBe('DeliveryTruck01Icon')
  })

  it('loads icons outside the bundled set and rejects unknown names', async () => {
    expect(await loadOutlineIcon('delivery-truck-01')).toBeDefined()
    expect(await loadOutlineIcon('search')).toBeDefined()
    expect(await loadOutlineIcon('no-such-icon-anywhere')).toBeUndefined()
    expect(await loadOutlineIcon('constructor')).toBeUndefined()
  })

  it('resolves all curated extended icons used across packages and shell', async () => {
    const required = [
      'add-01',
      'archive-01',
      'archive-02',
      'arrow-right',
      'arrow-turn-backward',
      'bell-ring',
      'building-03',
      'cloud-off',
      'customer-support',
      'delete-01',
      'download-01',
      'file-01',
      'file-search',
      'headset',
      'keyboard',
      'link',
      'link-square-02',
      'mail-01',
      'menu-square',
      'pencil-edit-02',
      'send',
      'share',
      'share-08',
      'trash',
      'user-edit-01',
      'user-remove-01',
      'calendar',
      'circle-check',
      'circle-x',
      'triangle-alert',
      'key-round',
      'layers',
      'news',
      'receipt',
      'wallet',
      'folder-kanban',
      'file-text',
      'files',
      'shopping-cart',
    ]
    for (const name of required) {
      expect(await loadOutlineIcon(name), `expected icon "${name}" to resolve`).toBeDefined()
    }
  })

  it('resolves full 6704 HugeIcons library and supports -01 suffix fallback', async () => {
    const names = await loadOutlineIconNames()
    expect(names.length).toBeGreaterThan(6000)
    // Fallback: user-edit -> UserEdit01Icon, shield-01 -> ShieldIcon
    expect(await loadOutlineIcon('user-edit')).toBeDefined()
    expect(await loadOutlineIcon('shield-01')).toBeDefined()
    // Previously unbundled Hugeicons icon works without allowlist
    expect(await loadOutlineIcon('airplane-01')).toBeDefined()
  })
})
