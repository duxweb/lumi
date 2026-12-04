// @vitest-environment jsdom
import type { ComponentProps, ReactNode } from 'react'
import { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LumiForm, LumiFormField } from '../src/components/form.js'
import { LumiDialog } from '../src/components/overlays.js'

const roots: Array<{ root: ReturnType<typeof createRoot>, host: HTMLElement }> = []

async function mount(element: ReactNode): Promise<ReturnType<typeof createRoot>> {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  roots.push({ root, host })
  await act(async () => root.render(element))
  return root
}

function dialog(children?: ReactNode, props: Partial<ComponentProps<typeof LumiDialog>> = {}): ReactNode {
  return <LumiDialog open title="Edit record" description="Edit the record details." {...props}>{children}</LumiDialog>
}

const body = (): HTMLElement => document.querySelector<HTMLElement>('[data-slot="lumi-overlay-body"]')!
const field = (): HTMLInputElement => document.querySelector<HTMLInputElement>('input[aria-label="Name"]')!

async function press(key: string): Promise<void> {
  await act(async () => document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })))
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

describe('dialog body focus', () => {
  it('starts on the first editable, visible and enabled field without a body tab stop or ring', async () => {
    await mount(dialog(
      <LumiForm>
        <button type="button">Import</button>
        <input type="hidden" />
        <input disabled />
        <fieldset disabled><input /></fieldset>
        <div hidden><input /></div>
        <div style={{ display: 'none' }}><input /></div>
        <div style={{ visibility: 'hidden' }}><input /></div>
        <div aria-hidden="true"><input /></div>
        <div inert><input /></div>
        <input readOnly />
        <input tabIndex={-1} />
        <LumiFormField label="Name" />
        <LumiFormField label="Email" />
      </LumiForm>,
    ))
    expect(document.activeElement).toBe(field())
    expect(body().tabIndex).toBe(-1)
    expect(body().className).not.toContain('focus-visible:ring-2')
    expect(body().style.boxShadow).toBe('none')
    expect(field().className).toContain('focus-visible:border-ring')
  })

  it('focuses a field outside a form when the body contains form-field slots', async () => {
    await mount(dialog(<LumiFormField label="Name" />))
    expect(document.activeElement).toBe(field())
    expect(body().tabIndex).toBe(-1)
  })

  it('waits for a routed form to replace its loading content without rerendering the dialog host', async () => {
    let renderForm: () => void = () => {}
    function RoutedBody(): ReactNode {
      const [ready, setReady] = useState(false)
      renderForm = () => setReady(true)
      return ready ? <LumiForm><LumiFormField label="Name" /></LumiForm> : <p role="status">Loading page…</p>
    }
    await mount(dialog(<RoutedBody />))
    expect(document.activeElement).toBe(body())
    await act(async () => renderForm())
    expect(document.activeElement).toBe(field())
    expect(body().tabIndex).toBe(-1)
  })

  it('waits for an existing form field to become enabled and visible without outlining the form', async () => {
    const form = (ready: boolean): ReactNode => <LumiForm disabled={!ready}><div hidden={!ready}><LumiFormField label="Name" /></div></LumiForm>
    const root = await mount(dialog(form(false)))
    expect(document.activeElement?.getAttribute('data-slot')).toBe('dialog-content')
    expect(body().tabIndex).toBe(-1)
    expect(body().style.boxShadow).toBe('none')
    await act(async () => root.render(dialog(form(true))))
    expect(document.activeElement).toBe(field())
  })

  it('does not take focus back after the reader tabs to a footer button while the page loads', async () => {
    const root = await mount(dialog(<p>Loading page…</p>, { cancelText: 'Keep editing' }))
    const cancel = document.querySelector<HTMLButtonElement>('[data-slot="dialog-footer"] button')!
    await act(async () => cancel.focus())
    await act(async () => root.render(dialog(<LumiForm><LumiFormField label="Name" /></LumiForm>, { cancelText: 'Keep editing' })))
    expect(document.activeElement).toBe(cancel)
    expect(body().tabIndex).toBe(-1)
  })

  it('does not take focus after keyboard interaction with the loading body', async () => {
    const root = await mount(dialog(<p>Loading page…</p>))
    await press('ArrowDown')
    await act(async () => root.render(dialog(<LumiForm><LumiFormField label="Name" /></LumiForm>)))
    expect(document.activeElement).not.toBe(field())
    expect(body().style.boxShadow).toBe('none')
  })

  it('does not replace a picker-owned autofocus or add a viewport tab stop', async () => {
    const picker = (ready: boolean): ReactNode => (
      <div data-slot="file-picker" data-lumi-fill="">
        <input autoFocus aria-label="Search files" />
        {ready && <LumiForm><LumiFormField label="Name" /></LumiForm>}
      </div>
    )
    const root = await mount(dialog(picker(false)))
    const search = document.querySelector('input[aria-label="Search files"]')
    expect(document.activeElement).toBe(search)
    expect(body().tabIndex).toBe(-1)
    await act(async () => root.render(dialog(picker(true))))
    expect(document.activeElement).toBe(search)
  })

  it('lets an interactive non-form picker use its own first control', async () => {
    await mount(dialog(
      <div data-slot="file-picker">
        <button type="button">Choose folder</button>
        <input aria-label="Search files" />
      </div>,
    ))
    expect(document.activeElement?.textContent).toBe('Choose folder')
    expect(body().tabIndex).toBe(-1)
  })

  it('leaves a headless file picker and its async form focus entirely to their host', async () => {
    const picker = (ready: boolean): ReactNode => (
      <div data-slot="file-picker">
        <button type="button">Choose folder</button>
        <input autoFocus aria-label="Search files" />
        {ready && <LumiForm><LumiFormField label="Name" /></LumiForm>}
      </div>
    )
    const root = await mount(dialog(picker(false), { chrome: 'headless' }))
    const search = document.querySelector('input[aria-label="Search files"]')
    expect(document.activeElement).toBe(search)
    expect(document.querySelector('[data-slot="lumi-overlay-body"]')).toBeNull()
    await act(async () => root.render(dialog(picker(true), { chrome: 'headless' })))
    expect(document.activeElement).toBe(search)
    expect(document.querySelector('[data-slot="dialog-headless"]')).not.toBeNull()
  })

  it('starts on a button-backed field instead of a preceding form action', async () => {
    await mount(dialog(
      <LumiForm>
        <button type="button">Import</button>
        <LumiFormField label="Active" widget="Switch" />
        <LumiFormField label="Name" />
      </LumiForm>,
    ))
    expect(document.activeElement?.getAttribute('role')).toBe('switch')
    expect(body().tabIndex).toBe(-1)
  })

  it('keeps a text-only body keyboard reachable with its shared focus indicator', async () => {
    await mount(dialog(<p>{'Long explanation. '.repeat(300)}</p>))
    expect(body().tabIndex).toBe(0)
    expect(document.activeElement).toBe(body())
    expect(body().className).toContain('lumi-scroll-area__viewport')
    expect(body().style.boxShadow).not.toBe('none')
    await press('ArrowDown')
    expect(document.activeElement).toBe(body())
  })

  it('keeps the safe confirmation button first and visible to keyboard focus', async () => {
    await mount(dialog(undefined, { tone: 'danger', confirmText: 'Delete', cancelText: 'Keep editing' }))
    const cancel = document.querySelector<HTMLButtonElement>('[data-slot="dialog-footer"] button')!
    expect(document.activeElement).toBe(cancel)
    expect(cancel.textContent).toBe('Keep editing')
    expect(cancel.className).toContain('focus-visible:')
    expect(document.querySelector('[data-slot="lumi-overlay-body"]')).toBeNull()
  })

  it('ignores a closed scope restoring focus while the reopened routed form is loading', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      const trigger = document.createElement('button')
      document.body.append(trigger)
      trigger.focus()
      const root = await mount(dialog(<LumiForm><LumiFormField label="Name" /></LumiForm>, { open: undefined, defaultOpen: true }))
      expect(document.activeElement).toBe(field())
      await press('Escape')
      expect(document.activeElement).toBe(trigger)
      await act(async () => root.render(dialog(<p>Loading again…</p>)))
      expect(document.activeElement).toBe(body())
      await act(async () => vi.runOnlyPendingTimers())
      expect(document.activeElement).toBe(body())
      await act(async () => root.render(dialog(<LumiForm><LumiFormField label="Name" /></LumiForm>)))
      expect(document.activeElement).toBe(field())
    }
    finally {
      vi.useRealTimers()
    }
  })

  it('restores the trigger after Escape and starts fresh when reopened', async () => {
    const trigger = document.createElement('button')
    document.body.append(trigger)
    trigger.focus()
    const onCancel = vi.fn()
    const root = await mount(dialog(<LumiForm><LumiFormField label="Name" /></LumiForm>, { open: undefined, defaultOpen: true, onCancel }))
    expect(document.activeElement).toBe(field())
    await press('Escape')
    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(document.querySelector('[data-slot="dialog-content"]')).toBeNull()
    expect(document.activeElement).toBe(trigger)
    await act(async () => root.render(dialog(<p>Loading again…</p>, { open: true })))
    expect(document.activeElement).toBe(body())
    await act(async () => root.render(dialog(<LumiForm><LumiFormField label="Name" /></LumiForm>)))
    expect(document.activeElement).toBe(field())
  })
})
