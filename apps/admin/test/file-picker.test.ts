// @vitest-environment jsdom
import { createI18nProvider, createLumi, LumiServicesProvider } from '@duxweb/lumi'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FilePickerShowcase } from '../src/pages/file-picker-demo.js'
import { createFilePickerMock, LIBRARY_SEED, matchesLibraryFile, MAX_BYTES } from '../src/pages/file-picker-mock.js'

const roots: Array<{ root: ReturnType<typeof createRoot>, host: HTMLElement }> = []
const originalCreate = Object.getOwnPropertyDescriptor(URL, 'createObjectURL')
const originalRevoke = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL')

beforeEach(() => {
  vi.useFakeTimers()
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: vi.fn((file: File) => `blob:test/${file.name}`) })
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() })
})

afterEach(async () => {
  for (const { root, host } of roots.splice(0)) {
    await act(async () => root.unmount())
    host.remove()
  }
  for (const [name, descriptor] of [['createObjectURL', originalCreate], ['revokeObjectURL', originalRevoke]] as const) {
    if (descriptor)
      Object.defineProperty(URL, name, descriptor)
    else
      Reflect.deleteProperty(URL, name)
  }
  vi.useRealTimers()
})

async function mount(): Promise<HTMLElement> {
  const context = createLumi({ i18nProvider: createI18nProvider({ locale: 'en-US' }) })
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  roots.push({ root, host })
  await act(async () => root.render(createElement(LumiServicesProvider, { context }, createElement(FilePickerShowcase))))
  return host
}

async function click(target: Element | null | undefined): Promise<void> {
  expect(target, 'click target').toBeTruthy()
  await act(async () => (target as HTMLElement).click())
}

function button(label: string, host: ParentNode = document): HTMLButtonElement | undefined {
  return [...host.querySelectorAll('button')].find(item => item.textContent?.trim() === label || item.getAttribute('aria-label') === label)
}

async function advance(ms = 450): Promise<void> {
  await act(async () => vi.advanceTimersByTimeAsync(ms))
}

async function open(name: 'cover' | 'attachments'): Promise<void> {
  await click(document.querySelector(`[data-testid="${name}-picker"] [data-testid="file-picker-trigger"]`))
  await advance()
}

function result(label: string): string | undefined {
  const items = [...document.querySelectorAll('[data-testid="file-picker-result"] dt')]
  return items.find(item => item.textContent?.trim() === label)?.nextElementSibling?.textContent?.trim()
}

function tiles(): string[] {
  return Array.from(document.querySelectorAll('[data-testid="file-picker-tile"]'), tile => tile.getAttribute('title')!)
}

function tile(name: string): Element | undefined {
  return [...document.querySelectorAll('[data-testid="file-picker-tile"]')].find(item => item.getAttribute('title') === name)
}

function treeitems(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('[data-slot="file-picker-navigation"] [role="treeitem"]')]
}

function label(item: Element): string | undefined {
  return item.querySelector(':scope > .lumi-tree__row .lumi-tree__label')?.textContent ?? undefined
}

function treeitem(name: string): HTMLElement | undefined {
  return treeitems().find(item => label(item) === name)
}

function currentFolder(): string | undefined {
  const selected = treeitems().filter(item => item.getAttribute('aria-selected') === 'true')
  expect(selected.length, 'one selected folder').toBeLessThanOrEqual(1)
  return selected[0] && label(selected[0])
}

/** Walks the LumiTree like a user: expands each ancestor by its chevron, then clicks the last row. */
async function folder(...path: string[]): Promise<void> {
  for (const [index, name] of path.entries()) {
    const item = treeitem(name)
    expect(item, `folder ${name}`).toBeTruthy()
    if (index === path.length - 1)
      await click(item!.querySelector(':scope > .lumi-tree__row'))
    else if (item!.getAttribute('aria-expanded') === 'false')
      await click(item!.querySelector(':scope > .lumi-tree__row .lumi-tree__toggle'))
  }
  await advance()
}

async function kind(name: string): Promise<void> {
  const trigger = document.querySelector<HTMLElement>('[role="combobox"][aria-label="File type"]')!
  await act(async () => trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })))
  const option = [...document.querySelectorAll<HTMLElement>('[data-slot="select-content"] [role="option"]')].find(item => item.textContent?.trim() === name)
  expect(option, 'kind option').toBeTruthy()
  await act(async () => option!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })))
  await advance()
}

async function query(value: string): Promise<void> {
  const input = document.querySelector<HTMLInputElement>('[data-testid="file-picker-search"]')!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await advance(200)
  await advance()
}

async function pick(files: File[]): Promise<void> {
  const input = document.querySelector<HTMLInputElement>('[data-testid="file-picker-upload-input"]')!
  Object.defineProperty(input, 'files', { configurable: true, value: files })
  await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })))
}

describe('standalone library picker demo', () => {
  it('renders one integrated modal for both single and multiple fields, with no second entry', async () => {
    const host = await mount()
    expect(host.querySelectorAll('[data-testid="file-picker-trigger"]')).toHaveLength(2)
    expect(host.querySelectorAll('[data-slot="file-picker-field"]')).toHaveLength(2)
    expect(host.querySelector('[data-testid^="headless"]')).toBeNull()
    expect(host.textContent).not.toMatch(/headless/i)
    for (const name of ['cover', 'attachments'] as const) {
      await open(name)
      expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(1)
      const dialog = document.querySelector('[role="dialog"]')!
      expect(dialog.querySelector('[data-slot="dialog-title"]')?.closest('.sr-only')).not.toBeNull()
      const toolbar = dialog.querySelector('[data-slot="file-picker-toolbar"]')!
      const controls = toolbar.querySelector('[data-slot="file-picker-controls"]')!
      expect(controls.children[0]?.querySelector('[data-testid="file-picker-upload"]')).not.toBeNull()
      expect(controls.children[1]?.querySelector('[role="combobox"]')).not.toBeNull()
      expect(controls.children[2]?.querySelector('[data-testid="file-picker-search"]')).not.toBeNull()
      expect(toolbar.lastElementChild?.getAttribute('data-testid')).toBe('file-picker-close')
      expect(dialog.querySelectorAll('[data-slot="file-picker-navigation"] [role="tree"]')).toHaveLength(1)
      await click(dialog.querySelector('[data-testid="file-picker-close"]'))
    }
  })

  it('shows a multi-level folder tree that expands to the deepest folder', async () => {
    await mount()
    await open('attachments')
    expect(currentFolder()).toBe('Library root')
    await folder('Brand', 'Campaigns', 'Spring launch', 'Key visuals')
    expect(currentFolder()).toBe('Key visuals')
    expect(treeitem('Key visuals')?.getAttribute('aria-level')).toBe(String(Number(treeitem('Brand')!.getAttribute('aria-level')) + 3))
    for (const ancestor of ['Brand', 'Campaigns', 'Spring launch'])
      expect(treeitem(ancestor)?.getAttribute('aria-expanded')).toBe('true')
    expect(tiles()).toEqual(['spring-kv-wide.jpg', 'spring-kv-square.jpg'])
    await folder('Spring launch')
    expect(tiles()).toEqual(['spring-brief.pdf'])
    await folder('Products', 'Apparel')
    expect(tiles()).toEqual(['apparel-lookbook.jpg'])
    await folder('Documents', 'Contracts')
    expect(tiles()).toEqual(['supplier-nda.pdf'])
  })

  it('intersects exact current folder, case-insensitive trimmed keyword and kind', async () => {
    await mount()
    await open('attachments')
    expect(tiles()).toEqual(['hero-banner.png', 'pricing-2026.pdf', 'store-front.jpg'])
    await folder('Products')
    expect(tiles()).toEqual(['product-shot-01.jpg', 'product-shot-02.jpg'])
    await query('  PRODUCT-SHOT-02  ')
    expect(tiles()).toEqual(['product-shot-02.jpg'])
    await kind('Documents')
    expect(tiles()).toEqual([])
    await kind('Images')
    expect(tiles()).toEqual(['product-shot-02.jpg'])
    await folder('Library root')
    expect(tiles()).toEqual([])
    await query('')
    await folder('Brand')
    expect(tiles()).toEqual(['team-offsite.webp', 'logo-mark.svg'])
    await folder('Brand', 'Campaigns')
    expect(tiles()).toEqual(['newsletter-header.jpg'])
    expect(currentFolder()).toBe('Campaigns')
  })

  it('isolates single and multiple drafts, with cross-folder confirm/cancel', async () => {
    const host = await mount()
    await open('cover')
    await click(tile('hero-banner.png'))
    await folder('Products')
    await click(tile('product-shot-02.jpg'))
    expect(document.querySelector('[data-testid="file-picker-count"]')?.textContent).toBe('1 selected')
    await click(button('Cancel'))
    expect(host.querySelector('[data-testid="cover-picker"] [data-testid="file-picker-value"]')).toBeNull()
    expect(result('Cover ids')).toBe('—')
    expect(result('Last action')).toBe('Cover cancelled, value kept')
    await open('attachments')
    expect(document.querySelector('[data-testid="file-picker-count"]')?.textContent).toBe('2 / 5 selected')
    await click(button('Clear selection'))
    await click(tile('hero-banner.png'))
    await folder('Brand', 'Campaigns', 'Spring launch', 'Key visuals')
    await click(tile('spring-kv-wide.jpg'))
    await click(button('Confirm'))
    const values = host.querySelector('[data-testid="attachments-picker"]')!
    expect(values.textContent).toContain('hero-banner.png')
    expect(values.textContent).toContain('spring-kv-wide.jpg')
    expect(values.textContent).not.toContain('pricing-2026.pdf')
    expect(result('Attachment ids')).toBe('f-101, f-113')
    expect(result('Attachment names')).toBe('hero-banner.png, spring-kv-wide.jpg')
    expect(result('Last action')).toBe('Attachments confirmed: 2')
    await open('attachments')
    await click(button('Clear selection'))
    await click(button('Cancel'))
    expect(values.querySelectorAll('[data-testid="file-picker-value"]')).toHaveLength(2)
    expect(result('Attachment ids')).toBe('f-101, f-113')
    expect(result('Last action')).toBe('Attachments cancelled, value kept')
  })

  it('uploads to the click-time folder while retaining active query/kind, then fills only on confirm', async () => {
    const host = await mount()
    await open('attachments')
    await folder('Products', 'Apparel')
    await click(button('Upload new'))
    await folder('Library root')
    await folder('Documents')
    await kind('Documents')
    await query('contract')
    await pick([new File(['photo'], 'uploaded-product.png', { type: 'image/png' })])
    expect(tiles()).toEqual(['contract-template.pdf'])
    await advance(800)
    expect(tiles()).toEqual(['contract-template.pdf'])
    expect(document.querySelector<HTMLInputElement>('[data-testid="file-picker-search"]')?.value).toBe('contract')
    expect(document.querySelector('[data-testid="file-picker-count"]')?.textContent).toBe('3 / 5 selected')
    expect(host.querySelector('[data-testid="attachments-picker"]')?.textContent).not.toContain('uploaded-product.png')
    await click(button('Confirm'))
    expect(host.querySelector('[data-testid="attachments-picker"]')?.textContent).toContain('uploaded-product.png')
    await open('cover')
    expect(tiles()).not.toContain('uploaded-product.png')
    await folder('Products')
    expect(tiles()).not.toContain('uploaded-product.png')
    await folder('Products', 'Apparel')
    expect(tiles()).toContain('uploaded-product.png')
    expect(document.querySelector('[data-testid="file-picker-count"]')?.textContent).toBe('0 selected')
  })

  it('does not let an upload from a cancelled session replace a reopened single draft', async () => {
    const host = await mount()
    await open('cover')
    await pick([new File(['photo'], 'late.png', { type: 'image/png' })])
    await click(button('Cancel'))
    await open('cover')
    await click(tile('hero-banner.png'))
    await advance(800)
    expect(document.querySelector('[data-testid="file-picker-count"]')?.textContent).toBe('1 selected')
    await click(button('Confirm'))
    expect(host.querySelector('[data-testid="cover-picker"]')?.textContent).toContain('hero-banner.png')
    expect(host.querySelector('[data-testid="cover-picker"]')?.textContent).not.toContain('late.png')
    expect(URL.revokeObjectURL).not.toHaveBeenCalled()
    const mounted = roots.pop()!
    await act(async () => mounted.root.unmount())
    mounted.host.remove()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:test/late.png')
  })

  it('shows loading, failure/retry, empty, upload progress and dismissible validation errors', async () => {
    await mount()
    await click(document.querySelector('[data-testid="file-picker-showcase"] [role="switch"]'))
    await open('attachments')
    expect(document.querySelector('[data-testid="file-picker-error"]')?.textContent).toContain('offline')
    await click(button('Retry'))
    expect(document.querySelector('[data-testid="file-picker-loading"]')).not.toBeNull()
    await advance()
    expect(document.querySelector('[data-testid="file-picker-error"]')).not.toBeNull()
    await click(button('Cancel'))
    await click(document.querySelector('[data-testid="file-picker-showcase"] [role="switch"]'))
    await open('attachments')
    await folder('Empty folder')
    expect(document.querySelector('[data-testid="file-picker-empty"]')).not.toBeNull()
    await pick([new File(['zip'], 'bad.zip', { type: 'application/zip' }), new File(['x'.repeat(MAX_BYTES + 1)], 'big.png', { type: 'image/png' })])
    expect(tiles()).toEqual(['big.png', 'bad.zip'])
    expect(document.querySelectorAll('[data-status="error"][aria-disabled="true"]')).toHaveLength(2)
    expect(URL.createObjectURL).not.toHaveBeenCalled()
    await click(button('Remove bad.zip'))
    await click(button('Remove big.png'))
    expect(tiles()).toEqual([])
    await pick([new File(['pdf'], 'new.pdf', { type: 'application/pdf' })])
    expect(tile('new.pdf')?.getAttribute('data-status')).toBe('uploading')
    await click(tile('new.pdf'))
    expect(document.querySelector('[data-testid="file-picker-count"]')?.textContent).toBe('2 / 5 selected')
    await advance(800)
    expect(tile('new.pdf')?.getAttribute('data-status')).toBeNull()
    expect(document.querySelector('[data-testid="file-picker-count"]')?.textContent).toBe('3 / 5 selected')
  })

  it('keeps mock instances independent and treats root as a directory rather than all descendants', () => {
    const first = createFilePickerMock()
    const second = createFilePickerMock()
    first.files.push({ id: 'extra', name: 'extra.pdf', mime: 'application/pdf', folderId: null, createdAt: 99 })
    expect(second.files).toHaveLength(LIBRARY_SEED.length)
    first.files[0]!.name = 'changed.png'
    expect(second.files[0]!.name).toBe('hero-banner.png')
    expect(first.files.filter(file => matchesLibraryFile(file, { folderId: null, kind: 'document', query: '  PRICING  ' })).map(file => file.id)).toEqual(['f-105'])
    expect(first.files.filter(file => matchesLibraryFile(file, { folderId: null, kind: 'image', query: 'product' }))).toEqual([])
  })
})

describe('shared mock directory lifecycle', () => {
  it('creates nested folders, publishes immutable snapshots to both fields, and isolates stores', () => {
    const store = createFilePickerMock()
    const other = createFilePickerMock()
    const initial = store.getFolders()
    const firstField = vi.fn()
    const secondField = vi.fn()
    const unsubscribe = store.subscribe(firstField)
    store.subscribe(secondField)

    const parent = store.createFolder(null, '  Drafts  ')
    const child = store.createFolder(parent.id, 'Working files')
    expect(parent).toMatchObject({ name: 'Drafts', parentId: null })
    expect(child.parentId).toBe(parent.id)
    expect(store.getFolders()).not.toBe(initial)
    expect(initial).not.toContainEqual(parent)
    expect(other.getFolders()).toEqual(initial)
    expect(firstField).toHaveBeenCalledTimes(2)
    expect(secondField).toHaveBeenCalledTimes(2)
    unsubscribe()
    store.renameFolder(child.id, 'Ready')
    expect(firstField).toHaveBeenCalledTimes(2)
    expect(secondField).toHaveBeenCalledTimes(3)
    store.dispose()
    other.dispose()
  })

  it('renames by stable ID without changing file or child ownership', () => {
    const store = createFilePickerMock()
    const files = store.files.map(file => ({ ...file }))
    const previous = store.getFolders()
    store.renameFolder('brand', 'Brand assets')
    expect(store.getFolders().find(folder => folder.id === 'brand')).toMatchObject({ name: 'Brand assets', localized: false })
    expect(previous.find(folder => folder.id === 'brand')?.name).toBe('Brand')
    expect(store.getFolders().find(folder => folder.id === 'logos')?.parentId).toBe('brand')
    expect(store.files).toEqual(files)
    expect(store.files.filter(file => matchesLibraryFile(file, { folderId: 'brand', kind: 'all', query: '' })).map(file => file.id)).toEqual(['f-104', 'f-106'])
    store.dispose()
  })

  it('rejects root, missing folders, duplicate sibling names, and invalid names without publishing', () => {
    const store = createFilePickerMock()
    const changed = vi.fn()
    store.subscribe(changed)
    expect(() => store.renameFolder(null, 'Root')).toThrow('root cannot be renamed or deleted')
    expect(() => store.removeFolder(null)).toThrow('root cannot be renamed or deleted')
    expect(() => store.createFolder('missing', 'New')).toThrow('no longer exists')
    expect(() => store.renameFolder('missing', 'New')).toThrow('no longer exists')
    expect(() => store.removeFolder('missing')).toThrow('no longer exists')
    for (const name of ['', '  ', '.', '..', 'a/b', 'a\\b'])
      expect(() => store.createFolder(null, name)).toThrow('valid folder name')
    expect(() => store.createFolder(null, '  BRAND  ')).toThrow('already exists')
    expect(() => store.renameFolder('products', 'Brand')).toThrow('already exists')
    expect(changed).not.toHaveBeenCalled()
    expect(store.createFolder('empty', 'Brand').parentId).toBe('empty')
    store.renameFolder('brand', 'Brand')
    store.dispose()
  })

  it('deletes only empty folders, including pending upload reservations', () => {
    const store = createFilePickerMock()
    const snapshot = store.getFolders()
    expect(() => store.removeFolder('campaigns')).toThrow('not empty')
    expect(() => store.removeFolder('logos')).toThrow('not empty')
    store.pendingUploads.set('upload-1', 'empty')
    expect(() => store.removeFolder('empty')).toThrow('not empty')
    expect(store.getFolders()).toBe(snapshot)
    store.renameFolder('empty', 'Upload target')
    expect(store.pendingUploads.get('upload-1')).toBe('empty')
    store.pendingUploads.delete('upload-1')
    store.removeFolder('empty')
    expect(store.hasFolder('empty')).toBe(false)
    expect(store.hasFolder(null)).toBe(true)
    const replacement = store.createFolder(null, 'Upload target')
    expect(replacement.id).not.toBe('empty')
    store.dispose()
  })
})
