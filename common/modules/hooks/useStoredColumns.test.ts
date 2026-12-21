import { act, renderHook, waitFor } from '@testing-library/react'

import { useStoredColumns } from './useStoredColumns'

const STORAGE_KEY = 'payments_columns'

describe('useStoredColumns', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('should return empty columns when localStorage is empty', async () => {
    const { result } = renderHook(() => useStoredColumns())

    await waitFor(() => {
      expect(result.current.isLoaded).toBe(true)
    })
    expect(result.current.columns).toEqual([])
    expect(result.current.hasStoredValue).toBe(false)
  })

  it('should load columns from localStorage', async () => {
    const savedColumns = ['name', 'price', 'placingPrice']

    localStorage.setItem(STORAGE_KEY, JSON.stringify(savedColumns))

    const { result } = renderHook(() => useStoredColumns())
    await waitFor(() => {
      expect(result.current.isLoaded).toBe(true)
    })
    expect(result.current.columns).toEqual(savedColumns)
    expect(result.current.hasStoredValue).toBe(true)
  })

  it('should handle corrupted JSON without throwing an error', async () => {
    localStorage.setItem(STORAGE_KEY, '{invalid-json')

    const { result } = renderHook(() => useStoredColumns())
    await waitFor(() => {
      expect(result.current.isLoaded).toBe(true)
    })
    expect(result.current.columns).toEqual([])
    expect(result.current.hasStoredValue).toBe(false)
  })

  it.each([
    JSON.stringify({ columns: ['name', 'price'] }),
    JSON.stringify(['name', 123, 'price']),
    JSON.stringify(null),
  ])('should reject invalid stored data: %s', async (storedValue) => {
    localStorage.setItem(STORAGE_KEY, storedValue)

    const { result } = renderHook(() => useStoredColumns())
    await waitFor(() => {
      expect(result.current.isLoaded).toBe(true)
    })
    expect(result.current.columns).toEqual([])
    expect(result.current.hasStoredValue).toBe(false)
  })

  it('should update state and localStorage when setColumns is called', async () => {
    const { result } = renderHook(() => useStoredColumns())
    await waitFor(() => {
      expect(result.current.isLoaded).toBe(true)
    })

    const newColumns = ['name', 'price']
    act(() => {
      result.current.setColumns(newColumns)
    })
    expect(result.current.columns).toEqual(newColumns)
    expect(result.current.hasStoredValue).toBe(true)
    expect(localStorage.getItem(STORAGE_KEY)).toBe(JSON.stringify(newColumns))
  })

  it('should update state even when localStorage write fails', async () => {
    const { result } = renderHook(() => useStoredColumns())
    await waitFor(() => {
      expect(result.current.isLoaded).toBe(true)
    })

    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Storage is unavailable')
    })

    const newColumns = ['name', 'price']
    act(() => {
      result.current.setColumns(newColumns)
    })
    expect(result.current.columns).toEqual(newColumns)
    expect(result.current.hasStoredValue).toBe(true)
  })

  it('persists and restores the all-selected flag', async () => {
    const first = renderHook(() => useStoredColumns())
    await waitFor(() => expect(first.result.current.isLoaded).toBe(true))
    expect(first.result.current.isAllSelected).toBe(false)

    act(() => {
      first.result.current.setColumns(['name'], true)
    })
    expect(first.result.current.isAllSelected).toBe(true)
    first.unmount()

    const second = renderHook(() => useStoredColumns())
    await waitFor(() => expect(second.result.current.isLoaded).toBe(true))
    expect(second.result.current.isAllSelected).toBe(true)

    act(() => {
      second.result.current.setColumns(['name'])
    })
    expect(localStorage.getItem('payments_columns_all')).toBe('false')
  })
})
