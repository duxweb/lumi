// @vitest-environment jsdom
// A list's footer offers page sizes: a new size asks once for the first page
// under the same filters, and a display-only grid offers none.
import type { DataProvider, Filter } from '@duxweb/lumi'
import type { PropsWithChildren } from 'react'
import type { AdminManifest } from '../src/catalog.js'
import { createLumi } from '@duxweb/lumi'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { createMemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createAdmin, LumiDataGrid } from '../src/react/index.js'

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

interface ListCall { pagination?: { page: number, pageSize: number }, filters?: Filter[] }
const calls: ListCall[] = []
const dataProvider = {
  async getList({ pagination, filters }: ListCall) {
    calls.push({ pagination, filters })
    const size = pagination?.pageSize ?? 10
    const page = pagination?.page ?? 1
    return { data: [{ id: `${page}-${size}`, message: `row ${page}/${size}` }], total: 45 }
  },
  async getOne() { return { data: {} } },
  async create() { return { data: {} } },
  async update() { return { data: {} } },
  async deleteOne() { return { data: {} } },
  async custom() { return { data: {} } },
} as unknown as DataProvider

function listManifest(extra: Record<string, unknown> = {}): AdminManifest {
  return {
    app: { id: 'logs', title: 'Logs' },
    routes: [{
      name: 'logs',
      path: '/logs',
      page: {
        spec: {
          root: 'list',
          elements: {
            list: {
              type: 'ListPage',
              props: {
                title: 'Logs',
                resource: 'logs',
                statePath: '/list',
                search: false,
                filters: [{ field: 'level', operator: 'eq', value: 'error' }],
                columns: [{ field: 'message', label: 'Message' }],
                ...extra,
              },
              children: [],
            },
          },
        } as never,
      },
    }],
  }
}

// jsdom lacks what the select's list measures and scrolls with.
Element.prototype.scrollIntoView ??= () => {}

const mounted: Array<() => void> = []
afterEach(() => {
  mounted.splice(0).forEach(stop => stop())
  calls.length = 0
})

async function settled<T>(check: () => T): Promise<T> {
  const environment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
  environment.IS_REACT_ACT_ENVIRONMENT = false
  try {
    return await vi.waitFor(check)
  }
  finally {
    environment.IS_REACT_ACT_ENVIRONMENT = true
  }
}

function sizeSelect(): HTMLElement | null {
  return document.querySelector<HTMLElement>('.lumi-data-grid__pagination [aria-label="Page size"]')
}

// Keyboard, as a person tabbing to the footer would: open, then pick.
async function choose(size: number | string): Promise<void> {
  const trigger = sizeSelect()!
  await act(async () => {
    trigger.focus()
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
  })
  const option = await settled(() => {
    const found = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find(node => node.textContent?.trim() === String(size))
    if (!found)
      throw new Error(`no ${size} option`)
    return found
  })
  await act(async () => {
    option.focus()
    option.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
  })
  if (size === 'Custom')
    await settled(() => expect(customInput()).not.toBeNull())
}

async function mountList(extra?: Record<string, unknown>): Promise<void> {
  const admin = createAdmin({
    context: createLumi({ dataProvider }),
    manifest: listManifest(extra),
    shell: ({ children }: PropsWithChildren) => <main>{children}</main>,
    createRouter: routes => createMemoryRouter(routes, { initialEntries: ['/logs'] }),
  })
  await admin.ready()
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  await act(async () => root.render(<admin.App />))
  mounted.push(() => {
    act(() => root.unmount())
    container.remove()
    admin.dispose()
  })
  await settled(() => expect(document.body.textContent).toContain('row 1/20'))
}

function customInput(): HTMLInputElement | null {
  return document.querySelector('input[aria-label="Custom rows per page"]')
}

async function typeSize(value: string): Promise<void> {
  const input = customInput()!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

async function press(key: 'Enter' | 'Escape'): Promise<void> {
  await act(async () => {
    const input = customInput()!
    // jsdom does not turn Enter into an implicit form submission.
    if (key === 'Enter')
      input.form!.requestSubmit()
    else
      input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  })
}

describe('a list page\'s page size', () => {
  it('offers sizes by default and reloads the first page once with the same filters', async () => {
    await mountList()
    expect(sizeSelect()).not.toBeNull()

    const third = document.querySelector<HTMLElement>('[aria-label="Page 3"]')!
    await act(async () => third.click())
    await settled(() => expect(document.body.textContent).toContain('row 3/20'))

    const before = calls.length
    await choose(50)
    await settled(() => expect(document.body.textContent).toContain('row 1/50'))
    expect(calls.slice(before)).toEqual([{ pagination: { page: 1, pageSize: 50 }, filters: [{ field: 'level', operator: 'eq', value: 'error' }] }])

    // All 45 records fit one page; the size can still go back.
    expect(sizeSelect()).not.toBeNull()
    await choose(20)
    await settled(() => expect(document.body.textContent).toContain('row 1/20'))
  })

  it('commits a custom size once on page one and can return to the default 30 preset', async () => {
    await mountList()
    await act(async () => document.querySelector<HTMLElement>('[aria-label="Page 2"]')!.click())
    await settled(() => expect(document.body.textContent).toContain('row 2/20'))
    const before = calls.length
    const filters = calls[0]!.filters
    await choose('Custom')
    await typeSize('17')
    expect(calls).toHaveLength(before)
    await press('Enter')
    await settled(() => expect(document.body.textContent).toContain('row 1/17'))
    expect(calls.slice(before)).toEqual([{ pagination: { page: 1, pageSize: 17 }, filters }])

    await choose('Custom')
    await typeSize('17')
    await press('Enter')
    expect(calls).toHaveLength(before + 1)
    await choose(30)
    await settled(() => expect(document.body.textContent).toContain('row 1/30'))
    expect(calls.slice(before + 1)).toEqual([{ pagination: { page: 1, pageSize: 30 }, filters }])
  })

  it('rejects invalid sizes, cancels with Escape and applies only the confirmed draft', async () => {
    await mountList()
    const before = calls.length
    await choose('Custom')
    for (const value of ['0', '1.5', '-2', '9007199254740992']) {
      await typeSize(value)
      await press('Enter')
      expect(customInput()).not.toBeNull()
      expect(calls).toHaveLength(before)
    }
    await typeSize('19')
    await press('Escape')
    expect(customInput()).toBeNull()
    expect(document.body.textContent).toContain('row 1/20')
    await choose('Custom')
    await typeSize('23')
    expect(calls).toHaveLength(before)
    const confirm = [...document.querySelectorAll('button')].find(button => (button.getAttribute('aria-label') ?? button.textContent?.trim()) === 'Confirm')
    await act(async () => confirm!.click())
    await settled(() => expect(document.body.textContent).toContain('row 1/23'))
    expect(calls.slice(before)).toEqual([{ pagination: { page: 1, pageSize: 23 }, filters: calls[0]!.filters }])
  })

  it('leaves the size out when the list opts out', async () => {
    await mountList({ pageSizeOptions: false })
    expect(sizeSelect()).toBeNull()
    expect(document.querySelector('[aria-label="Page 3"]')).not.toBeNull()
  })

  it('leaves the size out of a grid that cannot change it', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    mounted.push(() => {
      act(() => root.unmount())
      container.remove()
    })
    await act(async () => root.render(
      <LumiDataGrid rows={[{ id: 1 }]} columns={[{ field: 'id', label: 'ID' }]} page={1} pageSize={15} total={1} pageSizeOptions={[10, 20]} onPageChange={() => {}} />,
    ))
    expect(sizeSelect()).toBeNull()

    await act(async () => root.render(
      <LumiDataGrid rows={[{ id: 1 }]} columns={[{ field: 'id', label: 'ID' }]} page={1} pageSize={15} total={1} pageSizeOptions={[10, 20]} onPageChange={() => {}} onPageSizeChange={() => {}} />,
    ))
    expect(sizeSelect()).not.toBeNull()
  })
})
