import InflationIndex from '@modules/models/InflationIndex'
import { yearMonthOf } from '@utils/debt-calculation/months'
import { ServiceType } from '@utils/constants'
import { SERVICE_TIMEZONE } from './service-override'

interface IServiceIndexPayload {
  date?: Date | string
  inflicionPrice?: number | null
  customServices?: { fieldName?: string; price?: number | null }[]
}

/**
 * An index cleared in the service modal means "no own value": the service gets
 * the reference one of its month. Without a reference it stays as sent.
 */
export async function withReferenceIndex<T extends IServiceIndexPayload>(
  payload: T
): Promise<T> {
  // A partial update that does not mention the index must not touch it.
  if (!('inflicionPrice' in payload) || payload.inflicionPrice) return payload
  if (!payload.date) return payload

  const { year, month } = yearMonthOf(new Date(payload.date), SERVICE_TIMEZONE)
  if (!Number.isFinite(year + month)) return payload

  const reference = await InflationIndex.findOne({ year, month }).lean()
  if (!reference) return payload

  return {
    ...payload,
    inflicionPrice: reference.value,
    ...(payload.customServices && {
      customServices: payload.customServices.map((row) =>
        row.fieldName === ServiceType.Inflicion
          ? { ...row, price: reference.value }
          : row
      ),
    }),
  }
}
