import { mulberry32 } from '@/lib/game/random'
import { THEMES, type Theme } from './themes'

export type Difficulty = 'easy' | 'medium' | 'hard'
export type Cell = [number, number]
export type Placement = { word: string; cells: Cell[] }
export type Puzzle = { theme: string; size: number; grid: string[][]; words: string[]; placements: Placement[] }

type Direction = [number, number]
const FORWARD: Direction[] = [[0, 1], [1, 0]]
const DIAGONAL: Direction[] = [[1, 1], [-1, 1]]
const BACKWARD: Direction[] = [[0, -1], [-1, 0], [-1, -1], [1, -1]]

export const DIFFICULTIES: Record<Difficulty, { label: string; size: number; words: number; directions: Direction[] }> = {
  easy: { label: 'Easy', size: 8, words: 6, directions: FORWARD },
  medium: { label: 'Medium', size: 12, words: 10, directions: [...FORWARD, ...DIAGONAL] },
  hard: { label: 'Hard', size: 15, words: 14, directions: [...FORWARD, ...DIAGONAL, ...BACKWARD] },
}

/** Daily difficulty by weekday, Sunday first: the week gets harder, peaking at the weekend. */
const WEEKLY_DIFFICULTY: Difficulty[] = ['hard', 'easy', 'easy', 'medium', 'medium', 'medium', 'hard']

/** Day 0 (1970-01-01) was a Thursday. */
export function dailyDifficulty(day: number): Difficulty {
  return WEEKLY_DIFFICULTY[(((day + 4) % 7) + 7) % 7]
}

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'

function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const out = [...items]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** Every place `word` appears in `grid`, in any of the 8 directions. */
export function findWord(grid: string[][], word: string): Cell[][] {
  const size = grid.length
  const all: Direction[] = [...FORWARD, ...DIAGONAL, ...BACKWARD]
  const found: Cell[][] = []
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      for (const [dr, dc] of all) {
        const cells: Cell[] = []
        for (let i = 0; i < word.length; i++) {
          const rr = r + dr * i, cc = c + dc * i
          if (rr < 0 || cc < 0 || rr >= size || cc >= size || grid[rr][cc] !== word[i]) break
          cells.push([rr, cc])
        }
        if (cells.length === word.length) found.push(cells)
      }
    }
  }
  // A palindrome is found twice (once each way): count it once.
  return word === [...word].reverse().join('') ? found.filter((_, i) => i % 2 === 0) : found
}

function tryBuild(theme: Theme, difficulty: Difficulty, rng: () => number): Puzzle | null {
  const { size, words: count, directions } = DIFFICULTIES[difficulty]
  const grid: (string | null)[][] = Array.from({ length: size }, () => Array(size).fill(null))
  const pool = shuffle(theme.words.filter((w) => w.length <= size), rng)
  const placements: Placement[] = []

  // Longest words first: they are the hardest to fit.
  for (const word of pool.slice(0, count + 4).sort((a, b) => b.length - a.length)) {
    if (placements.length === count) break
    for (let attempt = 0; attempt < 150; attempt++) {
      const [dr, dc] = directions[Math.floor(rng() * directions.length)]
      const r = Math.floor(rng() * size), c = Math.floor(rng() * size)
      const cells: Cell[] = []
      for (let i = 0; i < word.length; i++) {
        const rr = r + dr * i, cc = c + dc * i
        if (rr < 0 || cc < 0 || rr >= size || cc >= size) break
        const existing = grid[rr][cc]
        if (existing !== null && existing !== word[i]) break
        cells.push([rr, cc])
      }
      if (cells.length !== word.length) continue
      cells.forEach(([rr, cc], i) => (grid[rr][cc] = word[i]))
      placements.push({ word, cells })
      break
    }
  }
  if (placements.length < count) return null

  const filled = grid.map((row) => row.map((letter) => letter ?? ALPHABET[Math.floor(rng() * ALPHABET.length)]))
  // Filler letters must not spell a second copy of a hidden word.
  if (placements.some(({ word }) => findWord(filled, word).length !== 1)) return null

  const words = placements.map((p) => p.word).sort()
  return { theme: theme.name, size, grid: filled, words, placements }
}

/** Builds a puzzle from a seed: the same seed and difficulty always give the same puzzle. */
export function generatePuzzle(seed: number, difficulty: Difficulty, theme?: Theme): Puzzle {
  const rng = mulberry32(seed)
  const chosen = theme ?? THEMES[Math.floor(rng() * THEMES.length)]
  for (let attempt = 0; attempt < 50; attempt++) {
    const puzzle = tryBuild(chosen, difficulty, rng)
    if (puzzle) return puzzle
  }
  throw new Error(`Could not build a ${difficulty} puzzle for ${chosen.name}`)
}

/** Today's daily puzzle (themes rotate by day; the layout is seeded by the day). */
export function dailyPuzzle(day: number): Puzzle {
  const theme = THEMES[((day % THEMES.length) + THEMES.length) % THEMES.length]
  return generatePuzzle(day, dailyDifficulty(day), theme)
}
