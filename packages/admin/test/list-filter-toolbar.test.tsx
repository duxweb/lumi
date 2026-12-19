// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { LumiListPage } from '../src/react/pages/LumiListPage.js'

it('lets search shrink without squeezing the panel icon or wrapping filter and reset labels', () => {
  const style = document.createElement('style')
  const pages = readFileSync(resolve(import.meta.dirname, '../src/styles/pages.css'), 'utf8')
  // Only load the toolbar rules into jsdom, not the styles for every Admin page.
  style.textContent = pages.match(/^\.lumi-list-page__(?:search|filter-)[^{}]*\{[^{}]*\}/gm)?.join('\n') ?? ''
  const host = document.createElement('div')
  host.innerHTML = renderToStaticMarkup(
    <LumiListPage
      title="Logs"
      search={{ value: '', onChange: () => {} }}
      panel={{ layout: 'panel', active: 12, onReset: () => {}, bar: { schema: { fields: [] }, applyMode: 'immediate' } }}
    />,
  )
  document.head.append(style)
  document.body.append(host)
  try {
    const toggle = host.querySelector('.lumi-list-page__filter-toggle')!
    const reset = host.querySelector('.lumi-list-page__filter-reset')!
    for (const button of [toggle, reset]) {
      const css = getComputedStyle(button)
      expect(css.flexShrink).toBe('0')
      expect(css.whiteSpace).toBe('nowrap')
    }
    expect(getComputedStyle(toggle.querySelector('svg')!).flexShrink).toBe('0')
    expect(getComputedStyle(host.querySelector('.lumi-list-page__search')!).flexShrink).toBe('1')
    expect(toggle.querySelector('.lumi-list-page__filter-count')?.textContent).toBe('12')
  }
  finally {
    host.remove()
    style.remove()
  }
})
