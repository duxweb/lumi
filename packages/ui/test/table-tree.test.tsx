// @vitest-environment jsdom
import type { ReactElement } from 'react'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LumiTable, LumiTableScrollOwner } from '../src/components/display.js'

let cleanup: (() => Promise<void>) | undefined

afterEach(async () => {
  await cleanup?.()
  cleanup = undefined
})

async function mount(element: ReactElement): Promise<HTMLElement> {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  await act(async () => root.render(element))
  cleanup = async () => {
    await act(async () => root.unmount())
    container.remove()
  }
  return container
}

const columns = [{ field: 'name', label: 'Name' }, { field: 'sort', label: 'Sort' }]
const rows = [
  { id: 1, name: 'Head office', sort: 10, children: [
    { id: 2, name: 'Engineering', sort: 20, children: [{ id: 4, name: 'Platform', sort: 21 }] },
    { id: 3, name: 'Operations', sort: 30 },
  ] },
  { id: 5, name: 'Finance', sort: 40 },
]

const names = (host: HTMLElement): string[] => Array.from(host.querySelectorAll('tbody tr'), row => row.querySelector('td')?.textContent?.trim() ?? '')
function guides(host: HTMLElement, name: string): string[] {
  const row = Array.from(host.querySelectorAll('tbody tr')).find(tr => tr.querySelector('td')?.textContent?.trim() === name)!
  return Array.from(row.querySelectorAll('.lumi-table-tree__guide'), guide => (guide as HTMLElement).dataset.guide ?? '')
}

describe('table presentation', () => {
  it.each(Array.from({ length: 16 }, (_, mask) => ({
    striped: Boolean(mask & 1),
    columnDividers: Boolean(mask & 2),
    headerBold: Boolean(mask & 4),
    hoverHighlight: Boolean(mask & 8),
  })))('isolates table styles %o from nested tables and detail rows', async (style) => {
    const host = await mount(
      <LumiTable
        {...style}
        bordered={false}
        rows={rows}
        columns={columns}
        expandedKeys={[1]}
        renderExpandedRow={() => <LumiTable rows={rows} columns={columns} />}
      />,
    )
    const table = host.querySelector('table')!
    expect(table.hasAttribute('data-striped')).toBe(style.striped)
    expect(table.hasAttribute('data-column-dividers')).toBe(style.columnDividers)
    expect(table.hasAttribute('data-header-bold')).toBe(style.headerBold)
    expect(table.hasAttribute('data-hover-highlight')).toBe(style.hoverHighlight)
    expect(table.closest('[data-table-bordered]')).toBeNull()
    expect(table.querySelector('table')?.matches('[data-striped], [data-column-dividers], [data-header-bold], [data-hover-highlight]')).toBe(false)
    expect(Array.from(table.tBodies[0]!.rows, row => row.hasAttribute('data-stripe'))).toEqual([false, false, style.striped])
    expect(host.querySelector('[striped], [columndividers], [headerbold], [hoverhighlight]')).toBeNull()
  })

  it('stripes visible tree records rather than sibling indexes or placeholder rows', async () => {
    const host = await mount(
      <>
        <LumiTable striped tree defaultExpandDepth={2} rows={rows} columns={columns} />
        <LumiTable striped loading rows={rows} columns={columns} />
        <LumiTable striped rows={[]} columns={columns} />
      </>,
    )
    const stripes = (): string[] => Array.from(host.querySelectorAll('tr[data-stripe]'), row => row.querySelector('td')?.textContent?.trim() ?? '')
    expect(stripes()).toEqual(['Engineering', 'Operations'])
    await act(async () => host.querySelectorAll<HTMLButtonElement>('.lumi-table-tree__toggle')[1]!.click())
    expect(stripes()).toEqual(['Engineering', 'Finance'])
  })

  it('uses a frame by default and supports larger cells without leaking props to the DOM', async () => {
    const view = await mount(<LumiTable rows={rows} columns={columns} size="lg" />)
    const frame = view.querySelector('[data-table-bordered]')
    expect(frame?.getAttribute('data-table-size')).toBe('lg')
    expect(frame?.hasAttribute('bordered')).toBe(false)
    expect(frame?.querySelector('table')).toBeTruthy()
  })

  it('does not double-frame an owned grid or an explicitly unframed table', async () => {
    const view = await mount(
      <>
        <LumiTableScrollOwner><LumiTable rows={rows} columns={columns} /></LumiTableScrollOwner>
        <LumiTable rows={rows} columns={columns} bordered={false} />
      </>,
    )
    expect(view.querySelector('[data-table-bordered]')).toBeNull()
    expect(view.querySelector('[data-table-size="md"]')).toBeTruthy()
  })
})

describe('tree table', () => {
  it('shows top-level rows and opens a row from its +/- box', async () => {
    const host = await mount(<LumiTable tree rows={rows} columns={columns} />)
    expect(names(host)).toEqual(['Head office', 'Finance'])
    // The control sits in the first column only, and only on rows with sub-rows.
    expect(host.querySelectorAll('.lumi-table-tree__toggle')).toHaveLength(1)

    const toggle = host.querySelector<HTMLButtonElement>('.lumi-table-tree__toggle')!
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    await act(async () => toggle.click())
    expect(names(host)).toEqual(['Head office', 'Engineering', 'Operations', 'Finance'])
    expect(toggle.getAttribute('aria-expanded')).toBe('true')

    await act(async () => toggle.click())
    expect(names(host)).toEqual(['Head office', 'Finance'])
  })

  it('opens levels by default and draws connectors per level', async () => {
    const host = await mount(<LumiTable tree defaultExpandDepth={2} rows={rows} columns={columns} />)
    expect(names(host)).toEqual(['Head office', 'Engineering', 'Platform', 'Operations', 'Finance'])
    expect(guides(host, 'Head office')).toEqual(['stem'])
    expect(guides(host, 'Engineering')).toEqual(['tee', 'stem'])
    // Engineering has a later sibling, so its column keeps a line beside Platform.
    expect(guides(host, 'Platform')).toEqual(['line', 'end'])
    expect(guides(host, 'Operations')).toEqual(['end'])
    expect(guides(host, 'Finance')).toEqual([])
  })

  it('reports the open keys and follows controlled ones', async () => {
    const onExpandedChange = vi.fn()
    const host = await mount(<LumiTable tree expandedKeys={[1]} onExpandedChange={onExpandedChange} rows={rows} columns={columns} />)
    expect(names(host)).toEqual(['Head office', 'Engineering', 'Operations', 'Finance'])
    const engineering = host.querySelectorAll<HTMLButtonElement>('.lumi-table-tree__toggle')[1]!
    await act(async () => engineering.click())
    expect(onExpandedChange).toHaveBeenCalledWith([1, 2])
    // Controlled: nothing moves until the host passes the new keys.
    expect(names(host)).toEqual(['Head office', 'Engineering', 'Operations', 'Finance'])
  })

  it('reads sub-rows from childrenField and selects them like any row', async () => {
    const onSelectionChange = vi.fn()
    const nested = [{ id: 'a', name: 'Parent', items: [{ id: 'b', name: 'Child' }] }]
    const host = await mount(<LumiTable tree childrenField="items" defaultExpandDepth={1} selectable onSelectionChange={onSelectionChange} rows={nested} columns={columns} />)
    expect(names(host).length).toBe(2)
    const boxes = host.querySelectorAll<HTMLButtonElement>('tbody [role="checkbox"]')
    await act(async () => boxes[1]!.click())
    // Selecting a child leaves its parent alone.
    expect(onSelectionChange).toHaveBeenLastCalledWith(['b'])
  })

  it('leaves a plain table untouched', async () => {
    const host = await mount(<LumiTable rows={rows} columns={columns} />)
    expect(names(host)).toEqual(['Head office', 'Finance'])
    expect(host.querySelector('.lumi-table-tree')).toBeNull()
  })

  it('keeps expanded tree rows out of pinned-column hover tint and lets inline edit hover cover its pencil icon without shifting columns', () => {
    const css = readFileSync(resolve(import.meta.dirname, '../src/style.css'), 'utf8')
    expect(css).toContain('[data-slot="table-row"]:is(:hover, :has([aria-expanded="true"]:not(.lumi-table-tree__toggle))) > td[data-fixed]')
    const editRuleStart = css.indexOf('.lumi-inline-edit__value {')
    expect(editRuleStart).toBeGreaterThan(-1)
    const editRule = css.slice(editRuleStart, css.indexOf('}', editRuleStart))
    expect(editRule).toContain('max-width: calc(100% + 2 * var(--lumi-space-2));')
    expect(editRule).toContain('cursor: pointer;')
    const editorRuleStart = css.indexOf('.lumi-inline-edit__editor {')
    expect(editorRuleStart).toBeGreaterThan(-1)
    const editorRule = css.slice(editorRuleStart, css.indexOf('}', editorRuleStart))
    expect(editorRule).toContain('position: absolute;')
  })
})

describe('flat row details', () => {
  it('renders details on demand across visible cells including selection', async () => {
    const renderDetail = vi.fn(row => String(row.name))
    const change = vi.fn()
    const host = await mount(<LumiTable columns={columns} rows={rows} selectable renderExpandedRow={renderDetail} onExpandedChange={change} />)
    const toggle = host.querySelector<HTMLButtonElement>('tbody button[aria-expanded]')!
    expect(renderDetail).not.toHaveBeenCalled()
    await act(async () => toggle.click())
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(change).toHaveBeenCalledWith([1])
    const cell = host.querySelector<HTMLTableCellElement>('tr[data-detail] td')!
    expect(cell.colSpan).toBe(3)
    expect(cell.textContent).toBe('Head office')
    expect(host.querySelectorAll('tbody tr')).toHaveLength(3)
    await act(async () => toggle.click())
    expect(host.querySelector('tr[data-detail]')).toBeNull()
  })

  it('follows the controlled key when rows move or columns are hidden', async () => {
    const host = await mount(<LumiTable columns={columns} visibleColumns={['name']} rows={[...rows].reverse()} expandedKeys={[5]} renderExpandedRow={row => String(row.name)} />)
    const cell = host.querySelector<HTMLTableCellElement>('tbody tr:first-child + tr[data-detail] td')!
    expect(cell.colSpan).toBe(1)
    expect(cell.textContent).toBe('Finance')
  })
})
