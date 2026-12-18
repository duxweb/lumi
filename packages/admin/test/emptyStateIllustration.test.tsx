// @vitest-environment jsdom
import type { LumiEmptyStateProps } from '../src/react/pages/state.js'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { LumiEmptyState } from '../src/react/pages/state.js'

function renderState(props: Pick<LumiEmptyStateProps, 'kind' | 'illustration' | 'icon' | 'surface' | 'compact'>) {
  const container = document.createElement('div')
  container.innerHTML = renderToStaticMarkup(
    <LumiEmptyState {...props} title="No results" reason="No matches" nextStep="Change the filters" />,
  )
  return container.querySelector<HTMLElement>('[data-slot="empty"]')!
}

describe('search illustration in LumiEmptyState', () => {
  it.each([false, true])('replaces the icon tile with full-size decorative art on a dashed surface (compact: %s)', (compact) => {
    const state = renderState({ kind: 'empty', surface: 'dashed', icon: 'inbox', illustration: 'search', compact })
    expect(state.dataset.surface).toBe('dashed')
    expect(state.getAttribute('role')).toBe('status')
    expect(state.querySelector('[role="heading"]')?.textContent).toBe('No results')
    expect(state.querySelector('[data-slot="empty-description"]')?.textContent).toBe('Change the filters')
    expect(state.querySelector('[data-variant="icon"]')).toBeNull()
    expect(state.querySelectorAll('svg')).toHaveLength(1)
    const art = state.querySelector('svg')!
    expect(art.getAttribute('aria-hidden')).toBe('true')
    expect(art.getAttribute('focusable')).toBe('false')
    expect(art.style.pointerEvents).toBe('none')
    expect(art.style.display).toBe('block')
    expect(art.getAttribute('width')).toBe('136')
    expect(art.getAttribute('height')).toBe('93')
    expect(art.querySelector('text, [id]')).toBeNull()
  })

  it('retains the plain default and its glyph without an illustration', () => {
    const state = renderState({ kind: 'empty' })
    expect(state.dataset.surface).toBe('plain')
    expect(state.querySelector('[data-variant="icon"] svg')).not.toBeNull()
  })

  it('keeps the failure glyph and both recovery lines even when an illustration is supplied', () => {
    const state = renderState({ kind: 'error', illustration: 'search' })
    expect(state.getAttribute('role')).toBe('alert')
    expect(state.dataset.tone).toBe('danger')
    expect(state.querySelector('[data-variant="icon"] svg')).not.toBeNull()
    expect(state.querySelectorAll('[data-slot="empty-description"] p')).toHaveLength(2)
  })
})
