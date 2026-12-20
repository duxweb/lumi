import type { Spec } from '@json-render/core'
import { COPY } from '../i18n'

// The gallery thumbnail has just one cell. Give each appearance option enough
// rows and columns to be visible in both the live preview and its editable JSON.
export const tablePreview: Spec & { translations: Record<string, Record<string, string>> } = {
  root: 'preview',
  translations: { 'zh-CN': COPY.zh.tablePreview, 'en-US': COPY.en.tablePreview },
  state: { striped: false, columnDividers: false, headerBold: false, hoverHighlight: false },
  elements: {
    preview: { type: 'Stack', props: {}, children: ['options', 'table'] },
    options: { type: 'Grid', props: { minColumnWidth: 160 }, children: ['striped', 'columnDividers', 'headerBold', 'hoverHighlight'] },
    striped: { type: 'Switch', props: { label: { $t: 'demo.table.striped' }, value: { $bindState: '/striped' } }, children: [] },
    columnDividers: { type: 'Switch', props: { label: { $t: 'demo.table.columnDividers' }, value: { $bindState: '/columnDividers' } }, children: [] },
    headerBold: { type: 'Switch', props: { label: { $t: 'demo.table.headerBold' }, value: { $bindState: '/headerBold' } }, children: [] },
    hoverHighlight: { type: 'Switch', props: { label: { $t: 'demo.table.hoverHighlight' }, value: { $bindState: '/hoverHighlight' } }, children: [] },
    table: {
      type: 'Table',
      props: {
        rowKey: 'id',
        striped: { $state: '/striped' },
        columnDividers: { $state: '/columnDividers' },
        headerBold: { $state: '/headerBold' },
        hoverHighlight: { $state: '/hoverHighlight' },
        showSummary: true,
        summaryBold: false,
        columns: [
          { field: 'product', label: { $t: 'demo.table.product' } },
          // Only stock is emphasized here. The preview overrides the default bold summaries.
          { field: 'stock', label: { $t: 'demo.table.stock' }, kind: 'number', precision: 0, thousands: true, bold: true, summary: 'sum' },
          { field: 'price', label: { $t: 'demo.table.price' }, kind: 'currency', currency: 'USD' },
          { field: 'change', label: { $t: 'demo.table.change' }, kind: 'percent', precision: 2, summary: 'avg' },
        ],
        rows: [
          { id: 1, product: { $t: 'demo.table.lamp' }, stock: 1024, price: 27, change: '0.125' },
          { id: 2, product: { $t: 'demo.table.shade' }, stock: 18, price: 42, change: '-0.0525' },
          { id: 3, product: { $t: 'demo.table.base' }, stock: 12, price: 61, change: 0 },
          { id: 4, product: { $t: 'demo.table.bulb' }, stock: 96, price: 8, change: null },
        ],
      },
      children: [],
    },
  },
}
