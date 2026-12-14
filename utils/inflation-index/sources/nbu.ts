import type { IInflationIndexInput } from '@common/api/inflationIndexApi/inflationIndex.api.types'

export const NBU_SOURCE = 'nbu'
export const NBU_URL =
  'https://bank.gov.ua/NBUStatService/v1/statdirectory/inflation?period=m&json'

/** How many recent months are asked for: the API serves one month a request. */
const MONTHS_BACK = 12

interface INbuRecord {
  dt: string
  id_api: string
  tzep: string
  mcrd081: string
  ku: string | null
  value: number
}

export const nbuPages = (now: Date): string[] =>
  Array.from({ length: MONTHS_BACK }, (_, i) => {
    const date = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1)
    )
    const month = String(date.getUTCMonth() + 1).padStart(2, '0')

    return `${NBU_URL}&date=${date.getUTCFullYear()}${month}`
  })

/** Consumer prices, the whole country, change against the previous month. */
const isMonthlyCpi = (record: INbuRecord): boolean =>
  record.id_api === 'prices_price_cpi_' &&
  record.tzep === 'PCPM_' &&
  record.mcrd081 === 'Total' &&
  (record.ku === null || record.ku === 'NULL')

export function parseNbu(body: string): IInflationIndexInput[] {
  const records: INbuRecord[] = JSON.parse(body)
  if (!Array.isArray(records)) {
    throw new Error('nbu: очікувався список показників')
  }
  // A month that is not published yet comes as an empty list.
  if (records.length === 0) return []

  const record = records.find(isMonthlyCpi)
  if (!record || !/^\d{8}$/.test(record.dt) || !Number.isFinite(record.value)) {
    throw new Error('nbu: немає зведеного ІСЦ у відповіді')
  }

  // `dt` is the first day after the reported month.
  const reported = new Date(
    Date.UTC(+record.dt.slice(0, 4), +record.dt.slice(4, 6) - 2, 1)
  )

  return [
    {
      year: reported.getUTCFullYear(),
      month: reported.getUTCMonth() + 1,
      value: Math.round((100 + record.value) * 10) / 10,
    },
  ]
}
