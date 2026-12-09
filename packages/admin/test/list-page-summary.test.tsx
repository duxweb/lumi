// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { LumiListPage } from '../src/react/pages/LumiListPage.js'

let host: HTMLDivElement | undefined
let root: ReturnType<typeof createRoot> | undefined

afterEach(() => {
  act(() => root?.unmount())
  host?.remove()
  host = undefined
  root = undefined
})

describe('lumiListPage summary slot', () => {
  it('renders summary content inside a wrapper below the page header and above the data grid', () => {
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
    act(() => {
      root!.render(
        <LumiListPage
          title="Call Logs"
          summary={<div data-testid="summary-band">Summary KPIs</div>}
          grid={{
            rows: [{ id: 1, name: 'gpt-4o' }],
            columns: [{ field: 'name', label: 'Model' }],
            page: 1,
            pageSize: 10,
            total: 1,
            onPageChange: () => {},
          }}
        />,
      )
    })
    const header = host.querySelector('.lumi-page-header')
    const wrapper = host.querySelector('.lumi-list-page__summary')
    const summary = host.querySelector('[data-testid="summary-band"]')
    const table = host.querySelector('table')
    expect(header).not.toBeNull()
    expect(wrapper).not.toBeNull()
    expect(summary).not.toBeNull()
    expect(wrapper!.contains(summary!)).toBe(true)
    expect(table).not.toBeNull()
    expect(Boolean(header!.compareDocumentPosition(summary!) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true)
    expect(Boolean(summary!.compareDocumentPosition(table!) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true)
  })

  it('omits the summary wrapper when summary is not provided', () => {
    host = document.createElement('div')
    document.body.appendChild(host)
    root = createRoot(host)
    act(() => {
      root!.render(
        <LumiListPage
          title="Call Logs"
          grid={{
            rows: [{ id: 1, name: 'gpt-4o' }],
            columns: [{ field: 'name', label: 'Model' }],
            page: 1,
            pageSize: 10,
            total: 1,
            onPageChange: () => {},
          }}
        />,
      )
    })
    expect(host.querySelector('.lumi-list-page__summary')).toBeNull()
  })
})
