export const PAYMENTS_GROUP_BY_MONTH_STORAGE_KEY = 'payments_group_by_month'

/** The saved state of the "За місяць" grouping; off when unknown. */
export function readGroupByMonth(): boolean {
  try {
    return (
      window.localStorage.getItem(PAYMENTS_GROUP_BY_MONTH_STORAGE_KEY) ===
      'true'
    )
  } catch {
    // Storage blocked (private mode, disabled site data): fall back to off.
    return false
  }
}

export function saveGroupByMonth(value: boolean): void {
  try {
    window.localStorage.setItem(
      PAYMENTS_GROUP_BY_MONTH_STORAGE_KEY,
      String(value)
    )
  } catch {
    // Not persisting is acceptable - the grouping still works for this session.
  }
}
