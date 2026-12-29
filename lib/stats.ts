import { useMemo, useSyncExternalStore } from 'react'
import { supabase } from '@/lib/supabaseClient'
import { DAILY_GAMES, type GameMode, type GameSlug } from '@/lib/games'
import { localDateKey, previousDateKey } from '@/lib/game/daily'

/**
 * Player results and the stats built from them.
 *
 * Every finished game is saved in localStorage straight away, so stats work
 * without an account. When the player is logged in it is also written to
 * Supabase (the `game_results` table, see supabase/migrations). On login,
 * results saved while logged out are uploaded once, and the player's results
 * from every device are loaded.
 */

export type GameResult = {
  /** Generated in the browser; also stored as `client_id`, so re-sending a result is harmless. */
  id: string
  game: GameSlug
  mode: GameMode
  won: boolean
  score: number | null
  guesses: number | null
  durationSeconds: number | null
  details: Record<string, string | number | boolean>
  /** Player's local date, 'YYYY-MM-DD'. */
  playedOn: string
  createdAt: string
  /** Id of the account this result was saved to, once it is in Supabase. */
  syncedTo: string | null
}

export type NewResult = {
  game: GameSlug
  mode: GameMode
  won: boolean
  score?: number | null
  guesses?: number | null
  durationSeconds?: number | null
  details?: GameResult['details']
}

const STORAGE_KEY = 'bombands_results'
const EMPTY: GameResult[] = []

// ---------- Store ----------

type State = { local: GameResult[]; remote: GameResult[] | null; userId: string | null }

let state: State | null = null
let snapshot: GameResult[] = EMPTY
const listeners = new Set<() => void>()

function readLocal(): GameResult[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveLocal() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(load().local))
  } catch {
    // Storage full or blocked: stats for this session still work in memory.
  }
}

/** Results shown to the player: their account's results plus anything not uploaded yet. */
function combine({ local, remote }: State): GameResult[] {
  if (!remote) return local
  const onServer = new Set(remote.map((r) => r.id))
  return [...remote, ...local.filter((r) => !r.syncedTo && !onServer.has(r.id))]
}

function load(): State {
  if (!state) {
    state = { local: readLocal(), remote: null, userId: null }
    snapshot = combine(state)
  }
  return state
}

function update(change: (s: State) => void) {
  const s = load()
  change(s)
  snapshot = combine(s)
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function getSnapshot() {
  load()
  return snapshot
}

/** All results for the current player. Empty while the page is pre-rendered. */
export function useResults(): GameResult[] {
  return useSyncExternalStore(subscribe, getSnapshot, () => EMPTY)
}

export function useGameStats(game: GameSlug): GameStats {
  const results = useResults()
  return useMemo(() => computeStats(results, game), [results, game])
}

// ---------- Supabase ----------

type Row = {
  client_id: string
  game: GameSlug
  mode: GameMode
  won: boolean
  score: number | null
  guesses: number | null
  duration_seconds: number | null
  details: GameResult['details']
  played_on: string
  created_at: string
}

function toRow(r: GameResult): Row {
  return {
    client_id: r.id,
    game: r.game,
    mode: r.mode,
    won: r.won,
    score: r.score,
    guesses: r.guesses,
    duration_seconds: r.durationSeconds,
    details: r.details,
    played_on: r.playedOn,
    created_at: r.createdAt,
  }
}

function fromRow(row: Row, userId: string): GameResult {
  return {
    id: row.client_id,
    game: row.game,
    mode: row.mode,
    won: row.won,
    score: row.score,
    guesses: row.guesses,
    durationSeconds: row.duration_seconds,
    details: row.details ?? {},
    playedOn: row.played_on,
    createdAt: row.created_at,
    syncedTo: userId,
  }
}

/** Upload results one by one; each one that reaches the server is marked as synced. */
async function pushResults(userId: string, results: GameResult[]) {
  if (!supabase || results.length === 0) return
  const done = new Set<string>()
  for (const result of results) {
    const { error } = await supabase.from('game_results').insert(toRow(result))
    // 23505 = unique violation: already uploaded, or another device already
    // sent today's daily result for this game. Either way the server is settled.
    if (!error || error.code === '23505') done.add(result.id)
  }
  if (done.size === 0) return

  update((s) => {
    s.local = s.local.map((r) => (done.has(r.id) ? { ...r, syncedTo: userId } : r))
    if (s.remote && s.userId === userId) {
      const known = new Set(s.remote.map((r) => r.id))
      s.remote = [...s.remote, ...results.filter((r) => done.has(r.id) && !known.has(r.id)).map((r) => ({ ...r, syncedTo: userId }))]
    }
  })
  saveLocal()
}

/**
 * Tell the stats store who is logged in. Called by AuthProvider whenever the
 * session changes. On login, uploads results saved while logged out, then
 * loads the account's results from every device.
 */
export async function setStatsUser(userId: string | null) {
  if (load().userId === userId) return
  update((s) => {
    s.userId = userId
    s.remote = null
  })
  if (!userId || !supabase) return

  await pushResults(userId, load().local.filter((r) => !r.syncedTo))

  const { data, error } = await supabase
    .from('game_results')
    .select('client_id, game, mode, won, score, guesses, duration_seconds, details, played_on, created_at')
    .order('played_on', { ascending: true })
    .limit(5000)
  if (error || load().userId !== userId) return
  update((s) => {
    s.remote = (data as Row[]).map((row) => fromRow(row, userId))
  })
}

// ---------- Recording ----------

/**
 * Save a finished game. Only the first daily result of the day counts, so
 * replaying today's daily returns null and changes nothing.
 */
export function recordResult(input: NewResult): GameResult | null {
  const playedOn = localDateKey()
  if (input.mode === 'daily' && getSnapshot().some((r) => r.game === input.game && r.mode === 'daily' && r.playedOn === playedOn)) {
    return null
  }

  const result: GameResult = {
    id: crypto.randomUUID(),
    game: input.game,
    mode: input.mode,
    won: input.won,
    score: input.score ?? null,
    guesses: input.guesses ?? null,
    durationSeconds: input.durationSeconds ?? null,
    details: input.details ?? {},
    playedOn,
    createdAt: new Date().toISOString(),
    syncedTo: null,
  }
  update((s) => {
    s.local = [...s.local, result]
  })
  saveLocal()

  const { userId } = load()
  if (userId) void pushResults(userId, [result])
  return result
}

// ---------- Stats ----------

export type GameStats = {
  played: number
  wins: number
  /** 0–100, rounded. */
  winRate: number
  currentStreak: number
  maxStreak: number
  playedToday: boolean
  /** Fastest win, in seconds. */
  bestTime: number | null
  bestScore: number | null
  averageScore: number | null
  /** Wordle only: wins by number of guesses, index 0 = 1 guess. */
  guessDistribution: number[] | null
}

function longestRun(days: Set<string>): number {
  let best = 0
  for (const day of days) {
    // Count only from the first day of each run.
    if (days.has(previousDateKey(day))) continue
    let length = 0
    let d = day
    while (days.has(d)) {
      length++
      d = nextDateKey(d)
    }
    best = Math.max(best, length)
  }
  return best
}

function nextDateKey(key: string): string {
  const [y, m, d] = key.split('-').map(Number)
  return localDateKey(new Date(y, m - 1, d + 1))
}

/**
 * Stats for one game. Streaks count consecutive days won: daily puzzles for
 * games with a Daily mode, any win for the others. Losing today's daily puzzle
 * ends the streak at once; otherwise a streak stays alive until a day is missed.
 */
export function computeStats(all: GameResult[], game: GameSlug, today: string = localDateKey()): GameStats {
  const results = all.filter((r) => r.game === game)
  const hasDaily = DAILY_GAMES.includes(game)
  const streakResults = hasDaily ? results.filter((r) => r.mode === 'daily') : results

  const winDays = new Set(streakResults.filter((r) => r.won).map((r) => r.playedOn))
  // Only a daily puzzle is one-shot: in other games a loss can still be made up for today.
  const lostToday = hasDaily && streakResults.some((r) => r.playedOn === today && !r.won) && !winDays.has(today)

  let currentStreak = 0
  if (!lostToday) {
    let d = winDays.has(today) ? today : previousDateKey(today)
    while (winDays.has(d)) {
      currentStreak++
      d = previousDateKey(d)
    }
  }

  const wins = results.filter((r) => r.won)
  const times = wins.map((r) => r.durationSeconds).filter((t): t is number => t !== null)
  const scores = results.map((r) => r.score).filter((s): s is number => s !== null)

  let guessDistribution: number[] | null = null
  if (game === 'wordle') {
    guessDistribution = [0, 0, 0, 0, 0, 0]
    for (const r of wins) {
      if (r.guesses && r.guesses >= 1 && r.guesses <= 6) guessDistribution[r.guesses - 1]++
    }
  }

  return {
    played: results.length,
    wins: wins.length,
    winRate: results.length ? Math.round((wins.length / results.length) * 100) : 0,
    currentStreak,
    maxStreak: longestRun(winDays),
    playedToday: streakResults.some((r) => r.playedOn === today),
    bestTime: times.length ? Math.min(...times) : null,
    bestScore: scores.length ? Math.max(...scores) : null,
    averageScore: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
    guessDistribution,
  }
}
