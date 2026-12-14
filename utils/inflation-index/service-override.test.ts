import {
  buildInflationReference,
  isInflationOverridden,
  servicePeriod,
  servicePeriodRange,
} from './service-override'

describe('isInflationOverridden', () => {
  it('is false when the service uses the reference value', () => {
    expect(isInflationOverridden(100.8, 100.8)).toBe(false)
  })

  it('is true when the service value differs from the reference', () => {
    expect(isInflationOverridden(101.2, 100.8)).toBe(true)
  })

  it('ignores float noise below a hundredth', () => {
    expect(isInflationOverridden(100.80000001, 100.8)).toBe(false)
  })

  it.each([null, undefined, 0])(
    'is false for an empty service value (%p)',
    (value) => {
      expect(isInflationOverridden(value, 100.8)).toBe(false)
    }
  )

  it('is false when the month has no reference value', () => {
    expect(isInflationOverridden(101.2, null)).toBe(false)
    expect(isInflationOverridden(101.2, undefined)).toBe(false)
  })
})

describe('servicePeriod', () => {
  it('reads the month in Kyiv time, not UTC', () => {
    // Kyiv midnight of 1 September is still 31 August in UTC.
    expect(servicePeriod('2026-08-31T21:00:00.000Z')).toBe('2026-09')
  })

  it('handles the noon-UTC dates the service modal saves', () => {
    expect(servicePeriod(new Date(Date.UTC(2026, 9, 1, 12)))).toBe('2026-10')
  })
})

describe('servicePeriodRange', () => {
  it('spans the earliest and latest service months', () => {
    expect(
      servicePeriodRange([
        '2026-03-01T12:00:00.000Z',
        '2025-11-01T12:00:00.000Z',
        '2026-01-01T12:00:00.000Z',
      ])
    ).toEqual({ from: '2025-11', to: '2026-03' })
  })

  it('is null without dates', () => {
    expect(servicePeriodRange([])).toBeNull()
  })
})

describe('buildInflationReference', () => {
  it('keys reference values by YYYY-MM', () => {
    expect(
      buildInflationReference([
        { year: 2026, month: 9, value: 100.4 },
        { year: 2026, month: 10, value: 101.2 },
      ])
    ).toEqual({ '2026-09': 100.4, '2026-10': 101.2 })
  })
})
