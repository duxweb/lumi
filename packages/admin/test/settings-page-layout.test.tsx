// @vitest-environment jsdom
import { createLumi, LumiProvider } from '@duxweb/lumi'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LumiSettingsPage } from '../src/react/pages/LumiSettingsPage.js'
import { LumiUnsavedChangesProvider } from '../src/react/pages/useUnsavedChangesGuard.js'

const sections = [
  { value: 'site', label: 'Site', content: <p>Site fields</p> },
  { value: 'upload', label: 'Uploads', content: <p>Upload fields</p> },
]

afterEach(() => {
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('settings page layout', () => {
  it('lists the sections down the side once a page that started loading is wide', async () => {
    vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 1200 } as DOMRect)
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    const render = async (loading: boolean): Promise<void> => {
      const router = createMemoryRouter([{ path: '/', element: (
        <LumiUnsavedChangesProvider>
          <LumiSettingsPage title="Settings" sections={sections} state={loading ? { kind: 'loading' } : { kind: 'idle' }} />
        </LumiUnsavedChangesProvider>
      ) }])
      await act(async () => root.render(<LumiProvider context={createLumi({})} registry={{}}><RouterProvider router={router} /></LumiProvider>))
    }
    await render(true)
    expect(container.querySelector('.lumi-settings-page__tabs')).toBeNull()
    await render(false)
    expect(container.querySelector('.lumi-settings-page__tabs')?.getAttribute('data-orientation')).toBe('vertical')
    await act(async () => root.unmount())
  })
})
