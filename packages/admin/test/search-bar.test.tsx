// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import { LumiSearchBar } from '../src/react/pages/LumiSearchBar.js'

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

it('keeps the input and minimum score mounted across landing and results', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const props = { value: '', onChange: vi.fn(), onSearch: vi.fn(), minimumScore: { label: 'Minimum score', value: 2, onChange: vi.fn() } }
  const landing = { title: 'Library', suggestionLabel: 'Try', suggestions: ['Ink'] }
  try {
    await act(async () => root.render(<LumiSearchBar {...props} landing={landing} />))
    const input = host.querySelector<HTMLInputElement>('.lumi-search-bar__query input')!
    const score = host.querySelector<HTMLInputElement>('form input[type=number]')!
    expect(score.value).toBe('2')
    expect(host.querySelector('h1')?.textContent).toBe('Library')
    // Exercise the submit handler directly; native decimal validation runs in Chromium.
    act(() => {
      host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    })
    expect(document.activeElement).toBe(input)
    expect(props.onSearch).not.toHaveBeenCalled()
    act(() => host.querySelector<HTMLButtonElement>('.lumi-search-bar__suggestions button')!.click())
    expect(props.onChange).toHaveBeenCalledWith('Ink')
    expect(props.onSearch).toHaveBeenCalledWith('Ink')
    await act(async () => root.render(<LumiSearchBar {...props} value="Ink" />))
    expect(host.querySelector('.lumi-search-bar__query input')).toBe(input)
    expect(host.querySelector('h1')).toBeNull()
    expect(host.querySelector('.lumi-search-bar__score input')).toBe(score)
    act(() => {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(props.onChange).toHaveBeenLastCalledWith('')
  }
  finally {
    act(() => root.unmount())
    host.remove()
  }
})

it('submits only a ready search and keeps scope, filter and clear actions separate', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const props = {
    value: '  pen  ',
    onChange: vi.fn(),
    onSearch: vi.fn(),
    onFilter: vi.fn(),
    scope: { value: '', label: 'Library', placeholder: 'Any', options: [{ value: '1', label: 'Manuals' }], onChange: vi.fn() },
    filters: [{ key: 'tag', label: 'Ink', onRemove: vi.fn() }],
  }
  try {
    await act(async () => root.render(<LumiSearchBar {...props} />))
    const form = host.querySelector('form')!
    expect(host.querySelector('[role="combobox"]')).not.toBeNull()
    act(() => host.querySelector<HTMLButtonElement>('[data-slot="tag-close"]')!.click())
    expect(props.filters[0]!.onRemove).toHaveBeenCalledOnce()
    expect(props.onSearch).not.toHaveBeenCalled()
    act(() => form.requestSubmit())
    expect(props.onSearch).toHaveBeenCalledWith('pen')
    await act(async () => root.render(<LumiSearchBar {...props} loading />))
    act(() => form.requestSubmit())
    await act(async () => root.render(<LumiSearchBar {...props} value="   " />))
    act(() => form.requestSubmit())
    expect(props.onSearch).toHaveBeenCalledOnce()
  }
  finally {
    act(() => root.unmount())
    host.remove()
  }
})
