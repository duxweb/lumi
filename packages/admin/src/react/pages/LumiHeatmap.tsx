import type { CSSProperties, ReactElement } from 'react'
import { getCachedNumberFormat } from '@duxweb/lumi'
import { useUiText } from '@duxweb/lumi-ui'
import { useLayoutEffect, useMemo, useRef, useState } from 'react'

export type LumiHeatmapTone = 'primary' | 'brand' | 'success' | 'info' | 'warning'
export type LumiHeatmapFit = 'none' | 'window' | 'bucket'

export interface LumiHeatmapCell {
  row: number
  col: number
  value: number
  label?: string
}

export interface LumiHeatmapProps {
  rows: readonly string[]
  columns: readonly string[]
  cells: readonly LumiHeatmapCell[]
  ariaLabel: string
  tone?: LumiHeatmapTone
  fit?: LumiHeatmapFit
  caption?: string
  showLegend?: boolean
  className?: string
}

export interface AdaptedHeatmap {
  columns: string[]
  headers: string[]
  cells: LumiHeatmapCell[]
}

const BUCKET_STEPS = [1, 2, 3, 4, 6] as const
const HEATMAP_GAP = 4
const WINDOW_STRIDE = 21
const BUCKET_STRIDE = 17
const ROW_LABEL_WIDTH = 40

function levelOf(value: number, max: number): 0 | 1 | 2 | 3 | 4 {
  if (value <= 0 || max <= 0)
    return 0
  const ratio = value / max
  if (ratio <= 0.25)
    return 1
  if (ratio <= 0.5)
    return 2
  if (ratio <= 0.75)
    return 3
  return 4
}

function spaceHeaders(labels: readonly string[], availWidth: number, minLabelPx: number): string[] {
  const count = labels.length
  if (count === 0)
    return []
  const colPx = availWidth > 0 ? availWidth / count : 18
  const step = Math.max(1, Math.ceil(minLabelPx / Math.max(colPx, 1)))
  return labels.map((label, index) => (index % step === 0 ? label : ''))
}

/**
 * Adapts columns and cells to the available container width:
 * - `none`: keeps all columns and labels as provided.
 * - `window`: slices the rightmost columns that fit comfortably at ~20px stride.
 * - `bucket`: merges adjacent columns (e.g. 24h -> 12x2h / 8x3h) when narrow so the grid fills 100% width.
 */
export function adaptHeatmap(
  rows: readonly string[],
  columns: readonly string[],
  cells: readonly LumiHeatmapCell[],
  fit: LumiHeatmapFit,
  containerWidth: number,
  locale?: string,
): AdaptedHeatmap {
  if (fit === 'none' || columns.length === 0) {
    return {
      columns: [...columns],
      headers: [...columns],
      cells: [...cells],
    }
  }
  const hasRowLabels = rows.some(Boolean)
  const labelWidth = hasRowLabels ? ROW_LABEL_WIDTH : 0
  const avail = Math.max(0, containerWidth - labelWidth)

  if (fit === 'window') {
    const visible = avail > 0
      ? Math.min(columns.length, Math.max(4, Math.floor((avail + HEATMAP_GAP) / WINDOW_STRIDE)))
      : Math.min(columns.length, 16)
    const offset = columns.length - visible
    const slicedCols = columns.slice(offset)
    const remapped: LumiHeatmapCell[] = []
    for (const cell of cells) {
      if (cell.col >= offset && cell.col < columns.length)
        remapped.push({ ...cell, col: cell.col - offset })
    }
    return {
      columns: slicedCols,
      headers: spaceHeaders(slicedCols, avail > 0 ? avail : visible * WINDOW_STRIDE, 44),
      cells: remapped,
    }
  }

  // `bucket` mode: merge adjacent columns cleanly when the container is too narrow for every column.
  const maxCols = avail > 0 ? Math.max(4, Math.floor((avail + HEATMAP_GAP) / BUCKET_STRIDE)) : columns.length
  let step = 6
  for (const candidate of BUCKET_STEPS) {
    if (Math.ceil(columns.length / candidate) <= maxCols) {
      step = candidate
      break
    }
  }
  if (step === 1) {
    return {
      columns: [...columns],
      headers: spaceHeaders(columns, avail > 0 ? avail : columns.length * BUCKET_STRIDE, 28),
      cells: [...cells],
    }
  }

  const fmt = getCachedNumberFormat(locale)
  const bucketCount = Math.ceil(columns.length / step)
  const bucketCols: string[] = []
  const bucketEnd: string[] = []
  for (let b = 0; b < bucketCount; b += 1) {
    const startIdx = b * step
    const endIdx = Math.min(columns.length - 1, startIdx + step - 1)
    bucketCols.push(columns[startIdx] ?? '')
    bucketEnd.push(columns[endIdx] ?? '')
  }
  const sums = new Map<string, number>()
  for (const cell of cells) {
    if (cell.col < 0 || cell.col >= columns.length)
      continue
    const b = Math.floor(cell.col / step)
    const key = `${cell.row}:${b}`
    sums.set(key, (sums.get(key) ?? 0) + cell.value)
  }
  const merged: LumiHeatmapCell[] = []
  for (let rowIndex = 0; rowIndex < rows.length; rowIndex += 1) {
    for (let b = 0; b < bucketCount; b += 1) {
      const value = sums.get(`${rowIndex}:${b}`) ?? 0
      const rangeText = bucketCols[b] === bucketEnd[b] ? bucketCols[b] : `${bucketCols[b]}–${bucketEnd[b]}`
      const label = [rows[rowIndex], rangeText, fmt.format(value)].filter(Boolean).join(' · ')
      merged.push({ row: rowIndex, col: b, value, label })
    }
  }
  return {
    columns: bucketCols,
    headers: spaceHeaders(bucketCols, avail > 0 ? avail : bucketCount * BUCKET_STRIDE, 28),
    cells: merged,
  }
}

/**
 * Compact density grid for calendar activity or weekday-by-hour distributions.
 * Each cell maps its value onto a 5-step intensity scale over the active tone.
 */
export function LumiHeatmap({
  rows,
  columns,
  cells,
  ariaLabel,
  tone = 'primary',
  fit = 'none',
  caption,
  showLegend = true,
  className,
}: LumiHeatmapProps): ReactElement {
  const { t, locale } = useUiText()
  const figureRef = useRef<HTMLElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [hovered, setHovered] = useState<{ tip: string, x: number, y: number } | null>(null)

  useLayoutEffect(() => {
    const el = scrollRef.current
    if (!el || fit === 'none')
      return
    const update = (): void => {
      const next = Math.floor(el.clientWidth)
      setWidth(prev => (prev === next ? prev : next))
    }
    update()
    if (typeof ResizeObserver === 'undefined')
      return
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [fit])

  const showTip = (target: HTMLElement, tip: string): void => {
    const figure = figureRef.current
    if (!figure)
      return
    const fRect = figure.getBoundingClientRect()
    const cRect = target.getBoundingClientRect()
    const rawX = cRect.left - fRect.left + cRect.width / 2
    const x = fRect.width > 0 ? Math.min(Math.max(rawX, 48), Math.max(48, fRect.width - 48)) : rawX
    const y = cRect.top - fRect.top
    setHovered({ tip, x, y })
  }

  const adapted = useMemo(
    () => adaptHeatmap(rows, columns, cells, fit, width, locale),
    [rows, columns, cells, fit, width, locale],
  )
  const fmt = getCachedNumberFormat(locale)
  const lookup = new Map<string, LumiHeatmapCell>()
  let peak = 0
  for (const cell of adapted.cells) {
    lookup.set(`${cell.row}:${cell.col}`, cell)
    if (cell.value > peak)
      peak = cell.value
  }
  const hasRowLabels = rows.some(Boolean)
  const hasColLabels = adapted.headers.some(Boolean)
  const colCount = Math.max(adapted.columns.length, 1)
  return (
    <figure
      ref={figureRef}
      className={['lumi-heatmap', className].filter(Boolean).join(' ')}
      data-slot="heatmap"
      data-tone={tone}
      data-fit={fit}
      aria-label={ariaLabel}
    >
      <div ref={scrollRef} className="lumi-heatmap__scroll">
        <div
          className="lumi-heatmap__grid"
          role="grid"
          aria-label={ariaLabel}
          onMouseLeave={() => setHovered(null)}
          style={{
            '--lumi-heatmap-cols': colCount,
            '--lumi-heatmap-label-col': hasRowLabels ? '2.25rem' : '0px',
          } as CSSProperties}
        >
          {hasColLabels && (
            <div className="lumi-heatmap__head" role="row">
              {hasRowLabels && <span className="lumi-heatmap__corner" aria-hidden />}
              {adapted.headers.map((column, colIndex) => (
                <span key={`${column}-${colIndex}`} className="lumi-heatmap__col" role="columnheader">
                  {column}
                </span>
              ))}
            </div>
          )}
          {rows.map((rowLabel, rowIndex) => (
            <div key={`${rowLabel}-${rowIndex}`} className="lumi-heatmap__row" role="row">
              {hasRowLabels && (
                <span className="lumi-heatmap__row-label" role="rowheader">
                  {rowLabel}
                </span>
              )}
              {adapted.columns.map((colLabel, colIndex) => {
                const cell = lookup.get(`${rowIndex}:${colIndex}`)
                const value = cell?.value ?? 0
                const level = levelOf(value, peak)
                const tip = cell?.label ?? [rowLabel, colLabel, fmt.format(value)].filter(Boolean).join(' · ')
                return (
                  <span
                    key={`${rowIndex}:${colIndex}`}
                    className="lumi-heatmap__cell"
                    role="gridcell"
                    tabIndex={0}
                    data-level={level}
                    aria-label={tip}
                    onMouseEnter={event => showTip(event.currentTarget, tip)}
                    onFocus={event => showTip(event.currentTarget, tip)}
                    onBlur={() => setHovered(null)}
                  />
                )
              })}
            </div>
          ))}
        </div>
      </div>
      {hovered && (
        <div className="lumi-heatmap__tooltip" role="tooltip" style={{ left: hovered.x, top: hovered.y }}>
          {hovered.tip}
        </div>
      )}
      {(caption || showLegend) && (
        <figcaption className="lumi-heatmap__foot">
          {caption ? <span className="lumi-heatmap__caption">{caption}</span> : <span />}
          {showLegend && (
            <span className="lumi-heatmap__legend" aria-hidden>
              <span>{t('lumi.heatmap.less', 'Less')}</span>
              {[0, 1, 2, 3, 4].map(level => (
                <i key={level} className="lumi-heatmap__swatch" data-level={level} />
              ))}
              <span>{t('lumi.heatmap.more', 'More')}</span>
            </span>
          )}
        </figcaption>
      )}
    </figure>
  )
}
