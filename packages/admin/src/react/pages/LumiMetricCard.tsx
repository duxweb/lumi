import type { Tone } from '@duxweb/lumi-ui'
import type { ReactElement } from 'react'
import { LumiBadge as Badge } from '@duxweb/lumi-ui'
import { useId, useLayoutEffect, useRef, useState } from 'react'
import { ShellIcon } from '../components/ShellIcon.js'

/** Visual style of the mini-chart at the foot of a metric card. */
export type LumiMetricChart = 'bar' | 'line' | 'area' | 'progress' | 'none'

export interface LumiMetricCardProps {
  label: string
  value: string | number
  /** Trails the value in a quieter face, e.g. `k` or `orders`. */
  unit?: string
  /** Leads the label; a registered icon name such as `receipt`. */
  icon?: string
  /**
   * Reads under the number: what it is compared against or where it came
   * from. Keep it to a few words — it repeats across the whole row.
   */
  description?: string
  /** Short delta chip, e.g. `+12.4%`. */
  change?: string
  tone?: Tone
  /** Recent history, oldest first. Drawn as mini bars, line, or area; two points minimum. */
  series?: readonly number[]
  /** Mini-chart style: `bar` (default), `line`, `area`, `progress`, or `none`. */
  chart?: LumiMetricChart
  /** Completion percentage (0-100) used when `chart` is `progress`. */
  progress?: number
  /**
   * `md` is the dashboard scale, where the number is the page. `sm` is the
   * strip above a table, where the table is the page.
   */
  scale?: 'md' | 'sm'
  className?: string
}

const FALLBACK_PLACEHOLDER = 12
const SPARK_BAR = 10
const SPARK_GAP = 6

/** Fits a sparkline series to the number of columns the card width can hold. */
export function fitSparkSeries(series: readonly number[] | undefined, count: number | undefined, placeholder: boolean): readonly number[] | undefined {
  if (placeholder)
    return Array.from<number>({ length: count ?? FALLBACK_PLACEHOLDER }).fill(0)
  if (!(series && series.length > 1))
    return undefined
  if (!count)
    return series
  if (series.length > count)
    return series.slice(-count)
  if (series.length < count)
    return [...Array.from<number>({ length: count - series.length }).fill(0), ...series]
  return series
}

const SVG_W = 120
const SVG_H = 36
const SVG_PAD_X = 3
const SVG_PAD_Y = 4

function sparkCoords(values: readonly number[]): { line: string, area: string, last: { x: number, y: number } } {
  const peak = Math.max(...values, 0)
  const count = values.length
  const spanX = SVG_W - SVG_PAD_X * 2
  const spanY = SVG_H - SVG_PAD_Y * 2
  const pts = values.map((v, i) => {
    const x = count <= 1 ? SVG_PAD_X : SVG_PAD_X + (i / (count - 1)) * spanX
    const ratio = peak > 0 ? Math.max(0, v) / peak : 0
    const y = SVG_H - SVG_PAD_Y - ratio * spanY
    return { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) }
  })
  const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ')
  const first = pts[0]!
  const last = pts.at(-1)!
  const baseline = SVG_H - SVG_PAD_Y
  const area = `${line} L${last.x},${baseline} L${first.x},${baseline} Z`
  return { line, area, last }
}

/**
 * At `md` the card has a header — what it is and how it moved — over a hairline,
 * and a body that is the number. At `sm` it is one label over one figure, so a
 * row of four still reads across.
 */
export function LumiMetricCard({ label, value, unit, icon, description, change, tone = 'neutral', series, chart = 'bar', progress, scale = 'md', className }: LumiMetricCardProps): ReactElement {
  const gradientId = useId()
  const hasSeries = Boolean(series && series.length > 1)
  // A dashboard card without history still draws its row of columns in `bar`
  // mode, each at the lowest step, so a row of cards keeps one shape.
  const placeholder = chart === 'bar' && !hasSeries && scale === 'md'
  const sparkRef = useRef<HTMLDivElement>(null)
  const [fitCount, setFitCount] = useState<number>()
  useLayoutEffect(() => {
    const element = sparkRef.current
    if (chart !== 'bar' || scale !== 'md' || !element || typeof ResizeObserver === 'undefined')
      return
    const fit = (): void => {
      const style = getComputedStyle(element)
      const pad = (Number.parseFloat(style.paddingLeft) || 0) + (Number.parseFloat(style.paddingRight) || 0)
      const width = element.clientWidth - pad
      if (width > 0)
        setFitCount(Math.max(2, Math.floor((width + SPARK_GAP) / (SPARK_BAR + SPARK_GAP))))
    }
    fit()
    const observer = new ResizeObserver(fit)
    observer.observe(element)
    return () => observer.disconnect()
  }, [chart, scale])
  const bars = chart === 'bar' ? fitSparkSeries(series, scale === 'md' ? fitCount : undefined, placeholder) : undefined
  // Bars are measured from zero, not from the window's own minimum: a series
  // that moved 1% would otherwise draw the same dramatic climb as one that
  // doubled. A zero keeps the shortest bar (a CSS minimum), so it holds its place.
  const peak = bars ? Math.max(...bars, 0) : 0
  const curveSeries = (chart === 'line' || chart === 'area')
    ? (hasSeries ? series! : (scale === 'md' ? [0, 0, 0, 0] : undefined))
    : undefined
  const curve = curveSeries ? sparkCoords(curveSeries) : undefined
  const pct = chart === 'progress'
    ? Math.max(0, Math.min(100, Number.isFinite(progress) ? progress! : (typeof value === 'number' ? value : Number.parseFloat(String(value)) || 0)))
    : undefined
  const chip = change ? <Badge label={change} tone={tone} appearance="soft" /> : null
  const figure = (
    <p className="lumi-metric-card__value">
      {value}
      {unit && <small className="lumi-metric-card__unit">{unit}</small>}
    </p>
  )
  return (
    <article className={['lumi-metric-card', className].filter(Boolean).join(' ')} data-scale={scale} data-tone={tone} data-chart={chart}>
      <header className="lumi-metric-card__head">
        {icon && <ShellIcon name={icon} className="lumi-metric-card__icon" />}
        <p className="lumi-metric-card__label">{label}</p>
        {scale === 'md' && chip && <span className="lumi-metric-card__change">{chip}</span>}
      </header>
      <div className="lumi-metric-card__figure">
        {figure}
        {scale === 'sm' && chip}
        {scale === 'md' && description && <p className="lumi-metric-card__foot">{description}</p>}
        {scale === 'sm' && description && <span className="lumi-metric-card__foot">{description}</span>}
      </div>
      {chart === 'bar' && bars && (
        <div ref={sparkRef} className="lumi-metric-card__spark" aria-hidden data-placeholder={placeholder || undefined}>
          {bars.map((point, index) => (
            // The series is a fixed-length window; position is the identity.
            <span key={index} className="lumi-metric-card__col" data-last={(index === bars.length - 1 && !placeholder) || undefined}>
              <i style={{ height: peak > 0 ? `${(point / peak) * 100}%` : undefined }} />
            </span>
          ))}
        </div>
      )}
      {(chart === 'line' || chart === 'area') && curve && (
        <div className="lumi-metric-card__spark lumi-metric-card__spark--svg" aria-hidden data-placeholder={!hasSeries || undefined}>
          <svg className="lumi-metric-card__svg" viewBox={`0 0 ${SVG_W} ${SVG_H}`} preserveAspectRatio="none">
            {chart === 'area' && (
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="currentColor" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
                </linearGradient>
              </defs>
            )}
            {chart === 'area' && <path className="lumi-metric-card__area" d={curve.area} fill={`url(#${gradientId})`} />}
            <path className="lumi-metric-card__line" d={curve.line} fill="none" vectorEffect="non-scaling-stroke" />
          </svg>
          {hasSeries && <span className="lumi-metric-card__dot" style={{ left: `${(curve.last.x / SVG_W) * 100}%`, top: `${(curve.last.y / SVG_H) * 100}%` }} />}
        </div>
      )}
      {chart === 'progress' && pct !== undefined && (
        <div className="lumi-metric-card__spark lumi-metric-card__spark--progress" aria-hidden>
          <span className="lumi-metric-card__progress">
            <i className="lumi-metric-card__progress-fill" style={{ width: `${pct}%` }} />
          </span>
        </div>
      )}
    </article>
  )
}
