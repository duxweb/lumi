// @vitest-environment jsdom
import type { Spec } from '@json-render/core'
import { createStateStore } from '@json-render/core'
import { JSONUIProvider, Renderer } from '@json-render/react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import { uiRegistry } from '../src/react/index.js'

const spec: Spec = {
  root: 'table',
  state: { rows: [{ id: 1, name: 'Ada' }, { id: 2, name: 'Lin' }], row: null, opened: null, clicked: null },
  elements: {
    table: {
      type: 'Table',
      props: {
        rows: { $state: '/rows' },
        columns: [{ field: 'name', label: 'Name' }, { field: 'actions', kind: 'actions' }],
        activeRow: { $bindState: '/row' },
      },
      slots: { rowActions: ['edit', 'remove'] },
      on: { rowClick: { action: 'setState', params: { statePath: '/clicked', value: true } } },
    },
    edit: {
      type: 'Button',
      props: { label: 'Edit', appearance: 'ghost', size: 'sm' },
      on: { press: { action: 'setState', params: { statePath: '/opened', value: { $state: '/row/id' } } } },
    },
    remove: {
      type: 'Button',
      props: { label: { $item: 'name' }, appearance: 'ghost', size: 'sm' },
      on: { press: { action: 'remove', params: { id: { $state: '/row/id' }, index: { $index: true } } } },
    },
  },
} as Spec

describe('table rowActions slot', () => {
  it('draws the slot in every row, and each control runs its own action with that row', async () => {
    const store = createStateStore(spec.state)
    const remove = vi.fn(async () => {})
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    await act(async () => root.render(
      <JSONUIProvider registry={uiRegistry} store={store} handlers={{ remove }}>
        <Renderer spec={spec} registry={uiRegistry} />
      </JSONUIProvider>,
    ))
    const buttons = (label: string): HTMLButtonElement[] => [...container.querySelectorAll('button')].filter(button => button.textContent?.trim() === label)
    expect(buttons('Edit')).toHaveLength(2)
    expect(buttons('Lin')).toHaveLength(1)
    await act(async () => buttons('Edit')[1]!.click())
    expect(store.get('/opened')).toBe(2)
    // A control in the row does not also open the row.
    expect(store.get('/clicked')).toBeNull()
    await act(async () => buttons('Ada')[0]!.click())
    expect(remove).toHaveBeenCalledWith({ id: 1, index: 0 })
    await act(async () => root.unmount())
    container.remove()
  })

  it('folds the row controls into a vertical ⋯ menu of labelled items', async () => {
    const folded = {
      ...spec,
      elements: {
        ...spec.elements,
        table: { ...spec.elements.table, slots: { rowActions: ['edit', 'remove', 'hidden'] } },
        edit: { type: 'Button', props: { label: 'Edit', icon: 'edit' } },
        remove: { type: 'Button', props: { label: 'Delete', icon: 'delete-02', appearance: 'danger' } },
        hidden: { type: 'Button', props: { label: 'Never' }, visible: false },
        outside: { type: 'Button', props: { label: 'Create' } },
      },
    } as Spec
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    await act(async () => root.render(
      <JSONUIProvider registry={uiRegistry} store={createStateStore(folded.state)}>
        <Renderer spec={folded} registry={uiRegistry} />
        <Renderer spec={{ ...folded, root: 'outside' } as Spec} registry={uiRegistry} />
      </JSONUIProvider>,
    ))
    const cell = container.querySelector('[data-slot="table-row-actions"]')!
    // One trigger per row; the controls wait in the menu.
    const triggers = [...cell.querySelectorAll('button')].filter(button => !button.closest('[hidden]'))
    expect(triggers).toHaveLength(1)
    expect(triggers[0]!.getAttribute('aria-label')).toMatch(/Row actions/)
    await act(async () => triggers[0]!.click())
    const items = [...document.body.querySelectorAll('[data-slot="menu-item"]')].filter(item => !item.closest('[hidden]'))
    expect(items.map(item => item.textContent)).toEqual(['Edit', 'Delete'])
    expect(items[0]!.querySelector('svg')).not.toBeNull()
    expect(items[1]!.className).toContain('text-destructive')
    // Outside a row the same button keeps the solid default.
    const create = [...container.querySelectorAll('button')].find(button => button.textContent === 'Create')!
    expect(create.dataset.variant).toBe('default')
    await act(async () => root.unmount())
    container.remove()
  })

  it('shows no ⋯ for a row whose controls are all hidden', async () => {
    const none = {
      ...spec,
      elements: {
        ...spec.elements,
        table: { ...spec.elements.table, slots: { rowActions: ['hidden'] } },
        hidden: { type: 'Button', props: { label: 'Never' }, visible: false },
      },
    } as Spec
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    await act(async () => root.render(
      <JSONUIProvider registry={uiRegistry} store={createStateStore(none.state)}>
        <Renderer spec={none} registry={uiRegistry} />
      </JSONUIProvider>,
    ))
    const cell = container.querySelector('[data-slot="table-row-actions"]')!
    expect([...cell.querySelectorAll('button')].filter(button => !button.closest('[hidden]'))).toHaveLength(0)
    await act(async () => root.unmount())
    container.remove()
  })
})

describe('table cells edited in place', () => {
  async function mount(onCellEdit?: (edit: { row: Record<string, unknown>, field: string, value: unknown }) => Promise<void>) {
    const { LumiTable } = await import('../src/components/display.js')
    const container = document.createElement('div')
    document.body.append(container)
    const root = createRoot(container)
    await act(async () => root.render(
      <LumiTable
        rows={[{ id: 1, name: 'Ada', sort: 20, enabled: true, role: 'admin' }]}
        columns={[
          { field: 'name', label: 'Name', editable: true },
          { field: 'sort', label: 'Sort', editable: true, editor: 'number' },
          { field: 'role', label: 'Role', editable: true, options: [{ label: 'Admin', value: 'admin' }, { label: 'Editor', value: 'editor' }] },
          { field: 'enabled', label: 'Enabled', kind: 'switch', editable: true },
          { field: 'id', label: 'ID' },
        ]}
        onCellEdit={onCellEdit}
      />,
    ))
    return {
      container,
      cleanup: async () => {
        await act(async () => root.unmount())
        container.remove()
      },
    }
  }

  it('saves a flipped switch and a retyped text through onCellEdit, and leaves unchanged text alone', async () => {
    let settle: () => void = () => {}
    const edits = vi.fn(() => new Promise<void>((resolve) => {
      settle = resolve
    }))
    const view = await mount(edits)
    const toggle = view.container.querySelector<HTMLButtonElement>('[data-slot="table-switch"] [role="switch"]')!
    expect(toggle.getAttribute('aria-checked')).toBe('true')
    await act(async () => toggle.click())
    expect(edits).toHaveBeenLastCalledWith({ row: expect.objectContaining({ id: 1 }), field: 'enabled', value: false })
    // The new value shows, and the control waits, until the save settles.
    expect(toggle.getAttribute('aria-checked')).toBe('false')
    expect(toggle.disabled).toBe(true)
    await act(async () => settle())
    expect(toggle.disabled).toBe(false)

    const triggers = view.container.querySelectorAll<HTMLButtonElement>('.lumi-inline-edit__value')
    // Name, Sort, and Role all rest as click-to-edit pills; plain ID stays plain text.
    expect(triggers).toHaveLength(3)
    const value = triggers[0]!
    expect(value.getAttribute('aria-label')).toBe('Edit Name')
    await act(async () => value.click())
    const input = view.container.querySelector<HTMLInputElement>('.lumi-inline-edit__editor input')!
    expect(input.value).toBe('Ada')
    // Enter with the same text saves nothing.
    await act(async () => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))
    expect(edits).toHaveBeenCalledTimes(1)
    await act(async () => view.container.querySelectorAll<HTMLButtonElement>('.lumi-inline-edit__value')[0]!.click())
    const again = view.container.querySelector<HTMLInputElement>('.lumi-inline-edit__editor input')!
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
    await act(async () => {
      setter.call(again, 'Ada Lovelace')
      again.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await act(async () => again.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))
    expect(edits).toHaveBeenLastCalledWith({ row: expect.objectContaining({ id: 1 }), field: 'name', value: 'Ada Lovelace' })
    await act(async () => settle())

    // Numeric editable column opens a number input and saves a parsed number.
    await act(async () => view.container.querySelectorAll<HTMLButtonElement>('.lumi-inline-edit__value')[1]!.click())
    const numInput = view.container.querySelector<HTMLInputElement>('.lumi-inline-edit__editor input[type="number"]')!
    expect(numInput.value).toBe('20')
    await act(async () => {
      setter.call(numInput, '25')
      numInput.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await act(async () => numInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))
    expect(edits).toHaveBeenLastCalledWith({ row: expect.objectContaining({ id: 1 }), field: 'sort', value: 25 })
    await act(async () => settle())
    await view.cleanup()
  })

  it('shows values without editing controls when nothing saves them', async () => {
    const view = await mount()
    expect(view.container.querySelector('.lumi-inline-edit__value')).toBeNull()
    expect(view.container.querySelector<HTMLButtonElement>('[data-slot="table-switch"] [role="switch"]')!.disabled).toBe(true)
    await view.cleanup()
  })
})
