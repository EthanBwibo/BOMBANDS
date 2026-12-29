import { localDateKey, previousDateKey } from './daily'

export type StreakData = { count: number; lastWinDate: string | null }

const EMPTY: StreakData = { count: 0, lastWinDate: null }

function storageKey(game: string) {
  return `bombands_${game}_streak`
}

/** Older saves stored `Date.toDateString()` ("Tue Dec 29 2026"); convert to 'YYYY-MM-DD'. */
function normaliseDate(value: string | null): string | null {
  if (!value) return null
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? null : localDateKey(parsed)
}

function readStored(game: string): StreakData {
  try {
    const raw = localStorage.getItem(storageKey(game))
    if (!raw) return EMPTY
    const parsed = JSON.parse(raw) as Partial<StreakData>
    return { count: Number(parsed.count) || 0, lastWinDate: normaliseDate(parsed.lastWinDate ?? null) }
  } catch {
    return EMPTY
  }
}

/**
 * The streak as it stands today. A streak whose last result is older than
 * yesterday has lapsed, so it reads as 0 even before the next game is played.
 */
export function getStreak(game: string): StreakData {
  const stored = readStored(game)
  const today = localDateKey()
  if (stored.lastWinDate === today || stored.lastWinDate === previousDateKey(today)) return stored
  return { ...stored, count: 0 }
}

/**
 * Record today's daily result. Only the first result of the day counts:
 * a win extends a streak from yesterday (or starts one), a loss resets it.
 */
export function recordDailyResult(game: string, won: boolean): StreakData {
  const today = localDateKey()
  const current = readStored(game)
  if (current.lastWinDate === today) return current

  const next: StreakData = won
    ? { count: current.lastWinDate === previousDateKey(today) ? current.count + 1 : 1, lastWinDate: today }
    : { count: 0, lastWinDate: today }
  localStorage.setItem(storageKey(game), JSON.stringify(next))
  return next
}
