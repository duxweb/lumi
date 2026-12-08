// @vitest-environment jsdom
import type { DesignerNode } from '../src/components/designer/index.js'
import { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createDesignerRegistry,
  LumiDesigner,
  LumiSortableList,
  useDesignerEvent,
  useDesignerInspector,
  useDesignerItem,
  useDesignerTool,
} from '../src/components/designer/index.js'

interface DemoNode extends DesignerNode {
  label: string
}

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let activeRoot: ReturnType<typeof createRoot> | null = null
let activeHost: HTMLDivElement | null = null

function mount(element: React.ReactElement): HTMLDivElement {
  activeHost = document.createElement('div')
  document.body.appendChild(activeHost)
  activeRoot = createRoot(activeHost)
  act(() => {
    activeRoot!.render(element)
  })
  return activeHost
}

afterEach(() => {
  if (activeRoot) {
    act(() => {
      activeRoot!.unmount()
    })
    activeRoot = null
  }
  activeHost?.remove()
  activeHost = null
})

function clickButton(host: HTMLElement, textOrLabel: string): void {
  const buttons = Array.from(host.querySelectorAll('button'))
  const match = buttons.find(
    button => button.textContent?.trim() === textOrLabel || button.getAttribute('aria-label') === textOrLabel,
  )
  expect(match, `button "${textOrLabel}"`).toBeTruthy()
  act(() => {
    match!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
  })
}

describe('lumiDesigner', () => {
  it('supports imperative registry for items, tools, inspectors and events', () => {
    const onAdd = vi.fn()
    const onSelect = vi.fn()
    const onDuplicate = vi.fn()
    const registry = createDesignerRegistry<DemoNode>({
      groups: [{ id: 'basic', label: 'Basic', order: 1 }],
      items: [
        {
          type: 'hero',
          label: 'Hero Banner',
          group: 'basic',
          create: ({ nodes }) => ({ id: `hero_${nodes.length + 1}`, type: 'hero', label: `Hero ${nodes.length + 1}` }),
          renderCanvas: ({ node }) => <div data-testid={`node-${node.id}`}>{node.label}</div>,
        },
      ],
      inspectors: [
        {
          id: 'general',
          label: 'General',
          order: 1,
          render: ({ node, update }) => (
            <button type="button" onClick={() => node && update({ label: 'Updated Hero' })}>
              {node?.label}
            </button>
          ),
        },
        {
          id: 'style',
          label: 'Style',
          order: 2,
          render: () => <div>Style Panel</div>,
        },
      ],
      tools: [
        {
          id: 'dup',
          slot: 'node-floating',
          label: 'Duplicate',
          icon: 'copy',
          onClick: ({ node, designer }) => node && designer.duplicate(node.id),
        },
      ],
    })
    registry.on('add', onAdd)
    registry.on('select', onSelect)
    registry.on('duplicate', onDuplicate)

    function Harness() {
      const [nodes, setNodes] = useState<DemoNode[]>([])
      return <LumiDesigner registry={registry} nodes={nodes} onChange={setNodes} />
    }

    const host = mount(<Harness />)

    // Click palette item to insert and auto-select
    clickButton(host, 'Hero Banner')
    expect(host.querySelector('[data-testid="node-hero_1"]')?.textContent).toBe('Hero 1')
    expect(onAdd).toHaveBeenCalledTimes(1)
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 'hero_1' }))

    // Registered inspectors render full-width tab switcher and update selected node
    clickButton(host, 'Hero 1')
    expect(host.querySelector('[data-testid="node-hero_1"]')?.textContent).toBe('Updated Hero')

    // Switch inspector tab
    clickButton(host, 'Style')
    expect(host.textContent).toContain('Style Panel')

    // Registered floating node tool duplicates the selected node
    clickButton(host, 'Duplicate')
    expect(onDuplicate).toHaveBeenCalledTimes(1)
  })

  it('supports hook-based registration of items, tools, inspectors and event listeners', () => {
    const onSelect = vi.fn()

    function Plugin() {
      useDesignerItem<DemoNode>({
        type: 'card',
        label: 'Promo Card',
        create: ({ nodes }) => ({ id: `card_${nodes.length + 1}`, type: 'card', label: 'Promo' }),
        renderCanvas: ({ node }) => <div>{node.label}</div>,
      })
      useDesignerTool<DemoNode>({
        id: 'clear',
        slot: 'canvas-header',
        label: 'Clear',
        onClick: ({ designer }) => designer.select(null),
      })
      useDesignerInspector<DemoNode>({
        id: 'plugin-props',
        label: 'Plugin Props',
        render: ({ node }) => (
          <div>
            {`Inspector for ${node?.id}`}
          </div>
        ),
      })
      useDesignerEvent<DemoNode, 'select'>('select', onSelect)
      return null
    }

    function Harness() {
      const [nodes, setNodes] = useState<DemoNode[]>([])
      return (
        <LumiDesigner nodes={nodes} onChange={setNodes}>
          <Plugin />
        </LumiDesigner>
      )
    }

    const host = mount(<Harness />)
    clickButton(host, 'Promo Card')
    expect(host.textContent).toContain('Inspector for card_1')
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 'card_1' }))

    clickButton(host, 'Clear')
    expect(onSelect).toHaveBeenLastCalledWith({ id: null, node: null })
  })
})

describe('lumiSortableList', () => {
  it('renders sortable items with stable keys', () => {
    const items = [
      { key: 'a', label: 'Alpha' },
      { key: 'b', label: 'Beta' },
    ]
    const host = mount(
      <LumiSortableList
        items={items}
        getKey={item => item.key}
        onReorder={vi.fn()}
        renderItem={({ item }) => <div>{item.label}</div>}
      />,
    )
    expect(host.textContent).toContain('Alpha')
    expect(host.textContent).toContain('Beta')
  })
})
