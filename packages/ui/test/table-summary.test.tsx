// @vitest-environment jsdom
import type { TableProps } from '../src/catalog/types-public.js'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { EMPTY_TEXT, LumiTable } from '../src/components/display.js'
import { LumiUiTextProvider } from '../src/components/text.js'

const columns: TableProps['columns'] = [
  { field: 'name', bold: true, fixed: 'left' },
  { field: 'amount', kind: 'number', precision: 2, prefix: '$', thousands: true, summary: 'sum', align: 'right' },
  { field: 'rate', kind: 'percent', precision: 2, summary: 'avg', suffix: '%' },
  { field: 'points', kind: 'number', precision: 2, suffix: '%', summary: 'avg' },
  { field: 'price', kind: 'currency', currency: 'USD', summary: 'max' },
  { field: 'min', kind: 'number', summary: 'min' },
  { field: 'count', kind: 'percent', precision: 2, prefix: 'x', suffix: '%', summary: 'count', fixed: 'right' },
  { field: 'actions', kind: 'actions', fixed: 'right', summary: 'none' },
]
const rows = [
  { id: 1, name: 'Riley', amount: '9007199254740993.004', rate: '0.856', points: 85.6, price: '999.995', min: '-0.08', count: 0 },
  { id: 2, name: 'Jo', amount: '-0.006', rate: 0, points: 0, price: 0, min: 0, count: '0.2' },
  { id: 3, name: 'Lee', amount: 'invalid', rate: null, points: '', min: null, count: 'not numeric' },
]
function render(options: Partial<TableProps> = {}): HTMLTableElement {
  const host = document.createElement('div')
  host.innerHTML = renderToStaticMarkup(<LumiTable columns={columns} rows={rows} {...options} />)
  return host.querySelector('table')!
}
function values(table: HTMLTableElement, kind = 'page'): string[] {
  return Array.from(table.querySelectorAll(`tfoot tr[data-summary="${kind}"] td`), cell => cell.textContent ?? '')
}

describe('per-column table summaries', () => {
  it('preserves the default display, legacy totals and the separate summary text', () => {
    const table = render({ summary: 'Invoice', totals: [{ label: 'Outstanding', value: '12', emphasis: true }] })
    expect(table.querySelector('[data-summary], [data-summary-fixed], thead [data-bold]')).toBeNull()
    expect(table.querySelector('tfoot [data-emphasis] [data-slot="table-total"]')?.textContent).toBe('12')
    expect(table.closest('[data-table-size]')?.querySelector('[data-slot="table-summary"]')?.textContent).toBe('Invoice')
    expect(table.querySelectorAll('tbody [data-bold]')).toHaveLength(3)
    expect(table.querySelector('tbody td[data-field="amount"]')?.textContent).toBe('$9,007,199,254,740,993.00')
    expect(render({ showSummary: true, rows: [] }).tFoot).toBeNull()
    expect(render({ showGrandSummary: true, grandSummary: {} }).tFoot).toBeNull()
    expect(render({ showSummary: true, showGrandSummary: true, grandSummary: { amount: 1 }, loading: true }).tFoot).toBeNull()
  })

  it('sums original decimals, skips invalid values, and keeps page and supplied grand results independent', () => {
    const table = render({ selectable: true, showSummary: true, summaryFixed: true, showGrandSummary: true, grandSummary: { amount: '1234.5', rate: '0.4972', points: 49.72, min: null, count: 32, actions: 1 } })
    expect(values(table)).toEqual(['', 'Page total', '$9,007,199,254,740,993.00', '42.80%', '42.80%', '$1,000.00', '-0.08', '2', ''])
    expect(values(table, 'grand')).toEqual(['', 'Grand total', '$1,234.50', '49.72%', '49.72%', '', EMPTY_TEXT, '32', ''])
    expect(table.tFoot?.querySelectorAll('tr[data-bold]')).toHaveLength(2)
    expect(table.tFoot?.querySelector('[data-stripe], [data-clickable], button, input')).toBeNull()
    expect(table.tBodies[0]!.rows[2]!.cells[2]!.textContent).toBe(EMPTY_TEXT)
    expect(table.hasAttribute('data-summary-fixed')).toBe(true)
    expect(render({ showSummary: true, showGrandSummary: true }).tFoot?.rows).toHaveLength(1)
    expect(render({ showGrandSummary: true, grandSummary: { price: 0 } }).tFoot?.rows[0]?.dataset.summary).toBe('grand')
  })

  it('uses displayed order and identical pins, even with a result in the label cell', () => {
    const table = render({ selectable: true, defaultAlign: 'center', summaryBold: false, showSummary: true, summaryLabel: 'Current page', columnOrder: ['count', 'points', 'amount'], visibleColumns: ['count', 'amount', 'points'] })
    const footer = table.tFoot!.rows[0]!
    expect(footer.hasAttribute('data-bold')).toBe(false)
    expect(footer.cells[1]!.querySelector('[data-slot="table-summary-label"]')?.textContent).toBe('Current page')
    expect(footer.cells[1]!.querySelector('[data-slot="table-summary-value"]')?.textContent).toBe('42.80%')
    const layout = (row: HTMLTableRowElement): unknown[] => Array.from(row.cells, cell => [cell.dataset.field, cell.dataset.fixed, cell.style.textAlign, cell.style.insetInlineEnd])
    expect(layout(footer)).toEqual(layout(table.tHead!.rows[0]!))
    expect(layout(footer)).toEqual(layout(table.tBodies[0]!.rows[0]!))
    expect(Array.from(footer.cells, cell => cell.style.textAlign)).toEqual(['', 'center', 'right', 'center'])
  })

  it('counts root records once and never treats an expanded detail or custom renderer as data', () => {
    const source = [{ id: 1, name: 'Group', amount: 100, children: [{ id: 2, amount: 25 }] }]
    const table = render({ rows: source, showSummary: true, tree: true, defaultExpandDepth: 2 })
    expect(table.tBodies[0]!.rows).toHaveLength(2)
    expect(values(table)).toEqual(['Page total', '$100.00', EMPTY_TEXT, EMPTY_TEXT, EMPTY_TEXT, EMPTY_TEXT, '0', ''])
    const custom = renderToStaticMarkup(<LumiTable rows={source} columns={columns} showSummary expandedKeys={[1]} renderExpandedRow={() => 'Extra 90'} renderCell={() => 'Custom'} />)
    expect(custom).toContain('Extra 90')
    expect(custom).toContain('Custom')
    expect(custom).toContain('$100.00')
  })

  it('recomputes when rows are added, edited or removed without triggering row events', async () => {
    const host = document.createElement('div')
    const root = createRoot(host)
    const click = vi.fn()
    const update = async (amounts: string[]): Promise<void> => {
      await act(async () => root.render(
        <LumiUiTextProvider locale="de-DE" translate={key => key === 'lumi.table.pageTotal' ? 'Summe' : key}>
          <LumiTable rows={amounts.map((amount, id) => ({ id, amount }))} columns={columns.slice(0, 2)} showSummary onRowClick={click} />
        </LumiUiTextProvider>,
      ))
    }
    try {
      for (const [amounts, value] of [[['0.1'], '$0,10'], [['0.1', '0.2'], '$0,30'], [['99.99', '0.01'], '$100,00'], [['0.01'], '$0,01']] as const) {
        await update([...amounts])
        expect(values(host.querySelector('table')!)).toEqual(['Summe', value])
        host.querySelector<HTMLTableCellElement>('tfoot td')!.click()
      }
      expect(click).not.toHaveBeenCalled()
    }
    finally {
      await act(async () => root.unmount())
    }
  })
})
