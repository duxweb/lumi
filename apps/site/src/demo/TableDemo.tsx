import type { TableProps } from '@duxweb/lumi-ui'
import type { ReactElement } from 'react'
import type { Locale } from '../i18n'
import { createAdminI18nProvider } from '@duxweb/lumi-admin/catalog'
import { LumiButton, LumiDrawer, LumiFormField, LumiGrid, LumiPagination, LumiScrollArea, LumiStack, LumiSwitch, LumiTable, LumiTableScrollOwner, LumiThemeProvider, LumiUiTextProvider } from '@duxweb/lumi-ui'
import { useMemo, useState } from 'react'
import { COPY } from '../i18n'
import { demoContext } from './context'

const pageSize = 20
const accounts = Array.from({ length: 60 }, (_, index) => {
  const id = 1060 - index
  const inactive = index % 11 === 3
  const recharge = inactive ? 0 : 12345.625 + index * 325.125
  const consumption = inactive ? 0 : index % 11 === 1 ? recharge + 321.5 : 1093.25 + index * 41.75
  return {
    id,
    username: `user_${id}`,
    orders: inactive ? 0 : (index * 37 + 26) % 137,
    recharge,
    consumption,
    balance: recharge - consumption,
    percent: [0.125, -0.0525, null, 0, 0.4831][index % 5],
  }
})

// The mock server returns totals for the entire result, not for the requested slice.
function accountPage(page: number): Pick<TableProps, 'rows' | 'grandSummary'> & { total: number } {
  return {
    rows: accounts.slice((page - 1) * pageSize, page * pageSize),
    total: accounts.length,
    grandSummary: { orders: 3405, recharge: 1182637.125, consumption: 243193.125, balance: 939444, percent: null },
  }
}

const toggles = {
  striped: false,
  columnDividers: false,
  headerBold: false,
  hoverHighlight: false,
  columnBold: false,
  thousands: true,
  showSummary: true,
  showGrandSummary: true,
  summaryBold: false,
  summaryFixed: true,
  dark: false,
}
const operations = ['sum', 'avg', 'min', 'max', 'count', 'none'] as const

export function TableDemo({ locale }: { locale: Locale }): ReactElement {
  const text = COPY[locale].tableDemo
  const i18n = useMemo(() => createAdminI18nProvider(demoContext(locale).i18nProvider), [locale])
  const [open, setOpen] = useState(false)
  const [page, setPage] = useState(1)
  const [options, setOptions] = useState(toggles)
  const [summary, setSummary] = useState<typeof operations[number]>('sum')
  const [precision, setPrecision] = useState<number | null>(2)
  const [prefix, setPrefix] = useState('$')
  const [suffix, setSuffix] = useState('')
  const [ratio, setRatio] = useState(true)
  const result = useMemo(() => accountPage(page), [page])
  const { columnBold, thousands, dark, ...appearance } = options
  const numeric = { precision: precision ?? 0, thousands }
  const amount = { ...numeric, kind: 'number' as const, summary: 'sum' as const, prefix, suffix }
  const columns: TableProps['columns'] = [
    { field: 'id', label: '#', fixed: 'left', width: 'clamp(64px, 16vw, 88px)', align: 'left' },
    { field: 'username', label: text.username, width: '180px', align: 'left' },
    { field: 'orders', label: text.orders, width: '132px', kind: 'number', precision: summary === 'avg' ? numeric.precision : 0, thousands, summary },
    { field: 'recharge', label: text.recharge, width: '200px', ...amount },
    { field: 'consumption', label: text.consumption, width: '176px', ...amount },
    { field: 'percent', label: text.change, width: '168px', ...numeric, kind: ratio ? 'percent' : 'number', suffix: ratio ? '' : '%', summary: 'avg' },
    { field: 'balance', label: text.balance, width: 'clamp(112px, 32vw, 172px)', fixed: 'right', bold: columnBold, ...amount },
  ]

  return (
    <LumiUiTextProvider translate={i18n.translate.bind(i18n)} locale={i18n.getLocale()}>
      <LumiButton data-testid="table-demo-open" className="mt-4" label={text.open} onClick={() => setOpen(true)} />
      <LumiDrawer size="xl" open={open} onOpenChange={setOpen} title={text.title} description={text.description}>
        <LumiThemeProvider mode={dark ? 'dark' : 'light'} className="rounded-panel bg-card p-4 text-foreground">
          <LumiStack data-testid="table-demo">
            <LumiGrid minColumnWidth={152}>
              {(Object.keys(toggles) as (keyof typeof toggles)[]).map(key => (
                <LumiSwitch
                  key={key}
                  id={`table-demo-${key}`}
                  label={text[key]}
                  value={options[key]}
                  onChange={value => setOptions(current => ({ ...current, [key]: value }))}
                />
              ))}
            </LumiGrid>
            <LumiGrid minColumnWidth={152}>
              <LumiFormField
                name="operation"
                label={text.operation}
                widget="Select"
                options={operations.map(value => ({ label: text[value], value }))}
                value={summary}
                onChange={value => setSummary(operations.find(item => item === value) ?? 'sum')}
              />
              <LumiFormField
                name="precision"
                label={text.precision}
                widget="NumberInput"
                min={0}
                max={20}
                precision={0}
                value={precision}
                onChange={value => setPrecision(typeof value === 'number' ? Math.max(0, Math.min(20, value)) : null)}
              />
              <LumiFormField name="prefix" label={text.prefix} widget="Input" value={prefix} onChange={value => setPrefix(String(value ?? ''))} />
              <LumiFormField name="suffix" label={text.suffix} widget="Input" value={suffix} onChange={value => setSuffix(String(value ?? ''))} />
              <LumiFormField
                name="percent"
                label={text.percent}
                widget="Select"
                options={[{ label: text.ratio, value: true }, { label: text.literal, value: false }]}
                value={ratio}
                onChange={value => setRatio(value === true)}
              />
            </LumiGrid>
            <LumiScrollArea
              key={page}
              orientation="both"
              height="clamp(18rem, 43dvh, 30rem)"
              ariaLabel={text.title}
              viewportProps={{ 'data-testid': 'table-demo-scroll' }}
              className="rounded-panel border border-border"
            >
              <LumiTableScrollOwner>
                <LumiTable
                  {...appearance}
                  rowKey="id"
                  defaultAlign="right"
                  columns={columns.map(column => ({ ...column, truncate: true }))}
                  rows={result.rows}
                  summaryLabel={text.pageLabel}
                  grandSummaryLabel={text.grandLabel}
                  grandSummary={result.grandSummary}
                />
              </LumiTableScrollOwner>
            </LumiScrollArea>
            <LumiPagination
              ariaLabel={text.pagination}
              page={page}
              pageSize={pageSize}
              total={result.total}
              onPageChange={setPage}
            />
          </LumiStack>
        </LumiThemeProvider>
      </LumiDrawer>
    </LumiUiTextProvider>
  )
}
