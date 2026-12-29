import type { GameSlug } from '@/lib/games'

type Saved<T> = { day: number; state: T }

const storageKey = (game: GameSlug) => `bombands_daily_${game}`

/**
 * Today's saved daily-puzzle progress for `game`, or null if there is none
 * (or it is from an earlier day). `isValid` guards against old or edited data.
 */
export function loadDailyProgress<T>(game: GameSlug, day: number, isValid: (state: unknown) => state is T): T | null {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(game)) ?? 'null') as Saved<unknown> | null
    if (saved && saved.day === day && isValid(saved.state)) return saved.state
  } catch {
    // Unreadable data: start fresh.
  }
  return null
}

/** Saves the daily puzzle's progress so a refresh resumes it (and keeps a finished game finished). */
export function saveDailyProgress<T>(game: GameSlug, day: number, state: T): void {
  try {
    localStorage.setItem(storageKey(game), JSON.stringify({ day, state } satisfies Saved<T>))
  } catch {
    // Private browsing or full storage: progress just isn't kept.
  }
}

export const isStringArray = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((v) => typeof v === 'string')
