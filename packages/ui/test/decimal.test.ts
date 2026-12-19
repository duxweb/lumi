import { describe, expect, it } from 'vitest'
import { aggregateValues, computeDecimal, normalizeDecimal } from '../src/internal/decimal.js'

describe('decimal normalization', () => {
  it.each([
    ['  +00012.3400  ', '12.34'],
    ['-.05', '-0.05'],
    ['42.', '42'],
    ['.60e+2', '60'],
    ['-23.E-03', '-0.023'],
    ['+004.0050e00001', '40.05'],
    ['-0.000e+50', '0'],
    [-0, '0'],
    ['000', '0'],
    [1e-7, '0.0000001'],
    [1.23e21, '1230000000000000000000'],
    ['-9007199254740993.000000000000000001', '-9007199254740993.000000000000000001'],
    [9007199254740993n, '9007199254740993'],
    [Number.MIN_VALUE, `0.${'0'.repeat(323)}5`],
  ])('normalizes %s without passing significant digits through Number', (input, expected) => {
    expect(normalizeDecimal(input)).toBe(expected)
    expect(normalizeDecimal(expected)).toBe(expected)
  })

  it('rejects blanks, malformed literals, non-finite numbers and coercible non-numbers', () => {
    for (const value of [null, undefined, true, false, [], [1], {}, { toString: () => '1' }, Symbol('1'), Number.NaN, Infinity, -Infinity, '', ' \t\n', 'NaN', 'Infinity', '-Infinity', '+', '-', '.', '-.', '.e3', 'e3', '5e', '3e+', '1e-2.3', '++2', '1.2.3', '0x10', '0o10', '0b10', '1,000', '1_000', '1 2', '3px']) {
      expect(normalizeDecimal(value)).toBeUndefined()
    }
  })

  it('limits input length, exponents and expanded digits before allocating large powers', () => {
    expect(normalizeDecimal('1e999')).toBe(`1${'0'.repeat(999)}`)
    expect(normalizeDecimal('1e-1000')).toBe(`0.${'0'.repeat(999)}1`)
    for (const value of ['1e1000000000', '1e-1000000000', `1e${'9'.repeat(500)}`, `${' '.repeat(5000)}1`, '1'.repeat(1001), `0.${'1'.repeat(1001)}`, 10n ** 1000n])
      expect(normalizeDecimal(value)).toBeUndefined()
  })
})

describe('decimal aggregates', () => {
  it('separates nonempty and numeric counts, including zero and skipping invalid numbers', () => {
    const values = [null, undefined, '', '  ', 0, '0', -0, '.1e1', false, 'draft', '0x10', Number.NaN, Infinity]
    expect(aggregateValues(values, 'count')).toBe('7')
    expect(aggregateValues(values, 'count', { numeric: true })).toBe('4')
    expect(aggregateValues(values, 'sum')).toBe('1')
    expect(aggregateValues(values, 'avg')).toBe('0.25')
    expect(aggregateValues(values, 'min')).toBe('0')
    expect(aggregateValues(values, 'max')).toBe('1')
    expect(aggregateValues(values, 'none')).toBeUndefined()
  })

  it('defines sum and count, but not an average or extrema, for no valid inputs', () => {
    for (const values of [[], [null, '', ' ', undefined, 'abc', '1e99999999', Number.NaN, Infinity]]) {
      expect(aggregateValues(values, 'sum')).toBe('0')
      expect(aggregateValues(values, 'count', { numeric: true })).toBe('0')
      for (const op of ['avg', 'min', 'max', 'none'] as const)
        expect(aggregateValues(values, op)).toBeUndefined()
    }
  })

  it('aligns mixed scales before adding or comparing and never applies display precision to totals or extrema', () => {
    const values = Object.freeze(['9007199254740993.01', -0.2, '1e-18', '-9007199254740993.02', '3.5e-2', 0])
    expect(aggregateValues([0.1, 0.2], 'sum')).toBe('0.3')
    expect(aggregateValues(values, 'sum', { precision: 0 })).toBe('-0.174999999999999999')
    expect(aggregateValues(values.toReversed(), 'sum')).toBe('-0.174999999999999999')
    expect(aggregateValues(values, 'min', { precision: 0 })).toBe('-9007199254740993.02')
    expect(aggregateValues(values, 'max', { precision: 0 })).toBe('9007199254740993.01')
    expect(aggregateValues(['-.00000000000000002', '-.00000000000000001'], 'max')).toBe('-0.00000000000000001')
    expect(aggregateValues(['9.99', '10', '9.99000000000000001'], 'min')).toBe('9.99')
    expect(aggregateValues(['-0.1', '-0.2', '0.3'], 'sum')).toBe('0')
  })

  it('keeps terminating averages exact by default, including values smaller than Number.MIN_VALUE', () => {
    expect(aggregateValues(['9007199254740993.01', '9007199254740993.02'], 'avg')).toBe('9007199254740993.015')
    expect(aggregateValues(['1e-500', 0], 'avg')).toBe(`0.${'0'.repeat(500)}5`)
    expect(aggregateValues([1, 0, 0], 'avg')).toBe(`0.${'3'.repeat(20)}`)
    expect(aggregateValues(['1e-24', 0], 'avg')).toBe(`0.${'0'.repeat(24)}5`)
  })

  it('rounds averages only once, including ties of either sign, carry, zero and percent shifts', () => {
    expect(aggregateValues(['1.00', '1.01'], 'avg', { precision: 2 })).toBe('1.01')
    expect(aggregateValues(['-1.00', '-1.01'], 'avg', { precision: 2 })).toBe('-1.01')
    expect(aggregateValues(['9.999', '9.991'], 'avg', { precision: 2 })).toBe('10')
    expect(aggregateValues(['2.00999999999999999999999999', 0], 'avg', { precision: 2 })).toBe('1')
    expect(aggregateValues(['-0.0049'], 'avg', { precision: 2 })).toBe('0')
    expect(aggregateValues([1, 2], 'avg', { precision: 0 })).toBe('2')
    expect(aggregateValues([-1, -2], 'avg', { precision: 0 })).toBe('-2')
    expect(aggregateValues(['.1234', '.1235'], 'avg', { precision: 4 })).toBe('0.1235')
    expect(aggregateValues([1, 1, 0], 'avg', { precision: 100 })).toBe(`0.${'6'.repeat(99)}7`)
    expect(aggregateValues([1, 0, 0], 'avg', { precision: 1e9 })).toBe(`0.${'3'.repeat(100)}`)
  })
})

describe('computed decimal cells', () => {
  it('requires all operands, multiplies exactly, and stops unbounded growth', () => {
    expect(computeDecimal([0.1, '0.2'], 'product')).toBe('0.02')
    expect(computeDecimal(['-1.1e-2', '3', '0'], 'product')).toBe('0')
    expect(computeDecimal(['9007199254740993.1', '-9007199254740993'], 'sum')).toBe('0.1')
    expect(computeDecimal([1, '', 2], 'sum')).toBeUndefined()
    expect(computeDecimal([0, null], 'product')).toBeUndefined()
    expect(computeDecimal(['1e600', '1e600'], 'product')).toBeUndefined()
    expect(computeDecimal(['1e-600', '1e-600'], 'product')).toBeUndefined()
  })
})
