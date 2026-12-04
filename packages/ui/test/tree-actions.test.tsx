// @vitest-environment jsdom
import type { ReactNode } from 'react'
import type { CascaderOption } from '../src/catalog/types-public.js'
import type { FilePickerContext, FilePickerFolder, FilePickerFolderActions } from '../src/components/file-picker.js'
import { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LumiFilePickerDialog, LumiFilePickerFolderTree } from '../src/components/file-picker.js'
import { LumiTree } from '../src/components/tree.js'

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
})
function row(name: string): HTMLElement {
  return [...document.querySelectorAll<HTMLElement>('.lumi-tree__row')].find(node => node.querySelector('.lumi-tree__label')?.textContent === name)!
}
function button(name: string): HTMLButtonElement {
  return [...document.querySelectorAll('button')].find(node => node.textContent?.trim() === name || node.getAttribute('aria-label') === name)!
}
async function click(element: HTMLElement): Promise<void> {
  expect(element).toBeTruthy()
  await act(async () => element.click())
}
async function key(element: HTMLElement, key: string, options: KeyboardEventInit = {}): Promise<void> {
  await act(async () => element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options })))
}
async function type(value: string): Promise<void> {
  const input = document.querySelector<HTMLInputElement>('.lumi-tree__editor input, .lumi-tree__create input')!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}
async function menu(name: string): Promise<void> {
  await click(button(`Actions for ${name}`))
}
const folders: FilePickerFolder[] = [{ id: 0, name: 'Brand' }, { id: 'child', name: 'Child', parentId: 0 }, { id: 'docs', name: 'Docs' }]

describe('directory actions', () => {
  it('is opt-in and enforces each row permission and the create-only root', async () => {
    const host = await mount(<LumiFilePickerFolderTree folders={folders} folderId={null} onFolderChange={vi.fn()} />)
    expect(host.querySelector('.lumi-tree__more')).toBeNull()
    const create = vi.fn()
    const rename = vi.fn()
    const remove = vi.fn()
    const actions: FilePickerFolderActions = { create, rename, remove, canCreate: id => id === null, canRename: id => id === 0, canDelete: id => id === 'docs' }
    await act(async () => roots[0]!.root.render(<LumiFilePickerFolderTree folders={folders} folderId={null} onFolderChange={vi.fn()} folderActions={actions} />))
    await menu('Library root')
    expect(Array.from(document.querySelectorAll('[role=menuitem]'), node => node.textContent)).toEqual(['New subfolder'])
    await click(button('New subfolder'))
    await type('  New folder  ')
    await click(button('Save'))
    expect(create).toHaveBeenCalledWith(null, 'New folder')
    await menu('Brand')
    expect(Array.from(document.querySelectorAll('[role=menuitem]'), node => node.textContent)).toEqual(['Rename folder'])
    await key(document.activeElement as HTMLElement, 'Escape')
    await click(row('Brand').querySelector<HTMLElement>('.lumi-tree__toggle')!)
    expect(row('Child').querySelector('.lumi-tree__more')).toBeNull()
    await menu('Docs')
    expect(Array.from(document.querySelectorAll('[role=menuitem]'), node => node.textContent)).toEqual(['Delete folder'])
    expect(rename).not.toHaveBeenCalled()
    expect(remove).not.toHaveBeenCalled()
  })

  it('never offers rename or delete for the root even when every callback is provided', async () => {
    await mount(<LumiFilePickerFolderTree folders={[]} folderId={null} onFolderChange={vi.fn()} folderActions={{ create: vi.fn(), rename: vi.fn(), remove: vi.fn() }} />)
    await menu('Library root')
    expect(Array.from(document.querySelectorAll('[role=menuitem]'), node => node.textContent)).toEqual(['New subfolder'])
  })

  it('rejects blank names, respects composition, and cancels without mutation', async () => {
    const rename = vi.fn()
    await mount(<LumiTree items={[{ value: 1, label: 'One' }]} nodeActions={{ rename }} />)
    await menu('One')
    await click(button('Rename folder'))
    const input = document.querySelector<HTMLInputElement>('.lumi-tree__editor input')!
    await type('  ')
    await key(input, 'Enter')
    expect(document.querySelector('[role=alert]')?.textContent).toBe('Enter a folder name.')
    expect(rename).not.toHaveBeenCalled()
    await type('Draft')
    await key(input, 'Enter', { isComposing: true })
    expect(rename).not.toHaveBeenCalled()
    await click(button('Cancel'))
    expect(row('One')).toBeTruthy()
    expect(rename).not.toHaveBeenCalled()
  })

  it('rechecks permissions before saving and hides actions on disabled or readonly trees', async () => {
    const rename = vi.fn()
    const node = { value: 1, label: 'One' }
    const host = await mount(<LumiTree items={[node]} nodeActions={{ rename }} />)
    await menu('One')
    await click(button('Rename folder'))
    await type('Draft')
    await act(async () => roots[0]!.root.render(<LumiTree items={[node]} nodeActions={{ rename, canRename: () => false }} />))
    await key(document.querySelector<HTMLInputElement>('.lumi-tree__editor input')!, 'Enter')
    expect(document.querySelector('[role=alert]')?.textContent).toBe('This action is no longer available.')
    expect(rename).not.toHaveBeenCalled()
    await key(document.activeElement as HTMLElement, 'Escape')
    await act(async () => roots[0]!.root.render(<LumiTree items={[node]} readonly nodeActions={{ rename }} />))
    expect(host.querySelector('.lumi-tree__more')).toBeNull()
    await act(async () => roots[0]!.root.render(<LumiTree items={[{ ...node, disabled: true }]} nodeActions={{ rename }} />))
    expect(host.querySelector('.lumi-tree__more')).toBeNull()
  })

  it('opens from right click, Shift+F10 and the menu key without selecting the node', async () => {
    const onChange = vi.fn()
    await mount(<LumiTree items={[{ value: 1, label: 'One' }]} onChange={onChange} nodeActions={{ rename: vi.fn() }} />)
    await act(async () => row('One').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })))
    expect(document.querySelector('[role=menu]')).toBeTruthy()
    await key(document.activeElement as HTMLElement, 'Escape')
    const item = row('One').parentElement!
    await act(async () => item.focus())
    await key(item, 'F10', { shiftKey: true })
    expect(document.querySelector('[role=menu]')).toBeTruthy()
    await key(document.activeElement as HTMLElement, 'Escape')
    await key(item, 'ContextMenu')
    expect(document.querySelector('[role=menu]')).toBeTruthy()
    expect(onChange).not.toHaveBeenCalled()
  })

  it('keeps failed inline rename editable, isolates Enter and Escape, and preserves the file draft', async () => {
    const rename = vi.fn().mockRejectedValueOnce(new Error('Name already exists')).mockResolvedValue(undefined)
    const confirm = vi.fn()
    const close = vi.fn()
    const choose = vi.fn()
    let context!: FilePickerContext
    await mount(
      <LumiFilePickerDialog
        open
        value={[{ id: 7, name: 'Chosen.png' }]}
        folders={folders}
        folderActions={{ rename }}
        onFolderChange={choose}
        onConfirm={confirm}
        onOpenChange={close}
        browse={(next) => {
          context = next
          return <p>Files</p>
        }}
      />,
    )
    await menu('Docs')
    await click(button('Rename folder'))
    const input = document.querySelector<HTMLInputElement>('.lumi-tree__editor input')!
    expect(document.activeElement).toBe(input)
    await type('Duplicate')
    await key(input, 'Enter', { ctrlKey: true })
    expect(rename).toHaveBeenCalledWith('docs', 'Duplicate')
    expect(document.querySelector('[role=alert]')?.textContent).toBe('Name already exists')
    expect(input.disabled).toBe(false)
    await type('Unique')
    await key(input, 'Enter')
    expect(rename).toHaveBeenLastCalledWith('docs', 'Unique')
    expect(document.querySelector('.lumi-tree__editor')).toBeNull()
    await menu('Docs')
    await click(button('Rename folder'))
    await type('Unsaved')
    await key(document.activeElement as HTMLElement, 'Escape')
    expect(document.querySelector('.lumi-tree__editor')).toBeNull()
    expect(rename).toHaveBeenCalledTimes(2)
    expect(context.selected.map(file => file.id)).toEqual([7])
    expect(choose).not.toHaveBeenCalled()
    expect(confirm).not.toHaveBeenCalled()
    expect(close).not.toHaveBeenCalled()
  })

  it('blocks known non-empty folders and reports server rejection for unloaded nodes', async () => {
    const remove = vi.fn().mockRejectedValueOnce(new Error('Folder contains files')).mockResolvedValue(undefined)
    const nodes: CascaderOption[] = [{ value: 'parent', label: 'Parent', children: [{ value: 'child', label: 'Child' }] }, { value: 'lazy', label: 'Lazy' }]
    const host = await mount(<LumiTree items={nodes} onLoadChildren={vi.fn()} nodeActions={{ remove }} query="Parent" />)
    await menu('Parent')
    await click(button('Delete folder'))
    expect(document.activeElement).toBe(button('Cancel'))
    expect(remove).not.toHaveBeenCalled()
    await click(button('Delete'))
    expect(document.querySelector('[role=alert]')?.textContent).toBe('Only empty folders can be deleted.')
    expect(remove).not.toHaveBeenCalled()
    await click(button('Cancel'))
    await act(async () => roots[0]!.root.render(<LumiTree items={nodes} onLoadChildren={vi.fn()} nodeActions={{ remove }} />))
    await menu('Lazy')
    await click(button('Delete folder'))
    await click(button('Delete'))
    expect(remove).toHaveBeenCalledWith(nodes[1])
    expect(document.querySelector('[role=alert]')?.textContent).toBe('Folder contains files')
    expect(host.querySelectorAll('[role=treeitem]')).toHaveLength(2)
    await click(button('Delete'))
    expect(document.querySelector('[role=alertdialog]')).toBeNull()
  })

  it('prevents duplicate saves while pending and renders host updates after creation', async () => {
    let resolve!: () => void
    const create = vi.fn(() => new Promise<void>((done) => {
      resolve = done
    }))
    function Host(): ReactNode {
      const [current, setCurrent] = useState<FilePickerFolder[]>([])
      return (
        <LumiFilePickerFolderTree
          folders={current}
          folderId={null}
          onFolderChange={vi.fn()}
          folderActions={{ create: async (parentId, name) => {
            await create()
            setCurrent([{ id: 1, parentId, name }])
          } }}
        />
      )
    }
    await mount(<Host />)
    await menu('Library root')
    await click(button('New subfolder'))
    await type('Created')
    const input = document.querySelector<HTMLInputElement>('.lumi-tree__create input')!
    await key(input, 'Enter')
    await key(input, 'Enter')
    expect(create).toHaveBeenCalledTimes(1)
    expect(button('Save').disabled).toBe(true)
    await key(input, 'Escape')
    expect(document.querySelector('.lumi-tree__create')).toBeTruthy()
    await act(async () => resolve())
    expect(row('Created')).toBeTruthy()
    expect(document.querySelector('.lumi-tree__create')).toBeNull()
  })
})
