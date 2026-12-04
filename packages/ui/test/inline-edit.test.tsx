// @vitest-environment jsdom
import type { ReactElement } from 'react'
import { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LumiInput } from '../src/components/controls.js'
import { LumiInlineEdit } from '../src/components/inline-edit.js'

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let cleanup: (() => Promise<void>) | undefined

afterEach(async () => {
  await cleanup?.()
  cleanup = undefined
})

async function mount(element: ReactElement): Promise<HTMLElement> {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  await act(async () => root.render(element))
  cleanup = async () => {
    await act(async () => root.unmount())
    container.remove()
  }
  return container
}

function setInputValue(input: HTMLInputElement, next: string): void {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  setter.call(input, next)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

describe('lumiInlineEdit', () => {
  it('supports text mode with Enter, Escape, blur, and keeps the resting trigger in flow', async () => {
    const onSave = vi.fn()
    const host = await mount(<LumiInlineEdit value="Alpha" ariaLabel="Name" onSave={onSave} />)
    const trigger = host.querySelector<HTMLButtonElement>('.lumi-inline-edit__value')!
    expect(trigger.textContent?.trim()).toBe('Alpha')
    expect(trigger.hasAttribute('data-hidden')).toBe(false)

    await act(async () => trigger.click())
    expect(trigger.hasAttribute('data-hidden')).toBe(true)
    const input = host.querySelector<HTMLInputElement>('.lumi-inline-edit__editor input')!
    await act(async () => setInputValue(input, 'Beta'))
    await act(async () => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
    expect(onSave).not.toHaveBeenCalled()
    expect(host.querySelector('.lumi-inline-edit__editor')).toBeNull()

    await act(async () => trigger.click())
    const again = host.querySelector<HTMLInputElement>('.lumi-inline-edit__editor input')!
    await act(async () => setInputValue(again, 'Beta'))
    await act(async () => again.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))
    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onSave).toHaveBeenLastCalledWith('Beta')

    // Unchanged blur saves nothing.
    await act(async () => trigger.click())
    const third = host.querySelector<HTMLInputElement>('.lumi-inline-edit__editor input')!
    await act(async () => {
      third.dispatchEvent(new FocusEvent('blur', { bubbles: true }))
    })
    expect(onSave).toHaveBeenCalledTimes(1)
  })

  it('supports number mode with stepper buttons without closing on mousedown', async () => {
    const onSave = vi.fn()
    const host = await mount(<LumiInlineEdit value={10} type="number" step={5} ariaLabel="Sort" onSave={onSave} />)
    await act(async () => host.querySelector<HTMLButtonElement>('.lumi-inline-edit__value')!.click())

    const input = host.querySelector<HTMLInputElement>('.lumi-inline-edit__editor input[type="number"]')!
    expect(input.value).toBe('10')
    const inc = host.querySelector<HTMLButtonElement>('[data-slot="number-stepper"] button')!
    await act(async () => {
      inc.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
      inc.click()
    })
    // Clicking the stepper keeps the editor open and increments the draft.
    expect(host.querySelector('.lumi-inline-edit__editor')).not.toBeNull()
    expect(input.value).toBe('15')

    await act(async () => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))
    expect(onSave).toHaveBeenCalledWith(15)
  })

  it('supports select mode opening options immediately and committing on choice', async () => {
    const onSave = vi.fn()
    const host = await mount(
      <LumiInlineEdit
        value="admin"
        type="select"
        ariaLabel="Role"
        options={[
          { label: 'Admin', value: 'admin' },
          { label: 'Editor', value: 'editor' },
        ]}
        onSave={onSave}
      />,
    )
    const trigger = host.querySelector<HTMLButtonElement>('.lumi-inline-edit__value')!
    expect(trigger.textContent?.trim()).toBe('Admin')

    await act(async () => trigger.click())
    const listbox = document.body.querySelector('[role="listbox"]')
    expect(listbox).not.toBeNull()
    const editorOption = Array.from(document.body.querySelectorAll('[role="option"]')).find(el => el.textContent?.includes('Editor')) as HTMLElement
    await act(async () => editorOption.click())
    expect(onSave).toHaveBeenCalledWith('editor')
    expect(host.querySelector('.lumi-inline-edit__editor')).toBeNull()
  })

  it('supports composable custom children via render prop and plain ReactNode', async () => {
    const onRenderSave = vi.fn()
    const renderHost = await mount(
      <LumiInlineEdit value="One" ariaLabel="CustomRender" onSave={onRenderSave}>
        {({ value, onChange, commit }) => (
          <div>
            <input data-testid="custom-input" value={String(value)} onChange={e => onChange(e.target.value)} />
            <button type="button" data-testid="custom-ok" onClick={() => commit()}>OK</button>
          </div>
        )}
      </LumiInlineEdit>,
    )
    await act(async () => renderHost.querySelector<HTMLButtonElement>('.lumi-inline-edit__value')!.click())
    const customInput = renderHost.querySelector<HTMLInputElement>('[data-testid="custom-input"]')!
    await act(async () => setInputValue(customInput, 'Two'))
    await act(async () => renderHost.querySelector<HTMLButtonElement>('[data-testid="custom-ok"]')!.click())
    expect(onRenderSave).toHaveBeenCalledWith('Two')

    await cleanup?.()
    cleanup = undefined

    const onNodeSave = vi.fn()
    function Demo(): ReactElement {
      const [val, setVal] = useState('Hello')
      return (
        <LumiInlineEdit value={val} ariaLabel="CustomNode" onSave={onNodeSave}>
          <LumiInput value={val} onChange={setVal} />
        </LumiInlineEdit>
      )
    }
    const nodeHost = await mount(<Demo />)
    await act(async () => nodeHost.querySelector<HTMLButtonElement>('.lumi-inline-edit__value')!.click())
    const nodeInput = nodeHost.querySelector<HTMLInputElement>('.lumi-inline-edit__editor input')!
    await act(async () => setInputValue(nodeInput, 'World'))
    await act(async () => nodeInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))
    expect(onNodeSave).toHaveBeenCalledWith('World')
  })
})
