import type { TableNumberOptions } from '../src/internal/number-format.js'
import { describe, expect, it, vi } from 'vitest'
import { currencyPrecision, formatRepeaterNumber, formatTableNumber } from '../src/internal/number-format.js'

describe('formatTableNumber', () => {
  it('leaves empty, invalid and non-finite values to the caller', () => {
    for (const value of [null, undefined, '', ' \t', 'n/a', 'Infinity', Number.NaN, Infinity, -Infinity, true, {}, '1,000']) {
      expect(formatTableNumber(value)).toBeUndefined()
      expect(formatTableNumber(value, { kind: 'currency' })).toBeUndefined()
    }
    expect(formatTableNumber(0)).toBe('0')
  })

  it('preserves decimal strings without rounding through a JS number', () => {
    expect(formatTableNumber('9007199254740993.1000000000000000100')).toBe('9007199254740993.10000000000000001')
    expect(formatTableNumber('1.005', { precision: 2 })).toBe('1.01')
    expect(formatTableNumber('-9999999999999999.5', { precision: 0 })).toBe('-10000000000000000')
    expect(formatTableNumber(5e-7, { precision: 20 })).toBe('0.00000050000000000000')
    for (const precision of [-1, 0.5, 21, Number.NaN, Infinity])
      expect(formatTableNumber(1.23456, { precision })).toBe('1.23456')
  })

  it('keeps every effective digit beyond Intl fraction and magnitude limits', () => {
    const tail = `${'0'.repeat(120)}12345`
    expect(formatTableNumber(`-1234.${tail}`, { thousands: true, prefix: '$' }, 'de-DE')).toBe(`-$1.234,${tail}`)
    expect(formatTableNumber(`0.12${tail}`, { kind: 'percent' })).toBe(`12.${tail}%`)
    expect(formatTableNumber('1e-500')).toBe(`0.${'0'.repeat(499)}1`)
    expect(formatTableNumber('1e400')).toBe(`1${'0'.repeat(400)}`)
    expect(formatTableNumber('1e400', { kind: 'percent' })).toBe(`1${'0'.repeat(402)}%`)
    expect(formatTableNumber(`${'9'.repeat(320)}.995`, { kind: 'currency', currency: 'USD', thousands: false })).toBe(`$1${'0'.repeat(320)}.00`)
  })

  it('uses grouping only when requested and keeps prefixes inside localized signs', () => {
    expect(formatTableNumber('-1234.50', { prefix: '$', suffix: ' kg' })).toBe('-$1234.5 kg')
    expect(formatTableNumber('-1234.5', { prefix: 'X', thousands: true, precision: 2 }, 'de-DE')).toBe('-X1.234,50')
    expect(formatTableNumber(-1.5, { prefix: '$' }, 'sv-SE')).toBe('−$1,5')
    expect(formatTableNumber(1234, { thousands: true }, 'bad_locale')).toBe('1,234')
  })

  it('formats ratios once in the host locale, unlike a literal percent suffix', () => {
    expect(formatTableNumber('0.12345', { suffix: '%' })).toBe('0.12345%')
    const options: TableNumberOptions = { kind: 'percent', suffix: '%' }
    expect(formatTableNumber('12.3456', options)).toBe('1234.56%')
    expect(formatTableNumber('0.125', { ...options, prefix: '％', suffix: '%% net' })).toBe('12.5% net')
    expect(formatTableNumber('0.125', options, 'de-DE')).toBe('12,5 %')
    expect(formatTableNumber('0.125', options, 'tr-TR')).toBe('%12,5')
    expect(formatTableNumber('12.3456', { ...options, precision: 1, thousands: true })).toBe('1,234.6%')
    expect(formatTableNumber('90071992547409.931', options)).toBe('9007199254740993.1%')
  })

  it('keeps native currency precision and grouping, with a plain fallback for missing or invalid codes', () => {
    const options: TableNumberOptions = { kind: 'currency', currency: 'EUR' }
    expect(formatTableNumber(1234.5, options, 'de-DE')).toBe('1.234,50 €')
    expect(formatTableNumber('9007199254740993.125', { ...options, currency: 'USD' })).toBe('$9,007,199,254,740,993.13')
    expect(formatTableNumber(1234.5, { ...options, currency: 'JPY' })).toBe('¥1,235')
    expect(formatTableNumber(1234.5, { ...options, precision: 3, thousands: false })).toBe('€1234.500')
    for (const currency of [undefined, 'USDT', '¥']) {
      expect(formatTableNumber(1234.5, { ...options, currency })).toBe('1,234.50')
      expect(currencyPrecision(currency, 'en-US')).toBe(2)
    }
    expect(currencyPrecision('JPY', 'en-US')).toBe(0)
    expect(currencyPrecision('KWD', 'en-US')).toBe(3)
  })

  it('reuses formatter instances across rows and changes to affixes', () => {
    const spy = vi.spyOn(Intl, 'NumberFormat')
    try {
      formatTableNumber(1234, { precision: 4 }, 'en-GB')
      formatTableNumber(5678, { precision: 4, prefix: '#', suffix: ' kg' }, 'en-GB')
      expect(spy).toHaveBeenCalledTimes(1)
    }
    finally {
      spy.mockRestore()
    }
  })
})

describe('formatRepeaterNumber', () => {
  it('keeps the system locale, default grouping, optional two decimals and clamped fixed precision', () => {
    const defaultFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 })
    expect(formatRepeaterNumber(1234.5)).toBe(defaultFormat.format(1234.5))
    expect(formatRepeaterNumber('9007199254740993.125')).toBe(defaultFormat.format('9007199254740993.125'))
    const huge = '9'.repeat(350)
    expect(formatRepeaterNumber(`${huge}.124`)).toBe(defaultFormat.format(BigInt(huge)) + defaultFormat.format(0.12).slice(1))
    for (const precision of [-1, 1.5, 3, 21]) {
      const digits = Math.max(0, Math.min(20, Math.trunc(precision)))
      expect(formatRepeaterNumber('1234.5', precision)).toBe(new Intl.NumberFormat(undefined, { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(1234.5))
    }
  })
})
