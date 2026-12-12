// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { chartComponentDefinition, chartRegistry, LumiChart } from '../src/charts.js'

const engine = vi.hoisted(() => ({ mount: vi.fn(), release: vi.fn() }))
vi.mock('../src/charts/engine.js', () => ({ mountChart: engine.mount }))

const element = document.createElement('div')
document.body.append(element)
let root = createRoot(element)
afterEach(async () => {
  await act(async () => root.unmount())
  root = createRoot(element)
  vi.resetAllMocks()
})

describe('optional charts capability', () => {
  it('exports a composable native registry', () => {
    expect(Object.keys(chartRegistry)).toEqual(['Chart'])
  })

  it('exposes actual values in an accessible table and releases the canvas', async () => {
    engine.mount.mockReturnValue(engine.release)
    await act(async () => root.render(<LumiChart type="area" ariaLabel="Revenue" valueFormat="currency" points={[{ label: 'Monday', value: 1250 }]} />))
    expect(element.querySelector('figure')?.dataset.chartStatus).toBe('ready')
    expect(element.querySelector('caption')?.textContent).toBe('Revenue')
    expect(element.querySelector('tbody')?.textContent).toBe('Monday$1,250')
    await act(async () => root.render(null))
    expect(engine.release).toHaveBeenCalledOnce()
  })

  it('does not paint a fake donut for zero totals', async () => {
    await act(async () => root.render(<LumiChart type="donut" ariaLabel="Orders" points={[{ label: 'Paid', value: 0 }]} />))
    expect(element.querySelector('[role="status"]')?.textContent).toBe('No data for this period')
    expect(engine.mount).not.toHaveBeenCalled()
    expect(element.querySelector('tbody')?.textContent).toBe('Paid0')
  })

  it('keeps readable data when the renderer fails', async () => {
    engine.mount.mockImplementation(() => {
      throw new Error('Canvas unavailable')
    })
    await act(async () => root.render(<LumiChart type="area" ariaLabel="Orders" points={[{ label: 'Paid', value: 4 }]} />))
    expect(element.querySelector('figure')?.dataset.chartStatus).toBe('error')
    expect(element.querySelector('[role="status"]')?.textContent).toBe('Chart unavailable')
    expect(element.querySelector('tbody')?.textContent).toBe('Paid4')
  })

  it('draws bars as solid amounts against the largest reading, without the engine', async () => {
    await act(async () => root.render(<LumiChart type="bar" ariaLabel="Orders" color={3} points={[{ label: 'Web', value: 40 }, { label: 'App', value: 10 }]} />))
    const fills = Array.from(element.querySelectorAll<HTMLElement>('.lumi-chart__bar-fill'))
    expect(fills.map(fill => fill.style.width)).toEqual(['100%', '25%'])
    expect(fills[0]!.style.getPropertyValue('--lumi-chart-bar-fill')).toBe('var(--chart-3)')
    expect(element.querySelector('[data-slot="segment-bar"]')).toBeNull()
    expect(Array.from(element.querySelectorAll('.lumi-chart__bar-value'), value => value.textContent)).toEqual(['40', '10'])
    expect(engine.mount).not.toHaveBeenCalled()
  })

  it('renders grouped columns with precise and distinguishable accessible readings', async () => {
    const points = [{ label: 'Monday', series: 'Paid', value: 0.25 }, { label: 'Monday', series: 'Free', value: 1 }]
    const props = chartComponentDefinition.props.parse({ type: 'column', ariaLabel: 'Usage', height: 'auto', precision: 2, points })
    expect(() => chartComponentDefinition.props.parse({ ...props, precision: -1 })).toThrow()
    await act(async () => root.render(<LumiChart {...props} />))
    expect(engine.mount).toHaveBeenCalledWith(expect.any(HTMLElement), expect.objectContaining({ type: 'column', points, precision: 2 }))
    expect(element.querySelector('figure')?.dataset.autoHeight).toBe('true')
    expect(element.querySelector('.lumi-chart__bars')).toBeNull()
    expect(element.querySelectorAll('.lumi-chart__legend li')).toHaveLength(2)
    expect(element.querySelector('tbody')?.textContent).toBe('MondayPaid0.25MondayFree1.00')
  })

  it('rejects overlapping columns and keeps the reading table aligned for direct callers', async () => {
    const first = { label: 'Monday', series: 'Paid', value: 2 }
    for (const second of [first, { label: 'Monday', value: 1 }, { ...first, series: ' ' }]) {
      const points = [first, second]
      expect(chartComponentDefinition.props.safeParse({ type: 'column', ariaLabel: 'Usage', points }).success).toBe(false)
      await act(async () => root.render(<LumiChart type="column" ariaLabel="Usage" errorLabel="Invalid groups" points={points} />))
      expect(element.querySelector('[role="status"]')?.textContent).toBe('Invalid groups')
      expect(Array.from(element.querySelectorAll('tbody tr'), row => row.children.length)).toEqual([3, 3])
    }
    expect(engine.mount).not.toHaveBeenCalled()
  })

  it('keeps precise donut readings available with the legend disabled', async () => {
    await act(async () => root.render(<LumiChart type="donut" ariaLabel="Credits" dataLabel="Sources" precision={2} showLegend={false} points={[{ label: 'Free', value: 1 }]} />))
    expect(element.querySelector('.lumi-chart__legend')).toBeNull()
    expect(element.querySelector('figure')?.hasAttribute('data-legend')).toBe(false)
    expect(element.querySelector('.lumi-chart__center strong')?.textContent).toBe('1.00')
    expect(element.querySelector('caption')?.textContent).toBe('Sources')
    expect(element.querySelector('tbody')?.textContent).toBe('Free1.00')
  })
})
