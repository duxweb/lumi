import type { LumiChartPoint, LumiChartProps } from '../catalog/types-public.js'

export function chartPoints(type: LumiChartProps['type'], points: readonly LumiChartPoint[] | null | undefined): LumiChartPoint[] {
  // Bound points may not have loaded yet.
  return (points ?? []).filter(point => Number.isFinite(point.value) && (type !== 'donut' || point.value >= 0))
}

export function formatChartValue(value: number, options: Pick<LumiChartProps, 'valueFormat' | 'locale' | 'currency' | 'precision'> = {}, compact = false): string {
  const { precision } = options
  const digits = precision !== undefined && Number.isInteger(precision) && precision >= 0 && precision <= 20 ? precision : undefined
  const shape: Intl.NumberFormatOptions = { notation: compact ? 'compact' : 'standard', minimumFractionDigits: digits ?? 0, maximumFractionDigits: digits ?? (compact ? 1 : 0) }
  try {
    return new Intl.NumberFormat(options.locale ?? 'en-US', {
      ...(options.valueFormat === 'currency' ? { style: 'currency', currency: options.currency ?? 'USD' } : {}),
      ...shape,
    }).format(value)
  }
  catch {
    // A locale or currency code Intl does not know: the number still shows.
    return new Intl.NumberFormat('en-US', shape).format(value)
  }
}
