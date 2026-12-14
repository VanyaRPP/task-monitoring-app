import type { IInflationIndex } from '@modules/models/InflationIndex'
import {
  formatPeriod,
  periodKey,
  yearMonthOf,
} from '@utils/debt-calculation/months'

export const SERVICE_TIMEZONE = 'Europe/Kyiv'

export type IInflationReference = Record<string, number>

export const servicePeriod = (date: Date | string): string =>
  formatPeriod(yearMonthOf(new Date(date), SERVICE_TIMEZONE))

export const buildInflationReference = (
  indexes: Pick<IInflationIndex, 'year' | 'month' | 'value'>[] = []
): IInflationReference =>
  Object.fromEntries(indexes.map((item) => [formatPeriod(item), item.value]))

export const servicePeriodRange = (
  dates: (Date | string)[]
): { from: string; to: string } | null => {
  const periods = dates
    .filter(Boolean)
    .map((date) => yearMonthOf(new Date(date), SERVICE_TIMEZONE))
    .filter(({ year, month }) => Number.isFinite(year + month))
  if (periods.length === 0) return null

  const sorted = [...periods].sort((a, b) => periodKey(a) - periodKey(b))

  return {
    from: formatPeriod(sorted[0]),
    to: formatPeriod(sorted[sorted.length - 1]),
  }
}

export const isInflationOverridden = (
  value?: number | null,
  reference?: number | null
): boolean => {
  if (reference == null || value == null || value === 0) return false

  return Math.round(value * 100) !== Math.round(reference * 100)
}
