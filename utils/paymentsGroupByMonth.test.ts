import {
  PAYMENTS_GROUP_BY_MONTH_STORAGE_KEY,
  readGroupByMonth,
  saveGroupByMonth,
} from './paymentsGroupByMonth'

beforeEach(() => window.localStorage.clear())

describe('paymentsGroupByMonth storage', () => {
  it('is off when nothing was saved', () => {
    expect(readGroupByMonth()).toBe(false)
  })

  it('remembers that the button was switched on', () => {
    saveGroupByMonth(true)

    expect(readGroupByMonth()).toBe(true)
  })

  it('remembers that the button was switched back off', () => {
    saveGroupByMonth(true)
    saveGroupByMonth(false)

    expect(readGroupByMonth()).toBe(false)
  })

  it('treats an unexpected stored value as off', () => {
    window.localStorage.setItem(PAYMENTS_GROUP_BY_MONTH_STORAGE_KEY, 'yes')

    expect(readGroupByMonth()).toBe(false)
  })

  it('does not throw when storage is unavailable', () => {
    const getItem = jest
      .spyOn(Storage.prototype, 'getItem')
      .mockImplementation(() => {
        throw new Error('blocked')
      })
    const setItem = jest
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new Error('blocked')
      })

    expect(readGroupByMonth()).toBe(false)
    expect(() => saveGroupByMonth(true)).not.toThrow()

    getItem.mockRestore()
    setItem.mockRestore()
  })
})
