// @vitest-environment jsdom
import type { ReactNode } from 'react'
import { createLumi, createSimpleDataProvider, LumiProvider } from '@duxweb/lumi'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, onTestFinished, vi } from 'vitest'
import { LumiBookshelf } from '../src/react/pages/LumiBookshelf.js'

const books = [
  { id: 4, name: 'Atlas', color: '#2b97af', enabled: false, count: 64 },
  { id: 7, name: 'Field notes', color: 'url(invalid)', enabled: true, count: 0 },
]
const props = {
  items: books,
  getKey: (item: typeof books[number]) => item.id,
  getTitle: (item: typeof books[number]) => item.name,
  getCountLabel: (item: typeof books[number]) => `${item.count} docs`,
  getStatus: (item: typeof books[number]) => ({ label: item.enabled ? 'Enabled' : 'Disabled', active: item.enabled }),
}

function setup() {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  const context = createLumi({ dataProvider: createSimpleDataProvider({ apiUrl: 'https://example.test' }) })
  onTestFinished(async () => {
    await act(async () => root.unmount())
    container.remove()
  })
  return {
    container,
    render: (children: ReactNode) => act(async () => root.render(<LumiProvider context={context} registry={{}}>{children}</LumiProvider>)),
  }
}

describe('bookshelf results', () => {
  it('renders keyed card results with stable jackets and accepts only hex accents', async () => {
    const { container, render } = setup()
    const view = (items: typeof books) => (
      <LumiBookshelf
        {...props}
        items={items}
        ariaLabel="Library"
        getAccent={book => book.color}
        getImprint={() => 'Reference'}
        getIcon={() => 'book-open-01'}
      />
    )
    await render(view(books))
    expect(container.querySelector('ul')?.getAttribute('aria-label')).toBe('Library')
    expect(container.querySelectorAll('li')).toHaveLength(2)
    expect(container.querySelector('button')).toBeNull()
    const covers = container.querySelectorAll<HTMLElement>('[data-jacket]')
    expect(covers[0]?.textContent).toContain('Reference')
    expect(covers[0]?.style.getPropertyValue('--lumi-book-accent')).toBe('#2b97af')
    expect(covers[1]?.style.getPropertyValue('--lumi-book-accent')).toBe('')
    expect(container.querySelector('ul')?.style.getPropertyValue('--lumi-card-list-min')).toBe('198px')
    expect(container.querySelector('footer .lumi-collection-status')?.textContent).toBe('Disabled')
    expect(container.querySelector('footer .lumi-bookshelf__count')?.textContent).toBe('64 docs')
    expect(container.querySelector('li:last-child footer')?.textContent).toContain('0 docs')
    expect(container.querySelector('li:last-child footer')?.textContent).toContain('Enabled')
    await render(view(books.slice(1)))
    expect(container.querySelector('[data-jacket]')).toBe(covers[1])
    expect(container.textContent).not.toContain('Atlas')
  })

  it('separates the printed series from the short title but keeps the full accessible name', async () => {
    const { container, render } = setup()
    const name = 'Reference · Atlas'
    await render(
      <LumiBookshelf
        {...props}
        getTitle={() => name}
        getImprint={() => 'Reference'}
        getCoverTitle={() => 'Atlas'}
        getActions={() => []}
        onOpen={vi.fn()}
      />,
    )
    expect(container.querySelector('article')?.getAttribute('aria-label')).toBe(name)
    expect(container.querySelector('button')?.getAttribute('aria-label')).toBe(name)
    expect(container.querySelector('.lumi-bookshelf__cover')?.getAttribute('title')).toBe(name)
    expect(container.querySelector('.lumi-bookshelf__imprint')?.textContent).toBe('Reference')
    expect(container.querySelector('.lumi-bookshelf__title')?.textContent).toBe('Atlas')
    expect(container.querySelector('footer button')).toBeNull()
  })

  it('opens even an inactive record and keeps management controls separate', async () => {
    const { container, render } = setup()
    const open = vi.fn()
    const edit = vi.fn()
    await render(
      <LumiBookshelf
        {...props}
        onOpen={open}
        getActions={book => [{ key: 'edit', label: 'Edit', icon: 'edit', onSelect: () => edit(book) }]}
      />,
    )
    const cover = container.querySelector<HTMLButtonElement>('button[aria-label="Atlas"]')!
    expect(cover.type).toBe('button')
    expect(cover.querySelector('button')).toBeNull()
    const trigger = container.querySelector<HTMLButtonElement>('footer button')!
    expect(trigger.getAttribute('aria-label')).toContain('Atlas')
    await act(async () => {
      trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    })
    const editButton = document.querySelector<HTMLElement>('[role="menuitem"]')!
    expect(editButton.textContent).toContain('Edit')
    expect(editButton.closest('[role="menu"]')?.textContent).not.toContain('Atlas')
    expect(editButton.querySelector('svg')).not.toBeNull()
    await act(async () => editButton.click())
    expect(edit).toHaveBeenCalledWith(books[0])
    expect(open).not.toHaveBeenCalled()
    await act(async () => cover.click())
    expect(open).toHaveBeenCalledExactlyOnceWith(books[0])
  })

  it('uses card list feedback instead of stale covers or placeholder books', async () => {
    const { container, render } = setup()
    const title = vi.fn(props.getTitle)
    await render(<LumiBookshelf {...props} getTitle={title} state={{ kind: 'loading', label: 'Loading library' }} />)
    expect(container.querySelector('[role="status"]')).not.toBeNull()
    expect(title).not.toHaveBeenCalled()
    await render(<LumiBookshelf {...props} items={[]} empty={{ title: 'No books', reason: 'Empty library', nextStep: '' }} />)
    expect(container.textContent).toContain('No books')
    expect(container.querySelector('article')).toBeNull()
  })
})
