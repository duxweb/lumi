// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it } from 'vitest'
import { adaptHeatmap, LumiHeatmap } from '../src/react/pages/LumiHeatmap.js'

describe('lumiHeatmap', () => {
  it('renders grid cells mapped onto 5 intensity levels with legend', async () => {
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    try {
      await act(async () => {
        root.render(
          <LumiHeatmap
            ariaLabel="Hourly activity"
            rows={['Mon', 'Tue']}
            columns={['00', '01', '02']}
            cells={[
              { row: 0, col: 0, value: 0 },
              { row: 0, col: 1, value: 25 },
              { row: 0, col: 2, value: 100, label: 'Peak 100' },
              { row: 1, col: 0, value: 50 },
              { row: 1, col: 1, value: 75 },
            ]}
            caption="Last 7 days"
          />,
        )
      })
      const cells = Array.from(host.querySelectorAll<HTMLElement>('.lumi-heatmap__cell'))
      expect(cells).toHaveLength(6)
      expect(cells.map(cell => cell.dataset.level)).toEqual(['0', '1', '4', '2', '3', '0'])
      expect(cells[2]!.getAttribute('aria-label')).toBe('Peak 100')
      await act(async () => {
        cells[2]!.focus()
      })
      expect(host.querySelector('[role="tooltip"]')?.textContent).toBe('Peak 100')
      await act(async () => {
        cells[2]!.blur()
      })
      expect(host.querySelector('[role="tooltip"]')).toBeNull()
      expect(host.querySelectorAll('.lumi-heatmap__swatch')).toHaveLength(5)
      expect(host.textContent).toContain('Last 7 days')
    }
    finally {
      await act(async () => root.unmount())
      host.remove()
    }
  })

  it('adapts columns for window and bucket fit modes', () => {
    const weeks = Array.from({ length: 52 }, (_, i) => `W${i + 1}`)
    const weekCells = weeks.map((_, i) => ({ row: 0, col: i, value: i + 1 }))
    const wideWindow = adaptHeatmap(['Mon'], weeks, weekCells, 'window', 480)
    const narrowWindow = adaptHeatmap(['Mon'], weeks, weekCells, 'window', 240)
    expect(wideWindow.columns.length).toBeGreaterThan(narrowWindow.columns.length)
    expect(wideWindow.columns.at(-1)).toBe('W52')
    expect(narrowWindow.columns.at(-1)).toBe('W52')

    const hours = Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0'))
    const hourCells = hours.map((_, h) => ({ row: 0, col: h, value: 1 }))
    const wideBucket = adaptHeatmap(['Mon'], hours, hourCells, 'bucket', 520)
    expect(wideBucket.columns).toHaveLength(24)
    const narrowBucket = adaptHeatmap(['Mon'], hours, hourCells, 'bucket', 250)
    expect(narrowBucket.columns).toHaveLength(12)
    expect(narrowBucket.cells[0]!.value).toBe(2)
  })
})
