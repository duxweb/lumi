// @vitest-environment jsdom
import { createI18nProvider, createLumi, LumiProvider } from '@duxweb/lumi'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import { safeRedirectTarget } from '../src/react/createAdmin.js'
import { cacheModule, lazyPanel } from '../src/react/lazy-panel.js'
import { LumiImportDialog } from '../src/react/pages/LumiImportDialog.js'
import { buildSkuVariants, variantKey } from '../src/react/pages/skuMatrix.js'
import { adminRegistry } from '../src/react/registry.js'

describe('admin security, state, and algorithm regressions', () => {
  it('safeRedirectTarget allows only relative in-app paths', () => {
    expect(safeRedirectTarget('/orders?page=2#top')).toBe('/orders?page=2#top')
    expect(safeRedirectTarget('/')).toBe('/')
    expect(safeRedirectTarget('https://evil.example')).toBeUndefined()
    expect(safeRedirectTarget('//evil.example/login')).toBeUndefined()
    expect(safeRedirectTarget('/\\evil.example/login')).toBeUndefined()
    expect(safeRedirectTarget('javascript:alert(1)')).toBeUndefined()
    expect(safeRedirectTarget('/ok\n/injected')).toBeUndefined()
    expect(safeRedirectTarget('')).toBeUndefined()
    expect(safeRedirectTarget(null)).toBeUndefined()
  })

  it('skuMatrix variantKey avoids collisions on ":" and "|" and inherits via Map', () => {
    const k1 = variantKey({ 'A:B': 'C' })
    const k2 = variantKey({ A: 'B:C' })
    const k3 = variantKey({ A: 'B|C:D' })
    const k4 = variantKey({ A: 'B', C: 'D' })
    expect(k1).not.toBe(k2)
    expect(k3).not.toBe(k4)

    const initial = buildSkuVariants([
      { name: 'Spec:A', values: ['1|2', '3:4'] },
    ]).map((variant, idx) => ({ ...variant, price: (idx + 1) * 10, stock: idx + 1, sku: `SKU-${idx + 1}` }))

    const expanded = buildSkuVariants(
      [
        { name: 'Spec:A', values: ['1|2', '3:4'] },
        { name: 'Pack', values: ['Single', 'Box'] },
      ],
      initial,
    )
    expect(expanded).toHaveLength(4)
    expect(expanded[0]!.price).toBe(10)
    expect(expanded[1]!.price).toBe(10)
    expect(expanded[2]!.price).toBe(20)
    expect(expanded[3]!.price).toBe(20)
  })

  it('lumiImportDialog addItems returns synchronous count and aborts active tasks on unmount', async () => {
    const lumi = createLumi({ i18nProvider: createI18nProvider({ locale: 'en-US' }) })
    let addedCount = -1
    const abortedSignals: boolean[] = []
    let startedResolve!: () => void
    const started = new Promise<void>((resolve) => {
      startedResolve = resolve
    })

    const onProcessItem = vi.fn(({ signal }: { signal: AbortSignal }) => {
      startedResolve()
      return new Promise((_resolve, reject) => {
        signal.addEventListener('abort', () => {
          abortedSignals.push(true)
          reject(new Error('aborted'))
        })
      })
    })

    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = createRoot(host)

    await act(async () => {
      root.render(
        <LumiProvider context={lumi} registry={adminRegistry}>
          <LumiImportDialog
            open
            onOpenChange={() => {}}
            kind="items"
            renderSidebar={ctx => (
              <button
                type="button"
                data-testid="add-batch"
                onClick={() => {
                  addedCount = ctx.addItems([
                    { id: '1', label: 'Task 1' },
                    { id: '2', label: 'Task 2' },
                    { id: '1', label: 'Duplicate 1' },
                  ])
                }}
              >
                Add
              </button>
            )}
            onProcessItem={onProcessItem}
          />
        </LumiProvider>,
      )
    })

    const addBtn = document.body.querySelector<HTMLButtonElement>('[data-testid="add-batch"]')!
    expect(addBtn).toBeTruthy()
    await act(async () => {
      addBtn.click()
    })
    expect(addedCount).toBe(2)

    const startBtn = [...document.body.querySelectorAll<HTMLButtonElement>('button')].find(btn => /start|import/i.test(btn.textContent ?? '') && !btn.disabled)
    expect(startBtn).toBeTruthy()
    await act(async () => {
      startBtn!.click()
      await started
    })
    expect(onProcessItem).toHaveBeenCalled()

    await act(async () => {
      root.unmount()
    })
    host.remove()
    expect(abortedSignals.length).toBeGreaterThan(0)
  })

  it('shares one module load across exports and evicts a rejected attempt', async () => {
    const loader = vi.fn().mockRejectedValueOnce(new Error('Offline')).mockResolvedValueOnce({ value: 42 })
    const load = cacheModule(loader)
    const first = load()
    expect(load()).toBe(first)
    await expect(first).rejects.toThrow('Offline')
    await expect(load()).resolves.toEqual({ value: 42 })
    await expect(load()).resolves.toEqual({ value: 42 })
    expect(loader).toHaveBeenCalledTimes(2)
  })

  it('lazyPanel catches transient chunk failure and re-attempts import on Retry', async () => {
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    let attempts = 0
    const Panel = lazyPanel(async () => {
      attempts += 1
      if (attempts === 1)
        throw new Error('Chunk load failed')
      return { Demo: ({ label }: { label: string }) => <div data-testid="loaded-panel">{label}</div> }
    }, 'Demo')

    const host = document.createElement('div')
    document.body.appendChild(host)
    const root = createRoot(host)
    try {
      await act(async () => {
        root.render(<Panel label="Recovered!" />)
      })
      await vi.waitFor(() => expect(host.querySelector('[data-slot="lazy-panel-error"]')).not.toBeNull())
      expect(attempts).toBe(1)

      const retryBtn = host.querySelector<HTMLButtonElement>('[data-slot="lazy-panel-error"] button')!
      await act(async () => {
        retryBtn.click()
      })
      await vi.waitFor(() => expect(host.querySelector('[data-testid="loaded-panel"]')?.textContent).toBe('Recovered!'))
      expect(attempts).toBe(2)
    }
    finally {
      await act(async () => root.unmount())
      host.remove()
      consoleSpy.mockRestore()
    }
  })
})
