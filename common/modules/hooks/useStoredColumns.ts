import { useCallback, useEffect, useState } from 'react'

const STORAGE_KEY = 'payments_columns'
const ALL_SELECTED_KEY = 'payments_columns_all'

interface UseStoredColumnsReturn {
  columns: string[]
  isAllSelected: boolean
  setColumns: (columns: string[], isAllSelected?: boolean) => void
  isLoaded: boolean
  hasStoredValue: boolean
}

const readColumns = (): string[] | null => {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY))
    return Array.isArray(parsed) &&
      parsed.every((item) => typeof item === 'string')
      ? parsed
      : null
  } catch {
    return null
  }
}

const readAllSelected = (): boolean => {
  try {
    return localStorage.getItem(ALL_SELECTED_KEY) === 'true'
  } catch {
    return false
  }
}

export const useStoredColumns = (): UseStoredColumnsReturn => {
  const [columns, setColumnsState] = useState<string[]>([])
  const [isAllSelected, setIsAllSelected] = useState(false)
  const [isLoaded, setIsLoaded] = useState(false)
  const [hasStoredValue, setHasStoredValue] = useState(false)

  useEffect(() => {
    const stored = readColumns()
    if (stored) {
      setColumnsState(stored)
      setHasStoredValue(true)
    }
    setIsAllSelected(readAllSelected())
    setIsLoaded(true)
  }, [])

  const setColumns = useCallback((value: string[], allSelected = false) => {
    setColumnsState(value)
    setIsAllSelected(allSelected)
    setHasStoredValue(true)

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(value))
      localStorage.setItem(ALL_SELECTED_KEY, String(allSelected))
    } catch {
      // Storage may be unavailable or full.
    }
  }, [])

  return {
    columns,
    isAllSelected,
    setColumns,
    isLoaded,
    hasStoredValue,
  }
}
