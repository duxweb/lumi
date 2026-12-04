// @vitest-environment jsdom
import { createLumi, LumiProvider } from '@duxweb/lumi'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LumiListPage } from '../src/react/pages/LumiListPage.js'

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true

afterEach(() => {
  document.body.innerHTML = ''
})

function mount(ui: React.ReactElement) {
  const notifications: Array<{ tone?: string, message?: string }> = []
  const lumi = createLumi({
    toastProvider: {
      open: (notice) => {
        notifications.push(notice)
        return 'notice-1'
      },
    },
  })
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  act(() => {
    root.render(<LumiProvider context={lumi} registry={{}}>{ui}</LumiProvider>)
  })
  return { host, root, notifications }
}

describe('export dialog via LumiListPage', () => {
  it('inherits filters, submits chosen format, and closes on success', async () => {
    const onOpenChange = vi.fn()
    const onExport = vi.fn().mockResolvedValue(undefined)
    mount(
      <LumiListPage
        title="Orders"
        panel={{
          active: 1,
          onReset: () => {},
          bar: {
            schema: { fields: [{ field: 'status', label: 'Status', widget: 'select', options: [{ value: 'paid', label: 'Paid' }] }] },
            applyMode: 'immediate',
            value: { status: 'paid' },
            onChange: () => {},
          },
        }}
        grid={{ rows: [], columns: [{ field: 'id', label: 'ID' }], rowKey: 'id', page: 1, pageSize: 20, total: 0, onPageChange: () => {} }}
        exportDialog={{ open: true, onOpenChange, onExport }}
      />,
    )

    const seg = document.body.querySelector('.lumi-segmented')
    expect(seg?.hasAttribute('data-full-width')).toBe(true)

    const csv = Array.from(document.body.querySelectorAll('button')).find(b => b.textContent?.trim() === 'CSV')
    expect(csv).toBeDefined()
    act(() => csv!.click())

    const confirm = Array.from(document.body.querySelectorAll('button')).find(b => b.textContent?.trim() === 'Export')
    expect(confirm).toBeDefined()
    await act(async () => {
      confirm!.click()
    })

    expect(onExport).toHaveBeenCalledWith({ format: 'csv', filters: { status: 'paid' } })
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('shows a danger toast and stays open when export fails', async () => {
    const onOpenChange = vi.fn()
    const onExport = vi.fn().mockRejectedValue(new Error('Too many rows'))
    const { notifications } = mount(
      <LumiListPage
        title="Orders"
        grid={{ rows: [], columns: [{ field: 'id', label: 'ID' }], rowKey: 'id', page: 1, pageSize: 20, total: 0, onPageChange: () => {} }}
        exportDialog={{ open: true, onOpenChange, onExport }}
      />,
    )

    const confirm = Array.from(document.body.querySelectorAll('button')).find(b => b.textContent?.trim() === 'Export')
    expect(confirm).toBeDefined()
    await act(async () => {
      confirm!.click()
    })

    expect(notifications).toContainEqual({ tone: 'danger', message: 'Too many rows' })
    expect(onOpenChange).not.toHaveBeenCalledWith(false)
  })
})
