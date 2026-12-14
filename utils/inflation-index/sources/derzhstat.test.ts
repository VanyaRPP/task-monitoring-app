import { parseDerzhstat } from './derzhstat'

// The shape of a real answer, cut down to a few months.
const answer = (
  observations: Record<string, string[]>,
  periods = ['2026-M09', '2026-M10', '2026-M11'],
  key = '0:0:0:0:0'
) =>
  JSON.stringify({
    data: {
      dataSets: [{ series: { [key]: { observations } } }],
      structures: [
        {
          dimensions: {
            observation: [{ values: periods.map((value) => ({ value })) }],
          },
        },
      ],
    },
  })

describe('parseDerzhstat', () => {
  it('reads the index of every month', () => {
    expect(
      parseDerzhstat(answer({ 0: ['102.1'], 1: ['101.8'], 2: ['101.3'] }))
    ).toEqual([
      { year: 2026, month: 9, value: 102.1 },
      { year: 2026, month: 10, value: 101.8 },
      { year: 2026, month: 11, value: 101.3 },
    ])
  })

  it('skips a month without a value', () => {
    expect(
      parseDerzhstat(answer({ 0: [''], 1: [null], 2: ['101.3'] }))
    ).toEqual([{ year: 2026, month: 11, value: 101.3 }])
  })

  it('fails on an answer without the series', () => {
    expect(() => parseDerzhstat('{"data":{"dataSets":[{}]}}')).toThrow(
      'derzhstat: очікувався один ряд ІСЦ, знайдено 0'
    )
  })

  it('fails on a series without values', () => {
    expect(() => parseDerzhstat(answer({}))).toThrow(
      'derzhstat: ряд ІСЦ порожній'
    )
  })
})
