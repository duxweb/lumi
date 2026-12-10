// @vitest-environment jsdom
import type { ReactNode } from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LumiTable } from '../src/components/display.js'

const roots: Array<{ root: ReturnType<typeof createRoot>, host: HTMLElement }> = []

async function mount(element: ReactNode): Promise<HTMLElement> {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  roots.push({ root, host })
  await act(async () => root.render(element))
  return host
}

afterEach(async () => {
  for (const { root, host } of roots.splice(0)) {
    await act(async () => {
      root.unmount()
      await new Promise(resolve => setTimeout(resolve, 0))
    })
    host.remove()
  }
  document.body.innerHTML = ''
})

describe('lumiTable copyable columns', () => {
  it('copies cell value or copyField value and omits copy button for empty cells', async () => {
    const writeText = vi.fn(async () => {})
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })

    const host = await mount(
      <LumiTable
        columns={[
          { field: 'code', label: 'Code', copyable: true },
          { field: 'key_prefix', label: 'Key', kind: 'code', copyable: true, copyField: 'plain_key' },
        ]}
        rows={[
          { id: 1, code: 'ORD-001', key_prefix: 'sk-rl-1234...', plain_key: 'sk-rl-1234567890abcdef' },
          { id: 2, code: '', key_prefix: '', plain_key: '' },
        ]}
      />,
    )

    const copyButtons = host.querySelectorAll<HTMLButtonElement>('[data-slot="table-cell-copy"]')
    expect(copyButtons.length).toBe(2)

    await act(async () => {
      copyButtons[0]!.click()
      await Promise.resolve()
    })
    expect(writeText).toHaveBeenLastCalledWith('ORD-001')
    expect(copyButtons[0]!.dataset.copied).toBe('true')

    await act(async () => {
      copyButtons[1]!.click()
      await Promise.resolve()
    })
    expect(writeText).toHaveBeenLastCalledWith('sk-rl-1234567890abcdef')
    expect(copyButtons[1]!.dataset.copied).toBe('true')
  })
})
