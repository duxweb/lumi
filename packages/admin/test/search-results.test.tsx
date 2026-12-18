// @vitest-environment jsdom
import type { LumiSearchHit } from '../src/react/pages/LumiSearchResults.js'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { LumiSearchResults } from '../src/react/pages/LumiSearchResults.js'

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const items = [
  {
    id: 1,
    title: 'First document',
    content: 'Before the match\nMatch and more context',
    highlight: '...<mark>Match</mark>...',
    answer: 'The full answer',
    heading: 'Introduction',
    tags: ['Guides', 'Help'],
    source: 'Library',
    sourceColor: 'teal',
    position: 'Paragraph 1',
    score: 4.126,
  },
  { id: 'second', title: 'Second document', content: 'Plain <mark>text</mark> &amp;', score: 8.25 },
] as const satisfies readonly LumiSearchHit[]

let host: HTMLDivElement
let root: ReturnType<typeof createRoot>

beforeEach(() => {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

describe('search results', () => {
  it('keeps server order and shows static totals, localized positions and relative scores', () => {
    act(() => root.render(<LumiSearchResults items={items} total={14} documentCount={6} durationMs={12} />))
    const summary = host.querySelector('.lumi-search-results__summary')!
    expect(summary.textContent).toContain('14 matching passages')
    expect(summary.textContent).toContain('from 6 documents')
    expect(summary.textContent).toContain('12 ms')
    expect(summary.textContent).toContain('Sorted by relevance')
    expect(summary.querySelector('button, select')).toBeNull()
    const rows = [...host.querySelectorAll('article')]
    expect(rows.map(row => row.querySelector('button')?.textContent)).toEqual(items.map(item => item.title))
    expect(rows.map(row => row.querySelector('.lumi-search-results__score')?.textContent)).toEqual(['4.13', '8.25'])
    expect(rows.map(row => row.querySelectorAll('.lumi-search-results__scale > span').length)).toEqual([6, 6])
    expect(rows.map(row => row.querySelectorAll('[data-active]').length)).toEqual([3, 6])
    expect(rows[0]!.textContent).toContain('Library')
    expect(rows[0]!.textContent).toContain('Paragraph 1')
    expect(rows[1]!.textContent).toContain(items[1].content)
    expect(rows[1]!.querySelector('mark')).toBeNull()
    expect(host.textContent).not.toContain('%')
  })

  it('only recognizes literal mark pairs and decodes Bleve entities once as text', () => {
    const highlight = '<img src=x> <mark>safe &amp; sound</mark> &lt;mark&gt; &amp;lt; <mark>&#34;&#39;&#x1F50D;</mark> <mark onclick="bad()">bad</mark> &#x110000;'
    act(() => root.render(<LumiSearchResults items={[{ ...items[0], highlight }]} />))
    const snippet = host.querySelector('.lumi-search-results__snippet')!
    expect(snippet.querySelector('img, [onclick]')).toBeNull()
    expect(Array.from(snippet.querySelectorAll('mark'), mark => mark.textContent)).toEqual(['safe & sound', '"\'🔍'])
    expect(snippet.textContent).toContain('<img src=x> safe & sound <mark> &lt;')
    expect(snippet.textContent).toContain('<mark onclick="bad()">bad</mark>')
  })

  it('links both native controls to the same body and keeps expansion local until the host changes key', () => {
    act(() => root.render(<LumiSearchResults key="one" items={items} />))
    const [title, toggle, second] = host.querySelectorAll('button')
    expect(title!.type).toBe('button')
    expect(toggle!.type).toBe('button')
    expect(toggle!.textContent).toBe('Expand')
    expect(toggle!.getAttribute('aria-controls')).toBe(title!.getAttribute('aria-controls'))
    const body = document.getElementById(title!.getAttribute('aria-controls')!)!
    expect(body.textContent).toBe('...Match...')
    title!.focus()
    act(() => title!.click())
    expect(document.activeElement).toBe(title)
    expect(title!.getAttribute('aria-expanded')).toBe('true')
    expect(toggle!.getAttribute('aria-expanded')).toBe('true')
    expect(toggle!.textContent).toBe('Collapse')
    expect(second!.getAttribute('aria-expanded')).toBe('false')
    expect(body.textContent).not.toContain('...Match...')
    for (const value of [items[0].content, items[0].answer, items[0].heading, ...items[0].tags])
      expect(body.textContent).toContain(value)
    act(() => second!.click())
    expect(title!.getAttribute('aria-expanded')).toBe('true')
    act(() => toggle!.click())
    expect(body.textContent).toBe('...Match...')
    expect(second!.getAttribute('aria-expanded')).toBe('true')
    act(() => root.render(<LumiSearchResults key="two" items={items} />))
    expect(host.querySelector('[aria-expanded="true"]')).toBeNull()
  })

  it('omits absent data, preserves zeros and leaves empty states to the host', () => {
    const hit = { id: 'x', title: 'Title', content: 'Body' }
    act(() => root.render(<LumiSearchResults items={[hit]} />))
    expect(host.textContent).toContain('1 matching passage')
    expect(host.textContent).not.toContain('document')
    expect(host.querySelector('.lumi-search-results__score, .lumi-search-results__source')).toBeNull()
    act(() => root.render(<LumiSearchResults items={[{ ...hit, score: 0 }]} documentCount={1} durationMs={0} />))
    expect(host.textContent).toContain('from 1 document')
    expect(host.textContent).toContain('0 ms')
    expect(host.textContent).toContain('0.00')
    expect(host.querySelector('[data-active]')).toBeNull()
    act(() => root.render(<LumiSearchResults items={[]} />))
    expect(host.childElementCount).toBe(0)
  })
})
