import { nbuPages, parseNbu } from './nbu'

const record = (over: Record<string, unknown> = {}) => ({
  dt: '20261201',
  id_api: 'prices_price_cpi_',
  tzep: 'PCPM_',
  mcrd081: 'Total',
  ku: null,
  value: 1.3,
  ...over,
})

const parse = (...records: unknown[]) => parseNbu(JSON.stringify(records))

describe('parseNbu', () => {
  it('turns the monthly change into the index of the previous month', () => {
    expect(parse(record())).toEqual([{ year: 2026, month: 11, value: 101.3 }])
  })

  it('reports December under the previous year', () => {
    expect(parse(record({ dt: '20270101', value: -0.2 }))).toEqual([
      { year: 2026, month: 12, value: 99.8 },
    ])
  })

  it('takes only the country total against the previous month', () => {
    expect(
      parse(
        record({ tzep: 'DTPY_', value: 9 }),
        record({ mcrd081: '01', value: 8 }),
        record({ ku: '5', value: 7 }),
        record()
      )
    ).toEqual([{ year: 2026, month: 11, value: 101.3 }])
  })

  it('gives nothing for a month that is not published yet', () => {
    expect(parse()).toEqual([])
  })

  it('fails on an answer without the total index', () => {
    expect(() => parse(record({ mcrd081: '01' }))).toThrow(
      'nbu: немає зведеного ІСЦ'
    )
  })
})

describe('nbuPages', () => {
  it('asks for the last 12 months, across the year boundary', () => {
    const pages = nbuPages(new Date('2026-02-10T06:00:00Z'))

    expect(pages).toHaveLength(12)
    expect(pages[0]).toMatch(/date=202602$/)
    expect(pages[11]).toMatch(/date=202503$/)
  })
})
