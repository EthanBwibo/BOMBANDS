/** 'YYYY-MM-DD' for a date in the player's local time zone. */
export function localDateKey(date: Date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/**
 * Whole days since 1970-01-01, counted by the player's local calendar, so daily
 * puzzles change at local midnight rather than midnight UTC.
 */
export function localDayNumber(date: Date = new Date()): number {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000)
}

/** Local date key for the day before `key`. */
export function previousDateKey(key: string): string {
  const [y, m, d] = key.split('-').map(Number)
  return localDateKey(new Date(y, m - 1, d - 1))
}

/** Seconds until the next local midnight, when the next daily puzzle unlocks. */
export function secondsUntilNextDaily(now: Date = new Date()): number {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  return Math.ceil((midnight.getTime() - now.getTime()) / 1000)
}
