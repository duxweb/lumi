// @vitest-environment jsdom
import type { ReactNode } from 'react'
import type { FilePickerContext, FilePickerGridItem, FilePickerItem } from '../src/components/file-picker.js'
import { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { LumiFilePicker, LumiFilePickerDialog, LumiFilePickerGrid, LumiFilePickerNavigation } from '../src/components/file-picker.js'

const files: FilePickerItem[] = [{ id: 1, name: 'one.png' }, { id: 2, name: 'two.pdf' }, { id: 3, name: 'three.png' }]
const folders = [{ id: 0, name: 'Brand' }, { id: 'child', name: 'Campaigns', parentId: 0 }, { id: 'docs', name: 'Documents' }]
const kinds = [{ value: 'all', label: 'All files' }, { value: 'image', label: 'Images' }]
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
  vi.useRealTimers()
})

async function click(target: Element | null | undefined): Promise<void> {
  expect(target, 'click target').toBeTruthy()
  await act(async () => (target as HTMLElement).click())
}

function button(label: string): HTMLButtonElement | undefined {
  return [...document.querySelectorAll('button')].find(item => item.textContent?.trim() === label)
}

async function type(input: HTMLInputElement, value: string): Promise<void> {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

function treeItem(label: string): HTMLElement | undefined {
  return [...document.querySelectorAll<HTMLElement>('[role="treeitem"]')].find(item => item.querySelector(':scope > .lumi-tree__row .lumi-tree__label')?.textContent === label)
}

function treeRow(label: string): HTMLElement | null | undefined {
  return treeItem(label)?.querySelector<HTMLElement>(':scope > .lumi-tree__row')
}

async function press(key: string): Promise<void> {
  await act(async () => document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })))
}

async function chooseKind(label: string): Promise<void> {
  const trigger = document.querySelector<HTMLElement>('[role="combobox"][aria-label="File type"]')!
  await act(async () => trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })))
  const option = [...document.querySelectorAll<HTMLElement>('[data-slot="select-content"] [role="option"]')].find(item => item.textContent?.trim() === label)
  expect(option, 'kind option').toBeTruthy()
  await act(async () => option!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })))
}

describe('file picker', () => {
  it('keeps the flat field API: single replacement, cancel, reopen, confirm and remove', async () => {
    const onChange = vi.fn()
    const onCancel = vi.fn()
    let context!: FilePickerContext
    const host = await mount(
      <LumiFilePicker
        defaultValue={[files[0]!]}
        onChange={onChange}
        onCancel={onCancel}
        browse={(next) => {
          context = next
          return <LumiFilePickerGrid context={next} items={files} />
        }}
      />,
    )
    await click(host.querySelector('[data-testid="file-picker-trigger"]'))
    expect(context.folderId).toBeNull()
    expect(context.kind).toBe('all')
    expect(document.querySelector('[data-slot="file-picker-navigation"]')).toBeNull()
    expect(document.querySelector('[data-slot="file-picker-main"]')?.getAttribute('data-layout')).toBe('single')
    expect(document.querySelector('[role="tree"], [data-testid="file-picker-tree-toggle"]')).toBeNull()
    await click(document.querySelector('[role="option"][title="two.pdf"]'))
    expect(context.selected.map(file => file.id)).toEqual([2])
    expect(onChange).not.toHaveBeenCalled()
    await click(button('Cancel'))
    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(host.querySelector('[data-testid="file-picker-value"]')?.textContent).toContain('one.png')
    await click(host.querySelector('[data-testid="file-picker-trigger"]'))
    expect(context.selected.map(file => file.id)).toEqual([1])
    await act(async () => context.toggle(files[1]!))
    await click(button('Confirm'))
    expect(onChange).toHaveBeenLastCalledWith([files[1]])
    expect(host.textContent).toContain('two.pdf')
    await click(host.querySelector('[aria-label="Remove two.pdf"]'))
    expect(onChange).toHaveBeenLastCalledWith([])
  })

  it('integrates the default toolbar with the headless Modal shell and preserves its footer', async () => {
    const onCancel = vi.fn()
    await mount(
      <LumiFilePickerDialog
        open
        title="Choose assets"
        description="Only announced to assistive technology"
        folders={folders}
        kinds={kinds}
        value={[files[0]!]}
        onCancel={onCancel}
        onConfirm={vi.fn()}
        toolbar={<button>Upload new</button>}
      />,
    )
    const dialog = document.querySelector('[role="dialog"]')!
    const heading = dialog.querySelector('[data-slot="dialog-title"]')!
    const description = dialog.querySelector('[data-slot="dialog-description"]')!
    expect(dialog.getAttribute('data-chrome')).toBe('headless')
    expect(heading.closest('.sr-only')).not.toBeNull()
    expect(description.closest('.sr-only')).not.toBeNull()
    expect(dialog.getAttribute('aria-labelledby')).toBe(heading.id)
    expect(dialog.getAttribute('aria-describedby')).toBe(description.id)
    const toolbar = dialog.querySelector('[data-slot="file-picker-toolbar"]')!
    const controls = toolbar.querySelector('[data-slot="file-picker-controls"]')!
    expect(Array.from(controls.children, item => item.className)).toEqual([
      'lumi-file-picker__actions',
      expect.stringContaining('lumi-file-picker__kind'),
      expect.stringContaining('lumi-file-picker__search'),
    ])
    expect(toolbar.lastElementChild?.getAttribute('data-testid')).toBe('file-picker-close')
    expect(controls.querySelector('[role="combobox"]')?.getAttribute('aria-label')).toBe('File type')
    expect(dialog.querySelectorAll('[role="combobox"]')).toHaveLength(1)
    const main = dialog.querySelector('[data-slot="file-picker-main"]')!
    expect(main.getAttribute('data-layout')).toBe('split')
    expect(toolbar.compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    // Tree on the start side, the current folder's files beside it, each in its own scroller.
    const navigation = main.querySelector('[data-slot="file-picker-navigation"]')!
    const body = main.querySelector('[data-slot="file-picker-body"]')!
    expect(navigation.compareDocumentPosition(body) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(navigation.querySelector('[role="tree"]')?.getAttribute('aria-label')).toBe('Folders')
    expect(body.closest('.lumi-file-picker__scroller')).not.toBeNull()
    expect(navigation.contains(body)).toBe(false)
    // No root heading, breadcrumb or folder pills: the root is the first tree node.
    expect(dialog.querySelector('.lumi-file-picker__path, .lumi-file-picker__folders, [aria-current="page"]')).toBeNull()
    expect(treeItem('Library root')?.getAttribute('aria-level')).toBe('1')
    const footer = dialog.querySelector('[data-slot="dialog-footer"]')!
    expect(footer.textContent).toContain('1 selected')
    expect(footer.textContent).toContain('Clear selection')
    expect(footer.querySelector('[data-testid="file-picker-cancel"]')).not.toBeNull()
    expect(footer.querySelector('[data-testid="file-picker-confirm"]')).not.toBeNull()
    await click(dialog.querySelector('[data-testid="file-picker-close"]'))
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it('navigates nested/numeric folders and kinds without clearing the cross-folder draft or query', async () => {
    let context!: FilePickerContext
    await mount(
      <LumiFilePickerDialog
        open
        multiple
        folders={folders}
        kinds={kinds}
        onConfirm={vi.fn()}
        browse={(next) => {
          context = next
          return null
        }}
      />,
    )
    await act(async () => {
      context.toggle(files[0]!)
      context.setQuery('brand')
    })
    expect(treeItem('Library root')?.getAttribute('aria-selected')).toBe('true')
    expect(treeItem('Library root')?.getAttribute('aria-expanded')).toBe('true')
    expect(treeItem('Brand')?.getAttribute('aria-level')).toBe('2')
    expect(treeItem('Brand')?.getAttribute('aria-expanded')).toBe('false')
    // The chevron expands without navigating.
    await click(treeRow('Brand')?.querySelector('.lumi-tree__toggle'))
    expect(treeItem('Brand')?.getAttribute('aria-expanded')).toBe('true')
    expect(context.folderId).toBeNull()
    await click(treeRow('Brand'))
    expect(context.folderId).toBe(0)
    expect(treeItem('Brand')?.getAttribute('aria-selected')).toBe('true')
    expect(treeItem('Library root')?.getAttribute('aria-selected')).toBe('false')
    await click(treeRow('Campaigns'))
    expect(context.folderId).toBe('child')
    expect(treeItem('Campaigns')?.getAttribute('aria-level')).toBe('3')
    expect(document.querySelector('.lumi-file-picker__tree-current')?.textContent).toBe('Campaigns')
    await chooseKind('Images')
    await act(async () => context.toggle(files[1]!))
    expect(context.kind).toBe('image')
    expect(context.query).toBe('brand')
    expect(context.selected.map(file => file.id)).toEqual([1, 2])
    await click(treeRow('Library root'))
    expect(context.folderId).toBeNull()
    expect(context.selected).toHaveLength(2)
    expect(document.querySelector('[role="combobox"][aria-label="File type"]')?.textContent).toContain('Images')
  })

  it('drives the folder tree from the keyboard: arrows expand, Enter opens a folder and never confirms it', async () => {
    const onConfirm = vi.fn()
    let context!: FilePickerContext
    await mount(
      <LumiFilePickerDialog
        open
        folders={folders}
        onConfirm={onConfirm}
        browse={(next) => {
          context = next
          return null
        }}
      />,
    )
    await act(async () => treeItem('Library root')!.focus())
    await press('ArrowDown')
    expect(document.activeElement).toBe(treeItem('Brand'))
    await press('ArrowRight')
    expect(treeItem('Brand')?.getAttribute('aria-expanded')).toBe('true')
    expect(context.folderId).toBeNull()
    await press('ArrowDown')
    expect(document.activeElement).toBe(treeItem('Campaigns'))
    await press('Enter')
    expect(context.folderId).toBe('child')
    await press('ArrowLeft')
    expect(document.activeElement).toBe(treeItem('Brand'))
    await press(' ')
    expect(context.folderId).toBe(0)
    expect(onConfirm).not.toHaveBeenCalled()
    expect(document.querySelector('[role="dialog"]')).not.toBeNull()
  })

  it('reveals the starting folder and tolerates orphan and cyclic parents', async () => {
    let context!: FilePickerContext
    const odd = [...folders, { id: 'lost', name: 'Lost', parentId: 'missing' }, { id: 'a', name: 'Loop A', parentId: 'b' }, { id: 'b', name: 'Loop B', parentId: 'a' }]
    await mount(
      <LumiFilePickerDialog
        open
        folders={odd}
        defaultFolderId="child"
        rootLabel="All files"
        onConfirm={vi.fn()}
        browse={(next) => {
          context = next
          return null
        }}
      />,
    )
    expect(context.folderId).toBe('child')
    expect(treeItem('All files')?.getAttribute('aria-level')).toBe('1')
    expect(treeItem('Brand')?.getAttribute('aria-expanded')).toBe('true')
    expect(treeItem('Campaigns')?.getAttribute('aria-selected')).toBe('true')
    expect(treeItem('Lost')?.getAttribute('aria-level')).toBe('2')
    // A parent cycle still lands every folder in the tree exactly once.
    expect(treeItem('Loop A')?.getAttribute('aria-level')).toBe('2')
    await click(treeRow('Loop A')?.querySelector('.lumi-tree__toggle'))
    expect(treeItem('Loop B')?.getAttribute('aria-level')).toBe('3')
    expect(context.folderId).toBe('child')
    expect(new Set(Array.from(document.querySelectorAll('[role="treeitem"]'), item => item.id)).size).toBe(odd.length + 1)
  })

  it('shows folder loading and failure in place of the tree while the files stay usable', async () => {
    const retry = vi.fn()
    function Host({ loading, error }: { loading?: boolean, error?: string }): ReactNode {
      return <LumiFilePickerDialog open folders={[]} foldersLoading={loading} foldersError={error} onFoldersRetry={retry} onConfirm={vi.fn()}>files</LumiFilePickerDialog>
    }
    const host = await mount(<Host loading />)
    expect(document.querySelector('[role="tree"]')?.getAttribute('aria-busy')).toBe('true')
    expect(treeItem('Library root')).toBeUndefined()
    const root = roots.find(item => item.host === host)!.root
    await act(async () => root.render(<Host error="Folders could not be loaded" />))
    const alert = document.querySelector('[data-slot="file-picker-navigation"] [role="alert"]')!
    expect(alert.textContent).toContain('Folders could not be loaded')
    await click(button('Retry'))
    expect(retry).toHaveBeenCalledTimes(1)
    expect(document.querySelector('[data-slot="file-picker-body"]')?.textContent).toBe('files')
  })

  it('folds the tree into a disclosure on narrow screens and closes it after a folder is chosen', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('max-width'), media: query, addEventListener() {}, removeEventListener() {} }))
    try {
      let context!: FilePickerContext
      await mount(
        <LumiFilePickerDialog
          open
          folders={folders}
          onConfirm={vi.fn()}
          browse={(next) => {
            context = next
            return null
          }}
        />,
      )
      const toggle = document.querySelector<HTMLButtonElement>('[data-testid="file-picker-tree-toggle"]')!
      const aside = document.getElementById(toggle.getAttribute('aria-controls')!)!
      expect(toggle.getAttribute('aria-expanded')).toBe('false')
      expect(toggle.textContent).toContain('Library root')
      expect(aside.hasAttribute('data-open')).toBe(false)
      await click(toggle)
      expect(toggle.getAttribute('aria-expanded')).toBe('true')
      expect(aside.hasAttribute('data-open')).toBe(true)
      await click(treeRow('Documents'))
      expect(context.folderId).toBe('docs')
      expect(toggle.getAttribute('aria-expanded')).toBe('false')
      expect(toggle.textContent).toContain('Documents')
    }
    finally {
      vi.unstubAllGlobals()
    }
  })

  it('supports controlled folder/kind and preserves custom headless chrome', async () => {
    const onConfirm = vi.fn()
    const changedFolder = vi.fn()
    const changedKind = vi.fn()
    let context!: FilePickerContext
    function Host(): ReactNode {
      const [folderId, setFolderId] = useState<string | number | null>(null)
      const [kind, setKind] = useState('all')
      return (
        <LumiFilePickerDialog
          open
          chrome="headless"
          folderId={folderId}
          kind={kind}
          folders={folders}
          kinds={kinds}
          onFolderChange={(id) => {
            changedFolder(id)
            setFolderId(id)
          }}
          onKindChange={(value) => {
            changedKind(value)
            setKind(value)
          }}
          onConfirm={onConfirm}
        >
          {(next) => {
            context = next
            return (
              <>
                <LumiFilePickerNavigation context={next} folders={folders} kinds={kinds} />
                <button onClick={() => next.confirm([files[0]!])}>Use file</button>
              </>
            )
          }}
        </LumiFilePickerDialog>
      )
    }
    await mount(<Host />)
    expect(document.querySelector('[data-slot="file-picker-toolbar"]')).toBeNull()
    expect(document.querySelector('[data-testid="file-picker-confirm"]')).toBeNull()
    expect(document.querySelectorAll('[data-slot="file-picker-navigation"]')).toHaveLength(1)
    expect(document.querySelectorAll('[role="tree"]')).toHaveLength(1)
    await click(treeRow('Brand'))
    await chooseKind('Images')
    expect(changedFolder).toHaveBeenLastCalledWith(0)
    expect(changedKind).toHaveBeenLastCalledWith('image')
    expect(context.folderId).toBe(0)
    expect(treeItem('Brand')?.getAttribute('aria-selected')).toBe('true')
    expect(context.kind).toBe('image')
    await click(button('Use file'))
    expect(onConfirm).toHaveBeenCalledWith([files[0]])
  })

  it('deduplicates and caps uploads and picks, including multiple max=1', async () => {
    let context!: FilePickerContext
    await mount(
      <LumiFilePickerDialog
        open
        multiple
        max={1}
        onConfirm={vi.fn()}
        browse={(next) => {
          context = next
          return <LumiFilePickerGrid context={next} items={files} />
        }}
      />,
    )
    await act(async () => context.setSelected([files[0]!, files[0]!, files[1]!]))
    expect(context.selected).toEqual([files[0]])
    expect(context.full).toBe(true)
    expect(document.querySelector('[title="two.pdf"]')?.getAttribute('aria-disabled')).toBe('true')
    await act(async () => context.toggle(files[1]!))
    expect(context.selected).toEqual([files[0]])
    await act(async () => context.toggle(files[0]!))
    expect(context.full).toBe(false)
    await act(async () => context.setSelected(current => [...current, files[1]!, files[2]!]))
    expect(context.selected).toEqual([files[1]])
  })

  it('ignores old async callbacks after cancel/reopen and blocks mutations while confirming', async () => {
    const onConfirm = vi.fn()
    let context!: FilePickerContext
    let setBusy!: (busy: boolean) => void
    function Host(): ReactNode {
      const [open, setOpen] = useState(true)
      const [busy, changeBusy] = useState(false)
      setBusy = changeBusy
      return (
        <>
          <button onClick={() => setOpen(true)}>Reopen</button>
          <LumiFilePickerDialog
            open={open}
            onOpenChange={setOpen}
            confirming={busy}
            value={[files[0]!]}
            multiple
            onConfirm={onConfirm}
            browse={(next) => {
              context = next
              return null
            }}
          />
        </>
      )
    }
    await mount(<Host />)
    const old = context
    await act(async () => context.cancel())
    await click(button('Reopen'))
    await act(async () => {
      old.setSelected(current => [...current, files[1]!])
      old.setFolderId('docs')
      old.setKind('image')
      old.confirm([files[2]!])
    })
    expect(context.selected).toEqual([files[0]])
    expect(context.folderId).toBeNull()
    expect(context.kind).toBe('all')
    expect(onConfirm).not.toHaveBeenCalled()
    await act(async () => setBusy(true))
    await act(async () => {
      context.clear()
      context.toggle(files[1]!)
      context.setFolderId('docs')
      context.setKind('image')
      context.confirm()
      context.cancel()
    })
    expect(context.open).toBe(true)
    expect(context.selected).toEqual([files[0]])
    expect(context.folderId).toBeNull()
    await act(async () => setBusy(false))
    await act(async () => context.setSelected(current => [...current, files[1]!]))
    await act(async () => context.confirm())
    expect(onConfirm).toHaveBeenLastCalledWith([files[0], files[1]])
  })

  it('keeps the draft usable if a synchronous confirm handler rejects it', async () => {
    let context!: FilePickerContext
    const onCancel = vi.fn()
    await mount(
      <LumiFilePickerDialog
        open
        onCancel={onCancel}
        onConfirm={() => {
          throw new Error('Cannot commit')
        }}
        browse={(next) => {
          context = next
          return null
        }}
      />,
    )
    expect(() => context.confirm()).toThrow('Cannot commit')
    await act(async () => context.toggle(files[0]!))
    expect(context.selected).toEqual([files[0]])
    await act(async () => context.cancel())
    expect(onCancel).toHaveBeenCalledTimes(1)
  })

  it('debounces default search, settles Enter and clears Escape before dismissing', async () => {
    vi.useFakeTimers()
    const cancel = vi.fn()
    let context!: FilePickerContext
    await mount(
      <LumiFilePickerDialog
        open
        onConfirm={vi.fn()}
        onCancel={cancel}
        browse={(next) => {
          context = next
          return null
        }}
      />,
    )
    const search = document.querySelector<HTMLInputElement>('[data-testid="file-picker-search"]')!
    await type(search, 'hero')
    expect(context.query).toBe('')
    await act(async () => vi.advanceTimersByTimeAsync(200))
    expect(context.query).toBe('hero')
    await type(search, 'product')
    await act(async () => search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })))
    expect(context.query).toBe('product')
    await act(async () => search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })))
    expect(context.query).toBe('')
    expect(search.value).toBe('')
    expect(cancel).not.toHaveBeenCalled()
  })

  it('keeps keyboard single-confirm and disallows uploading/error tiles', async () => {
    const onConfirm = vi.fn()
    let context!: FilePickerContext<FilePickerGridItem>
    const items: FilePickerGridItem[] = [files[0]!, { ...files[1]!, status: 'uploading', progress: 40 }, { ...files[2]!, status: 'error' }]
    await mount(
      <LumiFilePickerDialog<FilePickerGridItem>
        open
        onConfirm={onConfirm}
        browse={(next) => {
          context = next
          return <LumiFilePickerGrid context={next} items={items} />
        }}
      />,
    )
    const options = [...document.querySelectorAll<HTMLElement>('[role="option"]')]
    await click(options[1])
    await click(options[2])
    expect(context.selected).toEqual([])
    await act(async () => options[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })))
    expect(document.activeElement).toBe(options[1])
    await act(async () => options[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })))
    expect(onConfirm).toHaveBeenCalledWith([files[0]])
  })
})
