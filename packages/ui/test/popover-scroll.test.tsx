// @vitest-environment jsdom
import type { ReactNode } from 'react'
import { act, createRef } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LumiPromptInput } from '../src/components/agent/prompt-input.js'
import { LumiAutoComplete } from '../src/components/autocomplete.js'
import { LumiCascader } from '../src/components/cascader.js'
import { LumiMenu } from '../src/components/interactive.js'
import { usePortalScrollIsolation } from '../src/internal/portal-scroll.js'
import { Popover, PopoverContent, PopoverTrigger } from '../src/internal/shadcn/popover.js'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../src/internal/shadcn/select.js'

const roots: Array<{ root: ReturnType<typeof createRoot>, host: HTMLElement }> = []

async function mount(element: ReactNode): Promise<ReturnType<typeof createRoot>> {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  roots.push({ root, host })
  await act(async () => root.render(element))
  return root
}

function expectScrollIsolated(target: HTMLElement): void {
  const docWheel = vi.fn((event: Event) => {
    event.preventDefault()
  })
  const docTouch = vi.fn((event: Event) => {
    event.preventDefault()
  })
  document.addEventListener('wheel', docWheel, { passive: false })
  document.addEventListener('touchmove', docTouch, { passive: false })

  try {
    const wheelEvent = new WheelEvent('wheel', { deltaY: 120, bubbles: true, cancelable: true })
    target.dispatchEvent(wheelEvent)
    expect(docWheel).not.toHaveBeenCalled()
    expect(wheelEvent.defaultPrevented).toBe(false)

    const touchEvent = new Event('touchmove', { bubbles: true, cancelable: true })
    const touchPoint = { clientX: 0, clientY: 10 }
    Object.defineProperty(touchEvent, 'changedTouches', { value: [touchPoint] })
    Object.defineProperty(touchEvent, 'touches', { value: [touchPoint] })
    target.dispatchEvent(touchEvent)
    expect(docTouch).not.toHaveBeenCalled()
    expect(touchEvent.defaultPrevented).toBe(false)
  }
  finally {
    document.removeEventListener('wheel', docWheel)
    document.removeEventListener('touchmove', docTouch)
  }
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

describe('portaled overlay scroll isolation', () => {
  it('isolates wheel/touchmove and marks data-vaul-no-drag on PopoverContent', async () => {
    await mount(
      <Popover open>
        <PopoverTrigger asChild>
          <button type="button">Open</button>
        </PopoverTrigger>
        <PopoverContent>
          <div data-testid="scroll-list" style={{ overflowY: 'auto', maxHeight: 120 }}>
            <div data-testid="scroll-item">Option 1</div>
          </div>
        </PopoverContent>
      </Popover>,
    )

    const panel = document.querySelector<HTMLElement>('[data-slot="popover-content"]')
    const item = document.querySelector<HTMLElement>('[data-testid="scroll-item"]')
    expect(panel?.hasAttribute('data-vaul-no-drag')).toBe(true)
    expect(item).not.toBeNull()
    expectScrollIsolated(item!)
  })

  it('isolates wheel/touchmove and marks data-vaul-no-drag on SelectContent', async () => {
    await mount(
      <Select open defaultValue="a">
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a">Option A</SelectItem>
          <SelectItem value="b">Option B</SelectItem>
        </SelectContent>
      </Select>,
    )

    const panel = document.querySelector<HTMLElement>('[data-slot="select-content"]')
    const viewport = panel?.querySelector<HTMLElement>('[data-position]')
    const item = document.querySelector<HTMLElement>('[data-slot="select-item"]')
    expect(panel?.hasAttribute('data-vaul-no-drag')).toBe(true)
    expect(viewport?.className).toContain('overscroll-contain')
    expect(item).not.toBeNull()
    expectScrollIsolated(item!)
  })

  it('clamps LumiCascader popover to available viewport height and isolates scroll', async () => {
    await mount(
      <LumiCascader
        ariaLabel="Region"
        options={[
          { value: 'cn', label: 'China', children: [{ value: 'zj', label: 'Zhejiang' }] },
        ]}
      />,
    )

    const trigger = document.querySelector<HTMLButtonElement>('button')
    expect(trigger).not.toBeNull()
    await act(async () => {
      trigger!.click()
    })

    const panel = document.querySelector<HTMLElement>('[data-slot="cascader-panel"]')
    const columns = document.querySelector<HTMLElement>('[data-slot="cascader-columns"]')
    const option = document.querySelector<HTMLElement>('[role="option"]')
    expect(panel?.className).toContain('max-h-(--radix-popover-content-available-height)')
    expect(columns?.className).toContain('overscroll-contain')
    expect(option).not.toBeNull()
    expectScrollIsolated(option!)
  })

  it('isolates wheel/touchmove and marks data-vaul-no-drag on LumiMenu', async () => {
    await mount(
      <LumiMenu
        label="Actions"
        items={[
          { key: 'a', label: 'Action A' },
          { key: 'b', label: 'Action B' },
        ]}
      />,
    )

    const trigger = document.querySelector<HTMLButtonElement>('button')
    expect(trigger).not.toBeNull()
    await act(async () => {
      trigger!.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, ctrlKey: false }))
    })

    const panel = document.querySelector<HTMLElement>('[data-slot="menu"]')
    const item = document.querySelector<HTMLElement>('[data-slot="menu-item"]')
    expect(panel?.hasAttribute('data-vaul-no-drag')).toBe(true)
    expect(item).not.toBeNull()
    expectScrollIsolated(item!)
  })

  it('prevents mousedown on LumiAutoComplete scroll area from blurring input and isolates scroll', async () => {
    await mount(
      <LumiAutoComplete
        ariaLabel="Upstream model"
        options={[
          { label: 'gpt-5', value: 'gpt-5' },
          { label: 'claude-4', value: 'claude-4' },
        ]}
      />,
    )

    const input = document.querySelector<HTMLInputElement>('input[role="combobox"]')
    expect(input).not.toBeNull()
    await act(async () => {
      input!.click()
    })

    const scrollArea = document.querySelector<HTMLElement>('[data-slot="scroll-area"]')
    const option = document.querySelector<HTMLElement>('[role="option"]')
    expect(scrollArea).not.toBeNull()
    expect(option).not.toBeNull()

    const mouseDownEvent = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    scrollArea!.dispatchEvent(mouseDownEvent)
    expect(mouseDownEvent.defaultPrevented).toBe(true)
    expectScrollIsolated(option!)
  })

  it('prevents mousedown on LumiPromptInput slash-command popover and isolates scroll', async () => {
    await mount(
      <LumiPromptInput
        value="/"
        commands={[
          { value: 'search', label: 'Search' },
          { value: 'summary', label: 'Summarize' },
        ]}
        onSubmit={() => {}}
      />,
    )

    const panel = document.querySelector<HTMLElement>('[data-slot="prompt-commands"]')
    const list = panel?.querySelector<HTMLElement>('[role="listbox"]')
    expect(panel).not.toBeNull()
    expect(list).not.toBeNull()

    const mouseDownEvent = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    list!.dispatchEvent(mouseDownEvent)
    expect(mouseDownEvent.defaultPrevented).toBe(true)
    expectScrollIsolated(list!)
  })

  it('forwards object and callback refs without extra renders and cleans up listeners on unmount', async () => {
    let renders = 0
    const objectRef = createRef<HTMLDivElement>()
    const callbackRef = vi.fn()

    function Harness({ useObjectRef }: { useObjectRef: boolean }): ReactNode {
      renders += 1
      const ref = usePortalScrollIsolation<HTMLDivElement>(useObjectRef ? objectRef : callbackRef)
      return <div ref={ref} data-testid="isolated" />
    }

    const root = await mount(<Harness useObjectRef />)
    expect(renders).toBe(1)
    const el = document.querySelector<HTMLDivElement>('[data-testid="isolated"]')
    expect(objectRef.current).toBe(el)
    expectScrollIsolated(el!)

    await act(async () => root.render(<Harness useObjectRef={false} />))
    expect(renders).toBe(2)
    expect(objectRef.current).toBeNull()
    expect(callbackRef).toHaveBeenCalledWith(el)
    expectScrollIsolated(el!)

    // Unmounting must detach listeners so wheel events bubble again if node is retained.
    const docWheel = vi.fn()
    document.addEventListener('wheel', docWheel)
    try {
      await act(async () => root.unmount())
      document.body.append(el!)
      el!.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, bubbles: true }))
      expect(docWheel).toHaveBeenCalledTimes(1)
    }
    finally {
      document.removeEventListener('wheel', docWheel)
      el?.remove()
    }
  })
})
