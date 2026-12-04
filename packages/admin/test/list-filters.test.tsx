// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import { LumiListPage } from '../src/react/pages/LumiListPage.js'

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }
).IS_REACT_ACT_ENVIRONMENT = true

const fields = [{ field: 'kind', label: 'Kind', widget: 'chips' as const, options: [{ label: 'Login', value: 'login' }] }]

function render(layout: 'inline' | 'panel', value: Record<string, unknown>, onReset = vi.fn()): HTMLElement {
  const host = document.createElement('div')
  document.body.append(host)
  act(() => {
    createRoot(host).render(
      <LumiListPage
        title="Logs"
        search={{ value: '', onChange: () => {} }}
        panel={{ bar: { schema: { fields }, applyMode: 'immediate', value, onChange: () => {} }, active: Object.keys(value).length, onReset, layout }}
        grid={{ rows: [], columns: [{ field: 'kind', label: 'Kind' }], page: 1, pageSize: 20, total: 0, onPageChange: () => {} }}
      />,
    )
  })
  return host
}

describe('list page filters', () => {
  it('sets a few filters beside the search box as self-naming selects', () => {
    const host = render('inline', {})
    const band = host.querySelector('.lumi-list-page__views-end')!
    expect(band.querySelector('.lumi-list-page__inline-filters')).not.toBeNull()
    expect(band.querySelector('[data-slot="filters-chips"]')).toBeNull()
    expect(host.querySelector('.lumi-list-page__filter-toggle')).toBeNull()
    expect(host.querySelector('[data-slot="filters-reset"]')).toBeNull()
  })

  it('puts Reset right after the panel toggle, not inside the panel', () => {
    const onReset = vi.fn()
    const host = render('panel', { kind: 'login' }, onReset)
    const toggle = host.querySelector('.lumi-list-page__filter-toggle')!
    const reset = toggle.nextElementSibling as HTMLButtonElement
    expect(reset.className).toBe('lumi-list-page__filter-reset')
    act(() => (toggle as HTMLButtonElement).click())
    expect(host.querySelector('.lumi-list-page__filters [data-slot="filters-reset"]')).toBeNull()
    act(() => reset.click())
    expect(onReset).toHaveBeenCalled()
  })
})
