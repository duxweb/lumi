// @vitest-environment jsdom
import type { ReactElement } from 'react'
import type { TableColumn } from '../src/catalog/types-public.js'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LumiTable } from '../src/components/display.js'

const rows = [{ id: 1, a: 'A1', b: 'B1', c: 'C1', d: 'D1', e: 'E1' }, { id: 2, a: 'A2', b: 'B2', c: 'C2', d: 'D2', e: 'E2' }]
const columns: TableColumn[] = [
  { field: 'a', label: 'A' },
  { field: 'b', label: 'B', fixed: 'right' },
  { field: 'c', label: 'C', fixed: 'left' },
  { field: 'd', label: 'D' },
  { field: 'e', label: 'E', fixed: 'right' },
]

let cleanup: (() => Promise<void>) | undefined
afterEach(async () => {
  await cleanup?.()
  cleanup = undefined
  vi.restoreAllMocks()
})

// jsdom has no layout: header cells are 100px wide unless a test says otherwise.
function cellWidths(width: (cell: Element) => number = () => 100): void {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const w = this instanceof HTMLTableCellElement ? width(this) : 0
    return { width: w, height: 0, x: 0, y: 0, top: 0, left: 0, right: w, bottom: 0, toJSON: () => ({}) } as DOMRect
  })
}

function scrollMetrics(scrollWidth: number, clientWidth: number): void {
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return this.classList.contains('lumi-scroll-area__viewport') ? scrollWidth : 0
  })
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return this.classList.contains('lumi-scroll-area__viewport') ? clientWidth : 0
  })
}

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

function pins(cells: Iterable<Element>): string[] {
  return Array.from(cells, (cell) => {
    const el = cell as HTMLElement
    return `${el.textContent?.trim() || '·'}:${el.dataset.fixed ?? '-'}${el.dataset.fixedEdge ? '|edge' : ''}`
  })
}

describe('table fixed columns', () => {
  it('gathers pinned columns at their edge and stacks each group without overlap', async () => {
    cellWidths()
    scrollMetrics(1000, 400)
    const container = await mount(<LumiTable rows={rows} columns={columns} selectable selectedKeys={[]} />)
    const head = container.querySelector('thead tr')!
    // The selection box joins the left group; free columns keep their order.
    expect(pins(head.children)).toEqual(['·:start', 'C:start|edge', 'A:-', 'D:-', 'B:end|edge', 'E:end'])
    const [select, c, , , b, e] = Array.from(head.children) as HTMLElement[]
    expect(select!.style.insetInlineStart).toBe('var(--lumi-fixed-start-0, 0px)')
    expect(c!.style.insetInlineStart).toBe('var(--lumi-fixed-start-1, 0px)')
    expect(b!.style.insetInlineEnd).toBe('var(--lumi-fixed-end-1, 0px)')
    expect(e!.style.insetInlineEnd).toBe('var(--lumi-fixed-end-0, 0px)')
    // Body rows carry the same pins as the header.
    for (const row of container.querySelectorAll('tbody tr'))
      expect(pins(row.children).map(pin => pin.split(':')[1])).toEqual(['start', 'start|edge', '-', '-', 'end|edge', 'end'])
    const table = container.querySelector<HTMLTableElement>('table[data-slot="table"]')!
    expect(table.style.getPropertyValue('--lumi-fixed-start-0')).toBe('0px')
    expect(table.style.getPropertyValue('--lumi-fixed-start-1')).toBe('100px')
    expect(table.style.getPropertyValue('--lumi-fixed-end-0')).toBe('0px')
    expect(table.style.getPropertyValue('--lumi-fixed-end-1')).toBe('100px')
    const box = table.closest<HTMLElement>('.lumi-scroll-area__viewport')!
    expect(box.style.getPropertyValue('--lumi-fixed-start-width')).toBe('200px')
    expect(box.style.getPropertyValue('--lumi-fixed-end-width')).toBe('200px')
  })

  it('stacks pins using fractional layout widths before a host applies zoom or transforms', async () => {
    cellWidths(() => 105)
    const style = document.createElement('style')
    style.textContent = 'th[data-fixed] { box-sizing: border-box; width: 84.25px; }'
    document.head.append(style)
    try {
      const container = await mount(<LumiTable rows={rows} columns={columns} selectable selectedKeys={[]} />)
      const table = container.querySelector('table')!
      expect(table.style.getPropertyValue('--lumi-fixed-start-1')).toBe('84.25px')
      expect(table.style.getPropertyValue('--lumi-fixed-end-1')).toBe('84.25px')
    }
    finally {
      style.remove()
    }
  })

  it('flags each side only while columns are hidden under it', async () => {
    cellWidths()
    scrollMetrics(1000, 400)
    const container = await mount(<LumiTable rows={rows} columns={columns} />)
    const box = container.querySelector<HTMLElement>('.lumi-scroll-area__viewport')!
    expect(box.hasAttribute('data-overflow-start')).toBe(false)
    expect(box.hasAttribute('data-overflow-end')).toBe(true)
    const scrollTo = async (left: number): Promise<void> => {
      box.scrollLeft = left
      await act(async () => box.dispatchEvent(new Event('scroll')))
    }
    await scrollTo(300)
    expect([box.hasAttribute('data-overflow-start'), box.hasAttribute('data-overflow-end')]).toEqual([true, true])
    await scrollTo(600)
    expect([box.hasAttribute('data-overflow-start'), box.hasAttribute('data-overflow-end')]).toEqual([true, false])
  })

  it('shows no divider flag when the table fits', async () => {
    cellWidths()
    scrollMetrics(400, 400)
    const container = await mount(<LumiTable rows={rows} columns={columns} />)
    const box = container.querySelector<HTMLElement>('.lumi-scroll-area__viewport')!
    expect(box.hasAttribute('data-overflow-start')).toBe(false)
    expect(box.hasAttribute('data-overflow-end')).toBe(false)
  })

  it('splits the total row along the pinned groups so it lines up with the columns', async () => {
    cellWidths()
    scrollMetrics(1000, 400)
    const container = await mount(<LumiTable rows={rows} columns={columns} selectable selectedKeys={[]} totals={[{ label: 'Total', value: '$9' }]} />)
    const cells = Array.from(container.querySelectorAll<HTMLTableCellElement>('tfoot tr td'))
    expect(cells.map(cell => [cell.colSpan, cell.dataset.fixed ?? '-', cell.dataset.fixedEdge ?? '-'])).toEqual([
      [2, 'start', 'start'],
      [2, '-', '-'],
      [1, 'end', 'end'],
      [1, 'end', '-'],
    ])
    expect(cells[0]!.style.insetInlineStart).toBe('var(--lumi-fixed-start-0, 0px)')
    expect(cells[2]!.style.insetInlineEnd).toBe('var(--lumi-fixed-end-1, 0px)')
    expect(cells.map(cell => cell.textContent)).toEqual(['', '', 'Total', '$9'])
  })

  it('measures a body row when the header is hidden', async () => {
    // A visually hidden header is laid out off the grid: its cells have no width.
    cellWidths(cell => cell.closest('thead') ? 0 : 80)
    scrollMetrics(1000, 400)
    const container = await mount(<LumiTable rows={rows} columns={columns} showHeader={false} />)
    const table = container.querySelector<HTMLTableElement>('table[data-slot="table"]')!
    expect(table.style.getPropertyValue('--lumi-fixed-end-1')).toBe('80px')
  })

  it('leaves a table without pinned columns as it was', async () => {
    cellWidths()
    scrollMetrics(1000, 400)
    const plain = columns.map(({ fixed: _fixed, ...column }) => column)
    const container = await mount(<LumiTable rows={rows} columns={plain} columnOrder={['e', 'a', 'b', 'c', 'd']} totals={[{ label: 'Total', value: '$9' }]} />)
    expect(Array.from(container.querySelectorAll('thead th'), cell => cell.textContent)).toEqual(['E', 'A', 'B', 'C', 'D'])
    expect(container.querySelector('[data-fixed]')).toBeNull()
    expect(container.querySelector('table')!.getAttribute('style')).toBeNull()
    expect(container.querySelector('.lumi-scroll-area__viewport')!.hasAttribute('data-overflow-end')).toBe(false)
    const footer = Array.from(container.querySelectorAll<HTMLTableCellElement>('tfoot td'))
    expect(footer.map(cell => cell.colSpan)).toEqual([4, 1])
  })
})
