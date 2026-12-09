// @vitest-environment jsdom
import type { ReactNode } from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it } from 'vitest'
import { LumiCascader } from '../src/components/cascader.js'
import { LumiMultiSelect, LumiRadioGroup, LumiSelect } from '../src/components/controls.js'
import { LumiTagSelect } from '../src/components/tag-select.js'
import { LumiTreeSelect } from '../src/components/tree-select.js'

;

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const roots: Array<{ root: ReturnType<typeof createRoot>, host: HTMLElement }> = []

async function mount(element: ReactNode): Promise<HTMLElement> {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  roots.push({ root, host })
  await act(async () => {
    root.render(element)
  })
  return host
}

afterEach(async () => {
  while (roots.length > 0) {
    const item = roots.pop()!
    await act(async () => item.root.unmount())
    item.host.remove()
  }
})

describe('empty string handling in choice controls', () => {
  it('treats empty string as unselected in LumiSelect (native and popover) while keeping explicit empty options', async () => {
    const popoverHost = await mount(
      <LumiSelect
        value=""
        options={[]}
        filterable
        clearable
        placeholder="Choose channel"
      />,
    )
    expect(popoverHost.textContent).toContain('Choose channel')
    expect(popoverHost.querySelector('[aria-label="Clear selection"]')).toBeNull()

    const nativeHost = await mount(
      <LumiSelect
        value=""
        options={[{ value: 'sms', label: 'SMS' }]}
        clearable
        placeholder="Choose channel"
      />,
    )
    expect(nativeHost.textContent).toContain('Choose channel')
    expect(nativeHost.querySelector('.lumi-select-clear')).toBeNull()

    const explicitEmptyHost = await mount(
      <LumiSelect
        value=""
        options={[{ value: '', label: 'All channels' }, { value: 'sms', label: 'SMS' }]}
        filterable
        clearable
        placeholder="Choose channel"
      />,
    )
    expect(explicitEmptyHost.textContent).toContain('All channels')
    expect(explicitEmptyHost.querySelector('[aria-label="Clear selection"]')).not.toBeNull()
  })

  it('ignores empty string entries in LumiMultiSelect, LumiTreeSelect, LumiCascader, and LumiTagSelect', async () => {
    const multiHost = await mount(
      <LumiMultiSelect
        value={['']}
        options={[{ value: 'a', label: 'A' }]}
        clearable
        placeholder="Pick items"
      />,
    )
    expect(multiHost.textContent).toContain('Pick items')
    expect(multiHost.querySelector('[aria-label="Clear selection"]')).toBeNull()

    const treeHost = await mount(
      <LumiTreeSelect
        value=""
        items={[{ value: 'n1', label: 'Node 1' }]}
        clearable
        placeholder="Pick node"
      />,
    )
    expect(treeHost.textContent).toContain('Pick node')
    expect(treeHost.querySelector('[aria-label="Clear selection"]')).toBeNull()

    const cascaderHost = await mount(
      <LumiCascader
        value={['']}
        options={[{ value: 'c1', label: 'Cat 1' }]}
        clearable
        placeholder="Pick category"
      />,
    )
    expect(cascaderHost.textContent).toContain('Pick category')
    expect(cascaderHost.querySelector('[aria-label="Clear selection"]')).toBeNull()

    const tagHost = await mount(
      <LumiTagSelect
        value=""
        options={[{ value: 't1', label: 'Tag 1' }]}
      />,
    )
    expect(tagHost.querySelector('[data-state="on"]')).toBeNull()

    const radioHost = await mount(
      <LumiRadioGroup
        name="mode"
        value={null as unknown as string}
        options={[{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }]}
      />,
    )
    expect(radioHost.querySelector('[data-state="checked"]')).toBeNull()
    expect(radioHost.querySelector<HTMLInputElement>('input[type="hidden"]')?.value).toBe('')
  })
})
