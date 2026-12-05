// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { safeHref, safeImageSrc } from '../src/components/agent/markdown.js'
import { indexTree, treeMove } from '../src/components/tree-utils.js'
import { matchesAccept } from '../src/components/upload-shared.js'
import { resolveOutlineIcon } from '../src/icons.js'

describe('ui security and performance regressions', () => {
  it('safeHref strips control chars globally and rejects unsafe or protocol-relative URLs', () => {
    expect(safeHref('https://example.com/docs')).toBe('https://example.com/docs')
    expect(safeHref('mailto:user@example.com')).toBe('mailto:user@example.com')
    expect(safeHref('tel:+1234567890')).toBe('tel:+1234567890')
    expect(safeHref('/docs/intro')).toBe('/docs/intro')
    expect(safeHref('#heading')).toBe('#heading')

    expect(safeHref('javascript:alert(1)')).toBeUndefined()
    expect(safeHref('java\tscript:alert(1)')).toBeUndefined()
    expect(safeHref('java\nscript:alert(1)')).toBeUndefined()
    expect(safeHref('\u0000javascript:alert(1)')).toBeUndefined()
    expect(safeHref('vb\rscript:msgbox(1)')).toBeUndefined()
    expect(safeHref('data:text/html,<script>alert(1)</script>')).toBeUndefined()
    expect(safeHref('//evil.example/phish')).toBeUndefined()
    expect(safeHref('\\/evil.example/phish')).toBeUndefined()
    expect(safeHref('/\\evil.example/phish')).toBeUndefined()
  })

  it('safeImageSrc strips control chars globally and rejects data/protocol-relative URLs', () => {
    expect(safeImageSrc('https://cdn.example.com/a.png')).toBe('https://cdn.example.com/a.png')
    expect(safeImageSrc('/assets/logo.png')).toBe('/assets/logo.png')

    expect(safeImageSrc('data:image/svg+xml,<svg/>')).toBeUndefined()
    expect(safeImageSrc('da\tta:image/png;base64,AA==')).toBeUndefined()
    expect(safeImageSrc('java\tscript:alert(1)')).toBeUndefined()
    expect(safeImageSrc('//evil.example/track.png')).toBeUndefined()
    expect(safeImageSrc('\\/evil.example/track.png')).toBeUndefined()
  })

  it('resolves all bundled shell/table/import/picker icon aliases synchronously', () => {
    const names = [
      'bubble-chat',
      'cancel-01',
      'file-02',
      'file',
      'globe-02',
      'play',
      'folder-open',
      'folder-01',
      'folder-library',
      'translate',
      'drag-drop-vertical',
    ]
    for (const name of names)
      expect(resolveOutlineIcon(name), `expected bundled icon for "${name}"`).toBeDefined()
  })

  it('treeMove with prebuilt index matches unindexed treeMove', () => {
    const items = [
      { value: 'a', label: 'A', children: [{ value: 'a1', label: 'A1' }] },
      { value: 'b', label: 'B' },
      { value: 'c', label: 'C' },
    ]
    const index = indexTree(items)
    expect(treeMove(items, 'c', 'a', 'inside', index)).toEqual(treeMove(items, 'c', 'a', 'inside'))
    expect(treeMove(items, 'a', 'a1', 'inside', index)).toBeUndefined()
  })

  it('matchesAccept supports wildcard tokens alongside extensions and MIME types', () => {
    const file = { name: 'report.csv', type: 'text/csv' }
    expect(matchesAccept(file, '*')).toBe(true)
    expect(matchesAccept(file, '*/*')).toBe(true)
    expect(matchesAccept(file, '.csv')).toBe(true)
    expect(matchesAccept(file, 'text/*')).toBe(true)
    expect(matchesAccept(file, 'image/*')).toBe(false)
  })
})
