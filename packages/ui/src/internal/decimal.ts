type Aggregate = 'sum' | 'avg' | 'min' | 'max' | 'count' | 'none'
interface Decimal { units: bigint, scale: number }

const TRAILING_ZEROES = /0+$/

// Bound both parsing and expansion before constructing a BigInt or a power of ten.
const MAX_DIGITS = 1000
const WHOLE_LIMIT = 10n ** BigInt(MAX_DIGITS)
const DECIMAL = /^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i

function power(places: number): bigint {
  return 10n ** BigInt(places)
}

function parse(value: unknown): Decimal | undefined {
  if (typeof value === 'bigint')
    return value > -WHOLE_LIMIT && value < WHOLE_LIMIT ? { units: value, scale: 0 } : undefined
  if (typeof value === 'number' && Number.isFinite(value))
    value = String(value)
  if (typeof value !== 'string' || value.length > 4096)
    return undefined
  const match = DECIMAL.exec(value.trim())
  if (!match)
    return undefined
  const [, sign, whole = '', fraction = '', exponent = '0'] = match
  if (!whole && !fraction)
    return undefined
  // Only the bounded exponent, never the significant digits, passes through Number.
  const shift = Number(exponent)
  const scale = fraction.length - shift
  if (Math.abs(shift) > MAX_DIGITS || scale > MAX_DIGITS || whole.length + shift > MAX_DIGITS)
    return undefined
  const units = BigInt(whole + fraction) * (sign === '-' ? -1n : 1n)
  return scale < 0 ? { units: units * power(-scale), scale: 0 } : { units, scale }
}

function text({ units, scale }: Decimal): string {
  if (!scale || !units)
    return String(units)
  const digits = (units < 0n ? -units : units).toString().padStart(scale + 1, '0')
  const fraction = digits.slice(-scale).replace(TRAILING_ZEROES, '')
  return `${units < 0n ? '-' : ''}${digits.slice(0, -scale)}${fraction ? `.${fraction}` : ''}`
}

/** Exact, plain decimal notation. Numbers use their shortest round-trippable spelling. */
export function normalizeDecimal(value: unknown): string | undefined {
  const decimal = parse(value)
  return decimal && text(decimal)
}

function combine(a: Decimal, b: Decimal, op: 'sum' | 'avg' | 'min' | 'max'): Decimal {
  const scale = Math.max(a.scale, b.scale)
  const left = a.scale === scale ? a.units : a.units * power(scale - a.scale)
  const right = b.scale === scale ? b.units : b.units * power(scale - b.scale)
  if (op === 'min')
    return left < right ? a : b
  if (op === 'max')
    return left > right ? a : b
  return { units: left + right, scale }
}

function average(sum: Decimal, count: number, precision?: number): Decimal {
  // A terminating division by an array length (< 2^32) needs at most
  // 32 extra places. Only limit repeating figures, never the input scale.
  if (precision === undefined || !Number.isFinite(precision)) {
    const expanded = sum.units * power(32)
    if (expanded % BigInt(count) === 0n)
      return { units: expanded / BigInt(count), scale: sum.scale + 32 }
    precision = Math.max(20, sum.scale + String(count).length)
  }
  else {
    precision = Math.min(100, Math.max(0, Math.trunc(precision)))
  }
  const scale = Math.min(MAX_DIGITS, precision)
  const numerator = sum.units * power(Math.max(0, scale - sum.scale))
  const divisor = BigInt(count) * power(Math.max(0, sum.scale - scale))
  // Round exactly once, with ties away from zero as in Intl.NumberFormat.
  const half = divisor / 2n
  return { units: (numerator + (numerator < 0n ? -half : half)) / divisor, scale }
}

function present(value: unknown): boolean {
  return value != null && (typeof value !== 'string' || value.trim() !== '') && (typeof value !== 'number' || Number.isFinite(value))
}

/** Numeric operations skip invalid values. A plain count also includes nonempty text and false. */
export function aggregateValues(values: readonly unknown[], op: Aggregate, options: { numeric?: boolean, precision?: number } = {}): string | undefined {
  if (op === 'none')
    return undefined
  let count = 0
  let result: Decimal | undefined
  for (const value of values) {
    if (op === 'count') {
      if (options.numeric ? parse(value) : present(value))
        count++
      continue
    }
    const decimal = parse(value)
    if (decimal) {
      result = result ? combine(result, decimal, op) : decimal
      count++
    }
  }
  if (op === 'count')
    return String(count)
  if (!result)
    return op === 'sum' ? '0' : undefined
  return text(op === 'avg' ? average(result, count, options.precision) : result)
}

/** Unlike an aggregate, a computed Repeater cell needs every operand. */
export function computeDecimal(values: readonly unknown[], op: 'sum' | 'product'): string | undefined {
  let result: Decimal = { units: op === 'sum' ? 0n : 1n, scale: 0 }
  for (const value of values) {
    const decimal = parse(value)
    if (!decimal)
      return undefined
    if (op === 'sum') {
      result = combine(result, decimal, op)
      continue
    }
    const scale = result.scale + decimal.scale
    if (scale > MAX_DIGITS)
      return undefined
    const units = result.units * decimal.units
    const limit = WHOLE_LIMIT * power(scale)
    if (units <= -limit || units >= limit)
      return undefined
    result = { units, scale }
  }
  return text(result)
}
