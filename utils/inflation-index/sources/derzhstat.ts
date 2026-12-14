import type { IInflationIndexInput } from '@common/api/inflationIndexApi/inflationIndex.api.types'

export const DERZHSTAT_SOURCE = 'derzhstat'
// The official SDMX API. The key reads: consumer price index, against the
// previous month, the whole country, all goods and services, monthly.
export const DERZHSTAT_URL =
  'https://stat.gov.ua/sdmx/workspaces/default:integration/registry/sdmx/3.0/data/dataflow/SSSU/DF_PRICE_CHANGE_CONSUMER_GOODS_SERVICE/+/INDEX_CONSUMPRICE.PREV_MONTH.UA00000000000000000.0.M?attributes=none'

interface ISdmxData {
  data?: {
    dataSets?: {
      series?: Record<string, { observations: Record<string, string[]> }>
    }[]
    structures?: {
      dimensions: { observation: { values: { value: string }[] }[] }
    }[]
  }
}

export function parseDerzhstat(body: string): IInflationIndexInput[] {
  const { data }: ISdmxData = JSON.parse(body)
  const series = Object.values(data?.dataSets?.[0]?.series ?? {})
  const periods = data?.structures?.[0]?.dimensions.observation[0]?.values
  // More than one series means the key no longer narrows down to one index.
  if (series.length !== 1 || !periods) {
    throw new Error(
      `derzhstat: очікувався один ряд ІСЦ, знайдено ${series.length}`
    )
  }

  const items = Object.entries(series[0].observations).flatMap(
    ([position, [raw]]) => {
      const period =
        periods[Number(position)]?.value.match(/^(\d{4})-M(\d{2})$/)
      const value = Number(raw)
      if (!period || !raw || !Number.isFinite(value)) return []

      return [{ year: Number(period[1]), month: Number(period[2]), value }]
    }
  )
  if (items.length === 0) {
    throw new Error('derzhstat: ряд ІСЦ порожній')
  }

  return items
}
