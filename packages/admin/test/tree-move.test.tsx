// @vitest-environment jsdom
import type { DataProvider } from '@duxweb/lumi'
import type { Spec } from '@json-render/core'
import { createLumi, LumiSpecPage, validateDocument } from '@duxweb/lumi'
import { createStateStore } from '@json-render/core'
import { QueryClient } from '@tanstack/react-query'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { adminCatalog, adminRegistry } from '../src/react/index.js'

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const spec = {
  root: 'tree',
  state: {
    move: null,
    items: [
      { value: 1, label: 'System', icon: 'settings', children: [{ value: 2, label: 'Users' }, { value: 3, label: 'Roles', tag: 'Custom' }] },
      { value: 4, label: 'Docs', tag: 'Hidden', droppable: false },
    ],
  },
  elements: {
    tree: {
      type: 'Tree',
      props: { items: { $state: '/items' }, defaultExpandAll: true, draggable: true, selectionMode: 'single', value: { $bindState: '/selected' }, moved: { $bindState: '/move' } },
      on: { move: { action: 'request', params: { url: '/menus/move', method: 'POST', payload: { $state: '/move' } } } },
    },
  },
} as unknown as Spec

afterEach(() => {
  document.body.innerHTML = ''
})

function row(host: ParentNode, label: string): HTMLElement {
  const found = [...host.querySelectorAll<HTMLElement>('.lumi-tree__row')].find(element => element.querySelector('.lumi-tree__label')?.textContent === label)!
  found.getBoundingClientRect = () => ({ top: 0, bottom: 40, height: 40, left: 0, right: 200, width: 200, x: 0, y: 0, toJSON: () => ({}) })
  return found
}

async function fire(element: Element, type: string, clientY = 20): Promise<void> {
  await act(async () => {
    element.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientY }))
  })
}

describe('admin Tree drag and drop', () => {
  it('passes lumi-check and refuses a malformed move', () => {
    expect(validateDocument(spec, adminCatalog)).toEqual({ valid: true, issues: [] })
    const wrong = { ...spec, elements: { tree: { ...spec.elements.tree, props: { draggable: true, moved: { id: 1 } } } } }
    expect(validateDocument(wrong, adminCatalog).valid).toBe(false)
  })

  it('sends the move to the backend with its nulls intact', async () => {
    const custom = vi.fn(async () => ({ data: {} }))
    const context = createLumi({ dataProvider: { custom, getList: async () => ({ data: [], total: 0 }) } as unknown as DataProvider })
    const store = createStateStore(spec.state)
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    await act(async () => root.render(
      <LumiSpecPage catalog={adminCatalog} registry={adminRegistry} context={context} queryClient={new QueryClient()} spec={spec} store={store} agent={false} />,
    ))
    for (let step = 0; step < 20 && !host.querySelector('.lumi-tree__row'); step++) {
      await act(async () => {
        await new Promise(resolve => setTimeout(resolve, 10))
      })
    }
    expect(row(host, 'Roles').querySelector('.lumi-tree__tag')?.textContent).toBe('Custom')

    // Onto the lower half of a node that takes no children: after it, at the root.
    await fire(row(host, 'Users'), 'dragstart')
    await fire(row(host, 'Docs'), 'dragover', 30)
    expect(row(host, 'Docs').dataset.drop).toBe('after')
    await fire(row(host, 'Docs'), 'drop', 30)
    await fire(row(host, 'Users'), 'dragend')
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 10))
    })
    expect(store.get('/move')).toEqual({ id: 2, parentId: null, beforeId: null })
    expect(custom).toHaveBeenCalledWith(expect.objectContaining({ url: '/menus/move', method: 'POST', payload: { id: 2, parentId: null, beforeId: null } }))
    await act(async () => root.unmount())
  })
})
