import { normalizeDecimal } from './decimal.js'

export interface TableNumberOptions {
  kind?: 'number' | 'percent' | 'currency' | undefined
  precision?: number | undefined
  thousands?: boolean | undefined
  prefix?: string | undefined
  suffix?: string | undefined
  currency?: string | undefined
}

const CURRENCY_CODE = /^[a-z]{3}$/i
const TRAILING_ZEROES = /0+$/
const FIRST_DIGIT = /^./u
const PERCENT_MARKS = /[%٪％]+/gu
const MAX_INTL_CACHE = 200
const formatters = new Map<string, Intl.NumberFormat>()

function cachedFormatter(locale: string | undefined, settings: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = JSON.stringify([locale, settings])
  const cached = formatters.get(key)
  if (cached)
    return cached

  let result: Intl.NumberFormat
  try {
    result = new Intl.NumberFormat(locale, settings)
  }
  catch {
    result = new Intl.NumberFormat('en-US', settings)
  }
  if (formatters.size >= MAX_INTL_CACHE) {
    const oldest = formatters.keys().next().value
    if (oldest !== undefined)
      formatters.delete(oldest)
  }
  formatters.set(key, result)
  return result
}

function tableFormatter(locale: string, options: TableNumberOptions, digits: number | undefined): Intl.NumberFormat {
  const { kind, currency } = options
  const money = kind === 'currency'
  // Missing or malformed ISO codes show a plain amount, never a guessed symbol.
  const code = money && currency && CURRENCY_CODE.test(currency) ? currency.toUpperCase() : undefined
  const precision = digits ?? (money && !code ? 2 : undefined)
  return cachedFormatter(locale, {
    style: code ? 'currency' : kind === 'percent' ? 'percent' : 'decimal',
    currency: code,
    useGrouping: options.thousands ?? (money ? undefined : false),
    minimumFractionDigits: precision,
    maximumFractionDigits: precision ?? (money ? undefined : 20),
  })
}

// Intl accepts precise decimal strings, but very large magnitudes become infinity
// and the fraction-digit limit varies by engine. For those outliers, localize the
// two digit sequences separately and retain the sign/affixes from Intl's pattern.
function extendedParts(decimal: string, intl: Intl.NumberFormat, preserve: boolean): Intl.NumberFormatPart[] {
  const { locale, style, useGrouping, minimumFractionDigits = 0, maximumFractionDigits = 0 } = intl.resolvedOptions()
  const negative = decimal.startsWith('-')
  let [whole = '', fraction = ''] = (negative ? decimal.slice(1) : decimal).split('.')
  if (style === 'percent') {
    whole += fraction.padEnd(2, '0').slice(0, 2)
    fraction = fraction.slice(2)
  }
  if (!preserve) {
    // Round the unsigned magnitude, including a possible carry into the integer.
    const digits = fraction.padEnd(maximumFractionDigits, '0').slice(0, maximumFractionDigits)
    const carry = (fraction[maximumFractionDigits] ?? '0') >= '5' ? 1n : 0n
    const rounded = String(BigInt(whole + digits) + carry).padStart(maximumFractionDigits + 1, '0')
    whole = rounded.slice(0, rounded.length - maximumFractionDigits)
    fraction = rounded.slice(whole.length).replace(TRAILING_ZEROES, '').padEnd(minimumFractionDigits, '0')
  }
  const sample = fraction ? (style === 'percent' ? 0.001 : 0.1) : 0
  const parts = intl.formatToParts(negative ? -sample : sample)
  for (const part of parts) {
    if (part.type === 'integer')
      part.value = cachedFormatter(locale, { useGrouping }).format(BigInt(whole))
    // A sentinel digit preserves leading zeroes, even with non-Latin digits.
    if (part.type === 'fraction')
      part.value = cachedFormatter(locale, { useGrouping: false }).format(BigInt(`1${fraction}`)).replace(FIRST_DIGIT, '')
  }
  return parts
}

function formatDecimal(decimal: string, intl: Intl.NumberFormat, preserve = false, prefix = ''): string {
  const point = decimal.indexOf('.')
  const wholeLength = point < 0 ? decimal.length : point
  const fractionLength = point < 0 ? 0 : decimal.length - point - 1
  const extended = wholeLength > 308 || (preserve && fractionLength > 20)
  const literal = decimal as Intl.StringNumericLiteral
  const afterMinus = prefix && decimal.startsWith('-')
  if (!extended && !afterMinus)
    return prefix + intl.format(literal)
  const parts = extended ? extendedParts(decimal, intl, preserve) : intl.formatToParts(literal)
  return (afterMinus ? '' : prefix) + parts.map(part => part.type === 'minusSign' ? part.value + prefix : part.value).join('')
}

/** The fraction digits used for an average when a currency column omits precision. */
export function currencyPrecision(currency: string | undefined, locale: string): number {
  return tableFormatter(locale, { kind: 'currency', currency }, undefined).resolvedOptions().maximumFractionDigits ?? 2
}

/** Repeaters use the host's locale and grouping, with up to two decimals by default. */
export function formatRepeaterNumber(value: number | string, precision?: number): string {
  const digits = precision === undefined || Number.isNaN(precision) ? undefined : Math.min(20, Math.max(0, Math.trunc(precision)))
  const intl = cachedFormatter(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits ?? 2 })
  return typeof value === 'number' ? intl.format(value) : formatDecimal(value, intl)
}

/** Format decimal amounts and ratios, returning undefined for the caller's non-numeric fallback. */
export function formatTableNumber(value: unknown, options: TableNumberOptions = {}, locale = 'en-US'): string | undefined {
  const decimal = normalizeDecimal(value)
  if (decimal === undefined)
    return undefined
  const { precision, prefix = '', suffix = '' } = options
  const digits = precision !== undefined && Number.isInteger(precision) && precision >= 0 && precision <= 20 ? precision : undefined
  const intl = tableFormatter(locale, options, digits)
  const percent = options.kind === 'percent'
  const start = percent ? prefix.replace(PERCENT_MARKS, '') : prefix
  const ending = percent ? suffix.replace(PERCENT_MARKS, '') : suffix
  return formatDecimal(decimal, intl, digits === undefined && options.kind !== 'currency', start) + ending
}
