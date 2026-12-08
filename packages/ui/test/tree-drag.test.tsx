// @vitest-environment jsdom
import type { Spec } from '@json-render/core'
import type { ReactNode } from 'react'
import type { CascaderOption } from '../src/catalog/types-public.js'
import { createStateStore } from '@json-render/core'
import { JSONUIProvider, Renderer } from '@json-render/react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { treeMove } from '../src/components/tree-utils.js'
import { LumiTree } from '../src/components/tree.js'
import { loadOutlineIcon } from '../src/icons.js'
import { uiRegistry } from '../src/react/index.js'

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
    await act(async () => root.unmount())
    host.remove()
  }
  document.body.innerHTML = ''
})

const menu: CascaderOption[] = [
  { value: 'system', label: 'System', icon: 'settings', children: [
    { value: 'users', label: 'Users' },
    { value: 'roles', label: 'Roles', tag: 'Custom' },
    { value: 'logs', label: 'Logs', droppable: false },
  ] },
  { value: 'content', label: 'Content', children: [{ value: 'articles', label: 'Articles' }] },
  { value: 'link', label: 'Docs', droppable: false },
]

const key = (value: string): string => `string:${value}`

function row(host: ParentNode, label: string): HTMLElement {
  const found = [...host.querySelectorAll<HTMLElement>('.lumi-tree__row')].find(element => element.querySelector('.lumi-tree__label')?.textContent === label)
  if (!found)
    throw new Error(`No tree row ${label}`)
  // Every row is 40px tall, so `clientY` picks the zone.
  found.getBoundingClientRect = () => ({ top: 0, bottom: 40, height: 40, left: 0, right: 200, width: 200, x: 0, y: 0, toJSON: () => ({}) })
  return found
}

/** jsdom has no DragEvent; React reads the event by its type name. */
async function drag(element: Element, type: string, clientY = 20): Promise<Event> {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientY })
  await act(async () => {
    element.dispatchEvent(event)
  })
  return event
}

const ZONE_Y = { before: 2, inside: 20, after: 38 }

async function dragTo(host: ParentNode, from: string, to: string, zone: keyof typeof ZONE_Y): Promise<Event> {
  await drag(row(host, from), 'dragstart')
  const over = await drag(row(host, to), 'dragover', ZONE_Y[zone])
  if (over.defaultPrevented)
    await drag(row(host, to), 'drop', ZONE_Y[zone])
  await drag(row(host, from), 'dragend')
  return over
}

describe('treeMove', () => {
  it('names the new parent and the sibling the node lands before', () => {
    expect(treeMove(menu, key('roles'), key('users'), 'before')).toEqual({ id: 'roles', parentId: 'system', beforeId: 'users' })
    expect(treeMove(menu, key('users'), key('roles'), 'after')).toEqual({ id: 'users', parentId: 'system', beforeId: 'logs' })
    expect(treeMove(menu, key('users'), key('logs'), 'after')).toEqual({ id: 'users', parentId: 'system', beforeId: null })
    expect(treeMove(menu, key('users'), key('content'), 'inside')).toEqual({ id: 'users', parentId: 'content', beforeId: null })
    expect(treeMove(menu, key('users'), key('content'), 'before')).toEqual({ id: 'users', parentId: null, beforeId: 'content' })
    expect(treeMove(menu, key('articles'), key('link'), 'after')).toEqual({ id: 'articles', parentId: null, beforeId: null })
  })

  it('skips the dragged node when it is the next sibling', () => {
    // After `users` with `roles` lifted out: the next sibling is `logs`.
    expect(treeMove(menu, key('logs'), key('users'), 'after')).toEqual({ id: 'logs', parentId: 'system', beforeId: 'roles' })
  })

  it('refuses a drop onto itself, into its own branch, or inside a node that takes no children', () => {
    expect(treeMove(menu, key('system'), key('system'), 'inside')).toBeUndefined()
    expect(treeMove(menu, key('system'), key('users'), 'before')).toBeUndefined()
    expect(treeMove(menu, key('system'), key('users'), 'inside')).toBeUndefined()
    expect(treeMove(menu, key('users'), key('logs'), 'inside')).toBeUndefined()
    expect(treeMove(menu, key('users'), key('missing'), 'before')).toBeUndefined()
  })

  it('reports nothing when the node would stay where it is', () => {
    expect(treeMove(menu, key('users'), key('roles'), 'before')).toBeUndefined()
    expect(treeMove(menu, key('roles'), key('users'), 'after')).toBeUndefined()
    expect(treeMove(menu, key('logs'), key('system'), 'inside')).toBeUndefined()
    // Not the last child: dropping inside its parent moves it to the end.
    expect(treeMove(menu, key('users'), key('system'), 'inside')).toEqual({ id: 'users', parentId: 'system', beforeId: null })
  })
})

describe('draggable tree', () => {
  it('draws a node icon before the label and a tag after it', async () => {
    await loadOutlineIcon('settings')
    const host = await mount(<LumiTree items={menu} defaultExpandAll />)
    expect(row(host, 'System').querySelector('.lumi-tree__icon')).toBeTruthy()
    expect(row(host, 'Roles').querySelector('.lumi-tree__tag')?.textContent).toBe('Custom')
    expect(row(host, 'Users').querySelector('.lumi-tree__tag')).toBeNull()
  })

  it('is opt-in: rows are not draggable without the prop', async () => {
    const onMove = vi.fn()
    const host = await mount(<LumiTree items={menu} defaultExpandAll onMove={onMove} />)
    expect(row(host, 'Users').getAttribute('draggable')).toBeNull()
    await dragTo(host, 'Users', 'Content', 'inside')
    expect(onMove).not.toHaveBeenCalled()
  })

  it('reports before, after and inside drops and marks the target while dragging', async () => {
    const onMove = vi.fn()
    const host = await mount(<LumiTree items={menu} defaultExpandAll draggable onMove={onMove} />)
    expect(row(host, 'Users').getAttribute('draggable')).toBe('true')

    await drag(row(host, 'Roles'), 'dragstart')
    expect(row(host, 'Roles').dataset.dragging).toBe('true')
    await drag(row(host, 'Users'), 'dragover', ZONE_Y.before)
    expect(row(host, 'Users').dataset.drop).toBe('before')
    await drag(row(host, 'Content'), 'dragover', ZONE_Y.inside)
    expect(row(host, 'Users').dataset.drop).toBeUndefined()
    expect(row(host, 'Content').dataset.drop).toBe('inside')
    await drag(row(host, 'Content'), 'drop', ZONE_Y.inside)
    expect(onMove).toHaveBeenLastCalledWith({ id: 'roles', parentId: 'content', beforeId: null })
    expect(row(host, 'Content').dataset.drop).toBeUndefined()
    expect(row(host, 'Roles').dataset.dragging).toBeUndefined()

    await dragTo(host, 'Roles', 'Users', 'before')
    expect(onMove).toHaveBeenLastCalledWith({ id: 'roles', parentId: 'system', beforeId: 'users' })
    await dragTo(host, 'Users', 'Articles', 'after')
    expect(onMove).toHaveBeenLastCalledWith({ id: 'users', parentId: 'content', beforeId: null })
    await dragTo(host, 'Articles', 'System', 'before')
    expect(onMove).toHaveBeenLastCalledWith({ id: 'articles', parentId: null, beforeId: 'system' })
    expect(onMove).toHaveBeenCalledTimes(4)
  })

  it('refuses impossible drops: no indicator and no move', async () => {
    const onMove = vi.fn()
    const host = await mount(<LumiTree items={menu} defaultExpandAll draggable onMove={onMove} />)
    // Into its own branch.
    expect((await dragTo(host, 'System', 'Users', 'inside')).defaultPrevented).toBe(false)
    // Onto itself.
    expect((await dragTo(host, 'Users', 'Users', 'inside')).defaultPrevented).toBe(false)
    expect(onMove).not.toHaveBeenCalled()
    // A node that takes no children splits into before and after only.
    await drag(row(host, 'Users'), 'dragstart')
    await drag(row(host, 'Docs'), 'dragover', 15)
    expect(row(host, 'Docs').dataset.drop).toBe('before')
    await drag(row(host, 'Docs'), 'dragover', 25)
    expect(row(host, 'Docs').dataset.drop).toBe('after')
    await drag(row(host, 'Docs'), 'drop', 25)
    expect(onMove).toHaveBeenLastCalledWith({ id: 'users', parentId: null, beforeId: null })
  })

  it('does not drag a readonly tree or one that is being searched', async () => {
    const host = await mount(<LumiTree items={menu} defaultExpandAll draggable readonly />)
    expect(row(host, 'Users').getAttribute('draggable')).toBeNull()
    const searched = await mount(<LumiTree items={menu} defaultExpandAll draggable query="user" />)
    expect(row(searched, 'Users').getAttribute('draggable')).toBeNull()
  })

  it('moves the focused node with Alt and the arrow keys', async () => {
    const onMove = vi.fn()
    const host = await mount(<LumiTree items={menu} defaultExpandAll draggable onMove={onMove} />)
    const tree = host.querySelector('[role=tree]')!
    const press = async (label: string, name: string): Promise<void> => {
      await act(async () => row(host, label).closest<HTMLElement>('[role=treeitem]')!.focus())
      await act(async () => {
        tree.dispatchEvent(new KeyboardEvent('keydown', { key: name, altKey: true, bubbles: true }))
      })
    }
    await press('Roles', 'ArrowUp')
    expect(onMove).toHaveBeenLastCalledWith({ id: 'roles', parentId: 'system', beforeId: 'users' })
    await press('Roles', 'ArrowDown')
    expect(onMove).toHaveBeenLastCalledWith({ id: 'roles', parentId: 'system', beforeId: null })
    await press('Roles', 'ArrowLeft')
    expect(onMove).toHaveBeenLastCalledWith({ id: 'roles', parentId: null, beforeId: 'content' })
    await press('Content', 'ArrowRight')
    expect(onMove).toHaveBeenLastCalledWith({ id: 'content', parentId: 'system', beforeId: null })
    // The first child has no sibling above it to move before.
    await press('Users', 'ArrowUp')
    expect(onMove).toHaveBeenCalledTimes(4)
  })

  it('binds the move to state before the JSON `move` action runs', async () => {
    const spec = {
      root: 'tree',
      state: { items: menu, move: null },
      elements: {
        tree: {
          type: 'Tree',
          props: { items: { $state: '/items' }, defaultExpandAll: true, draggable: true, moved: { $bindState: '/move' } },
          on: { move: { action: 'reorder', params: { id: { $state: '/move/id' }, parentId: { $state: '/move/parentId' }, beforeId: { $state: '/move/beforeId' }, move: { $state: '/move' } } } },
        },
      },
    } as unknown as Spec
    const store = createStateStore(spec.state)
    const reorder = vi.fn(async () => {})
    const host = await mount(
      <JSONUIProvider registry={uiRegistry} store={store} handlers={{ reorder }}>
        <Renderer spec={spec} registry={uiRegistry} />
      </JSONUIProvider>,
    )
    await dragTo(host, 'Articles', 'Roles', 'after')
    expect(store.get('/move')).toEqual({ id: 'articles', parentId: 'system', beforeId: 'logs' })
    expect(reorder).toHaveBeenCalledWith({ id: 'articles', parentId: 'system', beforeId: 'logs', move: { id: 'articles', parentId: 'system', beforeId: 'logs' } })
    // A `$state` read of one `null` field resolves to nothing, as upstream does; the whole object keeps its nulls.
    await dragTo(host, 'Roles', 'Docs', 'after')
    expect(store.get('/move')).toEqual({ id: 'roles', parentId: null, beforeId: null })
    expect(reorder).toHaveBeenLastCalledWith({ id: 'roles', parentId: undefined, beforeId: undefined, move: { id: 'roles', parentId: null, beforeId: null } })
  })
})
