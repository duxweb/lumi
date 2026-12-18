// @vitest-environment jsdom
import type { ReactNode } from 'react'
import type { LumiListPagePager } from '../src/react/pages/LumiListPage.js'
import { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LumiContentList } from '../src/react/pages/LumiContentList.js'
import { LumiListPage } from '../src/react/pages/LumiListPage.js'
import { LumiPage } from '../src/react/pages/LumiPage.js'

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const rows = ['One', 'Two', 'Three'].map(name => ({ slug: name, name, summary: `About ${name}`, body: `Read ${name}`, category: 'Guides', time: 'Monday' }))
const content = { rowKey: 'slug', titleField: 'name', descriptionField: 'summary', metaField: 'category', timeField: 'time' }
const renderBody = (row: typeof rows[number], index: number) => `${row.body} at ${index}`

let host: HTMLDivElement
let root: ReturnType<typeof createRoot>

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

async function mount(node: ReactNode): Promise<void> {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await act(async () => root.render(node))
}

function button(label: string): HTMLButtonElement {
  return [...host.querySelectorAll('button')].find(item => item.textContent?.includes(label))!
}

describe('content list', () => {
  it('owns the heading, single menu and ordered metadata independently of the body', async () => {
    const records = rows.map((row, index) => ({ ...row, source: index ? ' ' : 'Library', size: index ? '' : '20 words' }))
    await mount(
      <LumiContentList
        {...content}
        rows={records}
        sourceField="source"
        sizeField="size"
        getStatus={row => ({ label: row.source.trim() ? 'Ready' : '', tone: 'success' })}
        getAvailability={row => ({ label: row.size ? 'Enabled' : '', active: Boolean(row.size) })}
        getActions={row => row.size ? [{ key: 'edit', label: 'Edit', icon: 'edit', onSelect: vi.fn() }] : []}
        renderBody={renderBody}
      />,
    )
    expect(host.querySelector('article h2')?.textContent).toBe('One')
    expect(host.querySelectorAll('article header button')).toHaveLength(1)
    expect(host.querySelector('article header a')).toBeNull()
    const metadata = host.querySelector('.lumi-content-list__metadata')!
    expect(Array.from(metadata.children, child => child.textContent)).toEqual(['Ready', 'Enabled', '', 'Library', '20 words'])
    expect(metadata.firstElementChild?.getAttribute('data-tone')).toBe('success')
    expect(metadata.querySelector('.lumi-collection-status')).not.toBeNull()
    expect(host.querySelector('.lumi-content-list__body')?.textContent).toBe('Read One at 0')
    await act(async () => button('About Two').click())
    expect(host.querySelector('article h2')?.textContent).toBe('Two')
    expect(host.querySelector('article header button')).toBeNull()
    expect(host.querySelector('.lumi-content-list__metadata')).toBeNull()
    expect(host.querySelector('.lumi-content-list__body')?.textContent).toBe('Read Two at 1')
  })

  it('keeps the same editable search across empty, loading, error and populated states', async () => {
    const onChange = vi.fn()
    const state = { kind: 'error' as const, title: 'Unavailable', reason: 'Disconnected', nextStep: 'Try again' }
    const render = (mode: string, value: string) => (
      <LumiContentList
        {...content}
        rows={mode === 'empty' ? [] : rows}
        pager={{ page: 1, pageSize: 3, total: 3, loading: mode === 'loading', onPageChange: vi.fn() }}
        state={mode === 'error' ? state : undefined}
        search={{ value, placeholder: 'Find documents', onChange }}
        sizeField="count"
      />
    )
    await mount(render('empty', ''))
    const input = host.querySelector<HTMLInputElement>('input[type="search"]')!
    expect(input.placeholder).toBe('Find documents')
    input.focus()
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    let query = ''
    for (const mode of ['empty', 'loading', 'error', 'populated']) {
      await act(async () => root.render(render(mode, query)))
      expect(document.activeElement).toBe(input)
      expect(input.disabled).toBe(false)
      expect(input.value).toBe(query)
      query += 'a'
      await act(async () => {
        setValue.call(input, query)
        input.dispatchEvent(new Event('input', { bubbles: true }))
      })
      expect(onChange).toHaveBeenLastCalledWith(query)
    }
    expect(host.querySelector('.lumi-content-list__body')?.textContent).toBe('About One')
    expect(host.querySelector('.lumi-content-list__metadata')).toBeNull()
  })

  it('uses one pager in the native custom results surface and steps across pages in both directions', async () => {
    const changePage = vi.fn()
    const clickRow = vi.fn()
    function Reader() {
      const [page, setPage] = useState(1)
      const [activeRow, setActiveRow] = useState<typeof rows[number]>()
      const pager = {
        page,
        pageSize: 2,
        total: rows.length,
        onPageChange: (next: number) => {
          changePage(next)
          setPage(next)
        },
      }
      const results = (
        <LumiContentList
          {...content}
          rows={rows.slice((page - 1) * 2, page * 2)}
          pager={pager}
          activeRow={activeRow}
          onActiveRowChange={setActiveRow}
          onRowClick={clickRow}
          renderBody={renderBody}
        />
      )
      return <LumiPage><LumiListPage title="Documents" results={results} /></LumiPage>
    }
    await mount(<Reader />)
    expect(host.querySelector('.lumi-admin-page > .lumi-admin-page.lumi-list-page > .lumi-list-page__surface[data-layout="custom"] > .lumi-list-page__results > .lumi-content-list')).not.toBeNull()
    expect(host.querySelectorAll('[data-slot="pagination-controls"]')).toHaveLength(1)
    expect(host.querySelector('table')).toBeNull()
    expect(button('About One').textContent).toContain('GuidesMonday')
    expect(button('Previous item').disabled).toBe(true)
    await act(async () => button('About Two').click())
    expect(clickRow).toHaveBeenCalledWith(rows[1])
    expect(host.querySelector('article')?.textContent).toContain('Read Two at 1')
    expect(changePage).not.toHaveBeenCalled()
    await act(async () => button('Next item').click())
    expect(host.textContent).toContain('Read Three at 0')
    expect(host.textContent).toContain('3 / 3')
    expect(button('Next item').disabled).toBe(true)
    await act(async () => button('Previous item').click())
    expect(button('About Two').getAttribute('aria-current')).toBe('true')
    expect(changePage.mock.calls).toEqual([[2], [1]])
    expect(clickRow).toHaveBeenCalledTimes(1)
  })

  it('hides placeholder details during a page change and respects disabled and page size controls', async () => {
    const onPageChange = vi.fn()
    const onActiveRowChange = vi.fn()
    const pager: LumiListPagePager = { page: 1, pageSize: 2, total: 3, pageSizeOptions: [5, 10], onPageChange }
    const render = (options: Partial<LumiListPagePager>, records = rows.slice(0, 2)) => (
      <LumiContentList {...content} rows={records} pager={{ ...pager, ...options }} onActiveRowChange={onActiveRowChange} renderBody={renderBody} />
    )
    await mount(render({ disabled: true }))
    expect(button('About Two').disabled).toBe(true)
    expect(button('Next item').disabled).toBe(true)
    expect(host.querySelector('[data-slot="pagination-page-size-label"]')).toBeNull()
    await act(async () => root.render(render({ onPageSizeChange: vi.fn() })))
    expect(host.querySelector('[data-slot="pagination-page-size-label"]')?.textContent).toContain('2')
    await act(async () => host.querySelector<HTMLElement>('[aria-label="Page 2"]')!.click())
    expect(onPageChange).toHaveBeenCalledWith(2)
    await act(async () => root.render(render({ page: 2, loading: true })))
    expect(host.querySelector('article')).toBeNull()
    expect(host.querySelector('.lumi-content-list[aria-busy="true"]')).not.toBeNull()
    expect(onActiveRowChange.mock.calls).toEqual([[rows[0]]])
    await act(async () => root.render(render({ page: 2 }, rows.slice(2))))
    expect(host.textContent).toContain('Read Three')
    expect(onActiveRowChange).toHaveBeenLastCalledWith(rows[2])
  })

  it('retries a failed backward step onto a short page and clears an empty result', async () => {
    const onPageChange = vi.fn()
    const onActiveRowChange = vi.fn()
    const onAction = vi.fn()
    const state = { kind: 'error' as const, title: 'Unavailable', reason: 'Disconnected', nextStep: 'Try again', actionLabel: 'Retry', onAction }
    const render = (page: number, records: typeof rows, status?: 'loading' | 'error') => (
      <LumiContentList
        {...content}
        rows={records}
        pager={{ page, pageSize: 5, total: 6, loading: status === 'loading', onPageChange }}
        state={status === 'error' ? state : undefined}
        onActiveRowChange={onActiveRowChange}
        renderBody={renderBody}
      />
    )
    await mount(render(2, rows.slice(2)))
    await act(async () => button('Previous item').click())
    expect(onPageChange).toHaveBeenCalledWith(1)
    await act(async () => root.render(render(1, rows.slice(2), 'loading')))
    await act(async () => root.render(render(1, rows.slice(2), 'error')))
    expect(host.querySelector('[role="alert"]')?.textContent).toContain('Unavailable')
    expect(host.querySelector('article')).toBeNull()
    await act(async () => button('Retry').click())
    expect(onAction).toHaveBeenCalledOnce()
    await act(async () => root.render(render(1, rows.slice(0, 2))))
    expect(host.textContent).toContain('Read Two at 1')
    await act(async () => root.render(render(1, [])))
    expect(host.textContent).toContain('No results')
    expect(host.querySelector('article')).toBeNull()
    expect(onActiveRowChange).toHaveBeenLastCalledWith(undefined)
  })

  it('supports local reading, return and replacement data keyed by slug', async () => {
    const render = (records: typeof rows) => <LumiContentList {...content} rows={records} renderBody={renderBody} />
    await mount(render(rows))
    expect(host.querySelector('[data-slot="pagination-controls"]')).toBeNull()
    await act(async () => button('About Two').click())
    expect(host.querySelector('[data-reading]')).not.toBeNull()
    await act(async () => button('Back to list').click())
    expect(host.querySelector('[data-reading]')).toBeNull()
    await act(async () => root.render(render(rows.map(row => ({ ...row, body: `${row.body} again` })))))
    expect(host.textContent).toContain('Read Two again')
    await act(async () => button('Previous item').click())
    expect(host.textContent).toContain('Read One again')
  })
})
