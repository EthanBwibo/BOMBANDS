'use client'

import { useState, useEffect, useRef } from 'react'
import { siteUrl } from '@/lib/basePath'
import ClientOnly, { noop } from '@/components/game/ClientOnly'
import Confetti from '@/components/game/Confetti'
import ModeToggle, { type GameMode } from '@/components/game/ModeToggle'
import ShareButton from '@/components/game/ShareButton'
import LiveRegion, { useAnnouncer } from '@/components/game/LiveRegion'
import { formatTime } from '@/lib/game/format'
import ResultModal, { StatsButton, useResultModal } from '@/components/game/ResultModal'
import { recordResult, useGameStats } from '@/lib/stats'
import { useDailySeed } from '@/lib/game/useDailySeed'
import { loadDailyProgress, saveDailyProgress } from '@/lib/game/dailyProgress'

type WordEntry = { word: string; clue: string }
type Placement = WordEntry & { row: number; col: number; dir: 'across' | 'down' }
type Direction = 'across' | 'down'

const CATEGORIES: Record<string, WordEntry[]> = {
  'Git & GitHub': [
    { word: 'BRANCH', clue: 'Isolated line of development in git' },
    { word: 'COMMIT', clue: 'A saved snapshot in git' },
    { word: 'MERGE', clue: 'Combining two branches' },
    { word: 'GITHUB', clue: 'Where BOMBANDS lives' },
    { word: 'FETCH', clue: 'Download changes without merging' },
    { word: 'DEPLOY', clue: 'Publish your app to a live server' },
    { word: 'STASH', clue: 'Temporarily shelve uncommitted changes' },
    { word: 'CLONE', clue: 'Copy a repo to your local machine' },
    { word: 'ISSUE', clue: 'A tracked task or bug on GitHub' },
  ],
  'BOMBANDS Games': [
    { word: 'SUDOKU', clue: 'Number puzzle, also a BOMBANDS game' },
    { word: 'WORDLE', clue: 'Guess the five letter word game' },
    { word: 'HANGMAN', clue: 'Guess letters before the drawing completes' },
    { word: 'SCRABBLE', clue: 'Tile based word game' },
    { word: 'CROSSWORD', clue: 'The game you are playing right now' },
    { word: 'STREAK', clue: 'Consecutive daily wins' },
    { word: 'TILE', clue: 'A single lettered game piece' },
    { word: 'PUZZLE', clue: 'A brain-teasing challenge' },
  ],
  'Web Dev': [
    { word: 'REACT', clue: 'JS library for building UIs' },
    { word: 'SUPABASE', clue: 'Backend used for auth here' },
    { word: 'VERCEL', clue: 'Common place to deploy a Next.js app' },
    { word: 'ARRAY', clue: 'Ordered collection data structure' },
    { word: 'DEBUG', clue: 'Find and fix errors in code' },
    { word: 'COMPONENT', clue: 'A reusable piece of UI' },
    { word: 'TAILWIND', clue: 'Utility-first CSS framework' },
    { word: 'HOOK', clue: 'useState and useEffect are examples' },
  ],
}

const CATEGORY_KEYS = Object.keys(CATEGORIES)
const SIZE = 20

function mulberry32(seed: number) {
  return function () {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function seededShuffle<T>(arr: T[], rng: () => number): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function emptyGrid(): (string | null)[][] {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(null))
}
function inBounds(r: number, c: number) {
  return r >= 0 && r < SIZE && c >= 0 && c < SIZE
}

function canPlace(grid: (string | null)[][], word: string, row: number, col: number, dir: Direction) {
  const dr = dir === 'down' ? 1 : 0
  const dc = dir === 'across' ? 1 : 0
  const br = row - dr, bc = col - dc
  if (inBounds(br, bc) && grid[br][bc] !== null) return false
  const ar = row + dr * word.length, ac = col + dc * word.length
  if (inBounds(ar, ac) && grid[ar][ac] !== null) return false

  let hasIntersection = false
  for (let i = 0; i < word.length; i++) {
    const r = row + dr * i, c = col + dc * i
    if (!inBounds(r, c)) return false
    const existing = grid[r][c]
    if (existing !== null) {
      if (existing !== word[i]) return false
      hasIntersection = true
    } else if (dir === 'across') {
      if (inBounds(r - 1, c) && grid[r - 1][c] !== null) return false
      if (inBounds(r + 1, c) && grid[r + 1][c] !== null) return false
    } else {
      if (inBounds(r, c - 1) && grid[r][c - 1] !== null) return false
      if (inBounds(r, c + 1) && grid[r][c + 1] !== null) return false
    }
  }
  return hasIntersection
}

function place(grid: (string | null)[][], word: string, row: number, col: number, dir: Direction) {
  const dr = dir === 'down' ? 1 : 0
  const dc = dir === 'across' ? 1 : 0
  for (let i = 0; i < word.length; i++) grid[row + dr * i][col + dc * i] = word[i]
}

function attemptGenerate(words: WordEntry[], rng: () => number) {
  const grid = emptyGrid()
  const list = [...words].sort((a, b) => b.word.length - a.word.length)
  const placed: Placement[] = []

  const first = list[0]
  const startR = Math.floor(SIZE / 2)
  const startC = Math.floor(SIZE / 2 - first.word.length / 2)
  place(grid, first.word, startR, startC, 'across')
  placed.push({ ...first, row: startR, col: startC, dir: 'across' })

  for (let i = 1; i < list.length; i++) {
    const w = list[i]
    const candidates: { row: number; col: number; dir: Direction }[] = []
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const letter = grid[r][c]
        if (letter === null) continue
        for (let li = 0; li < w.word.length; li++) {
          if (w.word[li] !== letter) continue
          const acrossRow = r, acrossCol = c - li
          if (canPlace(grid, w.word, acrossRow, acrossCol, 'across'))
            candidates.push({ row: acrossRow, col: acrossCol, dir: 'across' })
          const downRow = r - li, downCol = c
          if (canPlace(grid, w.word, downRow, downCol, 'down'))
            candidates.push({ row: downRow, col: downCol, dir: 'down' })
        }
      }
    }
    if (candidates.length > 0) {
      const pick = candidates[Math.floor(rng() * candidates.length)]
      place(grid, w.word, pick.row, pick.col, pick.dir)
      placed.push({ ...w, row: pick.row, col: pick.col, dir: pick.dir })
    }
  }
  return { grid, placed }
}

function generateCrossword(words: WordEntry[], rng: () => number) {
  const shuffled = seededShuffle(words, rng).slice(0, 9)
  let best: { grid: (string | null)[][]; placed: Placement[] } | null = null
  for (let attempt = 0; attempt < 6; attempt++) {
    const result = attemptGenerate(shuffled, rng)
    if (!best || result.placed.length > best.placed.length) best = result
  }
  return best!
}

function computeBounds(grid: (string | null)[][]) {
  let minR = SIZE, maxR = -1, minC = SIZE, maxC = -1
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      if (grid[r][c] !== null) {
        minR = Math.min(minR, r); maxR = Math.max(maxR, r)
        minC = Math.min(minC, c); maxC = Math.max(maxC, c)
      }
    }
  }
  return { minR, maxR, minC, maxC }
}

function buildNumbers(grid: (string | null)[][], b: ReturnType<typeof computeBounds>) {
  const rows = b.maxR - b.minR + 1, cols = b.maxC - b.minC + 1
  const numbers: (number | null)[][] = Array.from({ length: rows }, () => Array(cols).fill(null))
  let n = 1
  for (let r = b.minR; r <= b.maxR; r++) {
    for (let c = b.minC; c <= b.maxC; c++) {
      if (grid[r][c] === null) continue
      const leftEmpty = !inBounds(r, c - 1) || grid[r][c - 1] === null
      const rightFull = inBounds(r, c + 1) && grid[r][c + 1] !== null
      const upEmpty = !inBounds(r - 1, c) || grid[r - 1][c] === null
      const downFull = inBounds(r + 1, c) && grid[r + 1][c] !== null
      if ((leftEmpty && rightFull) || (upEmpty && downFull)) {
        numbers[r - b.minR][c - b.minC] = n
        n++
      }
    }
  }
  return numbers
}

type Grid = (string | null)[][]

type Puzzle = {
  solution: Grid
  placements: Placement[]
  bounds: ReturnType<typeof computeBounds>
  numbers: (number | null)[][]
}

function buildPuzzle(seed: number, category: string): Puzzle {
  const gen = generateCrossword(CATEGORIES[category], mulberry32(seed))
  const bounds = computeBounds(gen.grid)
  return { solution: gen.grid, placements: gen.placed, bounds, numbers: buildNumbers(gen.grid, bounds) }
}

function emptyUserGrid({ bounds }: Puzzle): Grid {
  const rows = bounds.maxR - bounds.minR + 1, cols = bounds.maxC - bounds.minC + 1
  return Array.from({ length: rows }, () => Array(cols).fill(null))
}

function isComplete({ solution, bounds }: Puzzle, grid: Grid): boolean {
  const rows = bounds.maxR - bounds.minR + 1, cols = bounds.maxC - bounds.minC + 1
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const correct = solution[r + bounds.minR]?.[c + bounds.minC]
      if (correct === null || correct === undefined) continue
      if (grid[r]?.[c] !== correct) return false
    }
  }
  return true
}

type DailySave = { grid: Grid; hints: number; elapsed: number }

const isDailySave = (v: unknown): v is DailySave => {
  const s = v as DailySave
  return (
    typeof v === 'object' && v !== null &&
    typeof s.hints === 'number' && typeof s.elapsed === 'number' &&
    Array.isArray(s.grid) &&
    s.grid.every((row) => Array.isArray(row) && row.every((cell) => cell === null || typeof cell === 'string'))
  )
}

/** Today's daily progress if it fits `puzzle`, so a refresh resumes the game. */
function savedDaily(day: number, puzzle: Puzzle): DailySave {
  const saved = loadDailyProgress('crossword', day, isDailySave)
  const blank = emptyUserGrid(puzzle)
  const fits = saved && saved.grid.length === blank.length && saved.grid.every((row, r) => row.length === blank[r].length)
  return fits ? saved : { grid: blank, hints: 0, elapsed: 0 }
}

function dailyCategory(day: number): string {
  return CATEGORY_KEYS[day % CATEGORY_KEYS.length]
}

const MAX_HINTS = 3

/** The header and controls, in the static page until the game loads. Same sizes as the game. */
function CrosswordSkeleton() {
  return (
    <main className="flex justify-center p-4 sm:p-6">
      <div className="w-full max-w-3xl flex flex-col items-center gap-4 border-2 border-gray-900/10 dark:border-white/10 rounded-3xl bg-white/90 dark:bg-gray-900/90 p-4 sm:p-8 piece">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Crossword</h1>
          <StatsButton onClick={noop} />
        </div>
        <div className="flex gap-2 flex-wrap justify-center">
          <ModeToggle mode="daily" onChange={noop} />
          <span className="px-4 py-2 rounded-xl font-semibold bg-indigo-500 text-white btn-piece">⏸ Pause</span>
          <span className="px-4 py-2 rounded-xl font-semibold bg-gray-500 text-white btn-piece">✓ Check</span>
          <span className="px-4 py-2 rounded-xl font-semibold bg-amber-400 text-gray-900 btn-piece">💡 Hint ({MAX_HINTS})</span>
        </div>
        <div className="flex flex-col items-center gap-1 text-sm text-gray-600 dark:text-gray-400">
          <p>🔥 Streak: …</p>
          <p>Category: …</p>
          <p>⏱ 0:00</p>
        </div>
        {/* The grid's size depends on the puzzle, so it is left out. */}
      </div>
    </main>
  )
}

export default function CrosswordPage() {
  return (
    <ClientOnly label="Crossword" fallback={<CrosswordSkeleton />}>
      <Crossword />
    </ClientOnly>
  )
}

function Crossword() {
  const day = useDailySeed()
  const [mode, setMode] = useState<GameMode>('daily')
  const [category, setCategory] = useState<string>(CATEGORY_KEYS[0])
  const [puzzle, setPuzzle] = useState<Puzzle>(() => buildPuzzle(day, dailyCategory(day)))
  const [initial] = useState(() => savedDaily(day, puzzle))
  const [userGrid, setUserGrid] = useState<Grid>(initial.grid)
  const [status, setStatus] = useState<'playing' | 'won'>(() => (isComplete(puzzle, initial.grid) ? 'won' : 'playing'))
  const [hintsUsed, setHintsUsed] = useState(initial.hints)
  const [checkResult, setCheckResult] = useState<Set<string> | null>(null)
  const stats = useGameStats('crossword')
  const { open: statsOpen, show: showStats, close: closeStats } = useResultModal()
  const [confettiId, setConfettiId] = useState<number | null>(null)
  const { message: spoken, announce } = useAnnouncer()
  const [elapsed, setElapsed] = useState(initial.elapsed)
  const [isPaused, setIsPaused] = useState(false)
  const [selected, setSelected] = useState<[number, number] | null>(null)
  const [direction, setDirection] = useState<Direction>('across')
  const justFocusedRef = useRef(false)

  const { solution, placements, bounds, numbers } = puzzle
  const effectiveCategory = mode === 'daily' ? dailyCategory(day) : category

  function startPuzzle(useDaily: boolean, cat: string) {
    closeStats()
    const next = buildPuzzle(useDaily ? day : Math.floor(Math.random() * 1e9), cat)
    // Daily comes back exactly as it was left.
    const progress = useDaily ? savedDaily(day, next) : { grid: emptyUserGrid(next), hints: 0, elapsed: 0 }
    setPuzzle(next)
    setUserGrid(progress.grid)
    setStatus(isComplete(next, progress.grid) ? 'won' : 'playing')
    setHintsUsed(progress.hints)
    setCheckResult(null)
    setElapsed(progress.elapsed)
    setIsPaused(false)
    setSelected(null)
    setDirection('across')
  }

  function switchMode(next: GameMode) {
    if (next === mode) return
    setMode(next)
    startPuzzle(next === 'daily', next === 'daily' ? dailyCategory(day) : category)
  }

  function selectCategory(cat: string) {
    if (cat === category) return
    setCategory(cat)
    startPuzzle(false, cat)
  }

  const onCategoryClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const cat = e.currentTarget.dataset.category
    if (cat) selectCategory(cat)
  }

  /** Store the player's grid and finish the game if it is now fully correct. */
  function updateGrid(next: Grid) {
    setUserGrid(next)
    if (status === 'playing' && isComplete(puzzle, next)) {
      setStatus('won')
      announce(`Solved! ${effectiveCategory} in ${formatTime(elapsed)}.`)
      recordResult({
        game: 'crossword',
        mode,
        won: true,
        durationSeconds: elapsed,
        details: { category: effectiveCategory, hints: hintsUsed },
      })
      setConfettiId(Date.now())
      showStats(2000)
    }
  }

  useEffect(() => {
    if (mode === 'daily') saveDailyProgress('crossword', day, { grid: userGrid, hints: hintsUsed, elapsed })
  }, [mode, day, userGrid, hintsUsed, elapsed])

  useEffect(() => {
    if (status !== 'playing' || isPaused) return
    const interval = setInterval(() => setElapsed((e) => e + 1), 1000)
    return () => clearInterval(interval)
  }, [status, puzzle, isPaused])

  function cellExists(r: number, c: number): boolean {
    return !!solution[r + bounds.minR]?.[c + bounds.minC]
  }

  function directionsAt(r: number, c: number) {
    const absR = r + bounds.minR, absC = c + bounds.minC
    let across = false, down = false
    for (const p of placements) {
      if (p.dir === 'across' && p.row === absR && absC >= p.col && absC < p.col + p.word.length) across = true
      if (p.dir === 'down' && p.col === absC && absR >= p.row && absR < p.row + p.word.length) down = true
    }
    return { across, down }
  }

  function findNextCell(r: number, c: number, dir: Direction, back = false): [number, number] | null {
    const step = back ? -1 : 1
    let nr = r, nc = c
    while (true) {
      nr = dir === 'down' ? nr + step : nr
      nc = dir === 'across' ? nc + step : nc
      const rows = bounds.maxR - bounds.minR + 1, cols = bounds.maxC - bounds.minC + 1
      if (nr < 0 || nc < 0 || nr >= rows || nc >= cols) return null
      if (cellExists(nr, nc)) return [nr, nc]
    }
  }

  // Cell inputs share these handlers and carry their position in data-cell="r-c".
  function cellOf(el: HTMLElement): [number, number] {
    const [r, c] = (el.dataset.cell ?? '0-0').split('-').map(Number)
    return [r, c]
  }
  const onCellChange = (e: React.ChangeEvent<HTMLInputElement>) => handleInput(...cellOf(e.currentTarget), e.currentTarget.value)
  const onCellKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => handleKeyDown(...cellOf(e.currentTarget), e)
  const onCellFocus = (e: React.FocusEvent<HTMLInputElement>) => handleCellFocus(...cellOf(e.currentTarget))
  const onCellClick = (e: React.MouseEvent<HTMLInputElement>) => handleCellClick(...cellOf(e.currentTarget))

  function focusCell(r: number, c: number) {
    document.querySelector<HTMLInputElement>(`input[data-cell="${r}-${c}"]`)?.focus()
  }

  function handleCellFocus(r: number, c: number) {
    justFocusedRef.current = true
    setSelected([r, c])
    const dirs = directionsAt(r, c)
    setDirection((prev) => ((prev === 'across' && dirs.across) || (prev === 'down' && dirs.down) ? prev : (dirs.across ? 'across' : 'down')))
  }

  function handleCellClick(r: number, c: number) {
    if (justFocusedRef.current) {
      justFocusedRef.current = false
      return
    }
    const dirs = directionsAt(r, c)
    if (dirs.across && dirs.down) {
      setDirection((d) => (d === 'across' ? 'down' : 'across'))
    }
  }

  function handleInput(r: number, c: number, raw: string) {
    if (status !== 'playing' || isPaused) return
    // Typing into a filled square replaces its letter, wherever the caret was.
    const old = userGrid[r]?.[c] ?? ''
    const letters = raw.toUpperCase().replace(/[^A-Z]/g, '')
    const typed = letters.length > 1 && old
      ? (letters.startsWith(old) ? letters.slice(old.length) : letters.slice(0, letters.length - old.length))
      : letters
    const v = typed.slice(-1)
    const next = userGrid.map((row) => [...row])
    next[r][c] = v || null
    updateGrid(next)
    setCheckResult(null)
    if (v) {
      const nextCell = findNextCell(r, c, direction)
      if (nextCell) focusCell(nextCell[0], nextCell[1])
    }
  }

  /** Tab / Shift+Tab: jump to the next or previous clue (across clues, then down). */
  function jumpToClue(r: number, c: number, back: boolean) {
    const ordered = [...placements].sort((a, b) =>
      a.dir !== b.dir
        ? (a.dir === 'across' ? -1 : 1)
        : (numbers[a.row - bounds.minR]?.[a.col - bounds.minC] ?? 0) - (numbers[b.row - bounds.minR]?.[b.col - bounds.minC] ?? 0)
    )
    if (ordered.length === 0) return
    const absR = r + bounds.minR, absC = c + bounds.minC
    const contains = (p: Placement) =>
      p.dir === 'across'
        ? p.row === absR && absC >= p.col && absC < p.col + p.word.length
        : p.col === absC && absR >= p.row && absR < p.row + p.word.length
    const current = ordered.findIndex((p) => p.dir === direction && contains(p))
    const i = current === -1 ? (back ? ordered.length - 1 : 0) : (current + (back ? -1 : 1) + ordered.length) % ordered.length
    const target = ordered[i]
    // Land on the clue's first empty square, or its first square if it is full.
    const cells = Array.from({ length: target.word.length }, (_, k): [number, number] =>
      target.dir === 'across' ? [target.row - bounds.minR, target.col - bounds.minC + k] : [target.row - bounds.minR + k, target.col - bounds.minC]
    )
    const [tr, tc] = cells.find(([cr, cc]) => !userGrid[cr]?.[cc]) ?? cells[0]
    setDirection(target.dir)
    focusCell(tr, tc)
  }

  function handleKeyDown(r: number, c: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Tab') {
      e.preventDefault()
      jumpToClue(r, c, e.shiftKey)
      return
    }
    if (e.key === 'Backspace' && !userGrid[r]?.[c]) {
      const prevCell = findNextCell(r, c, direction, true)
      if (prevCell) focusCell(prevCell[0], prevCell[1])
      return
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      setDirection('across')
      const next = findNextCell(r, c, 'across')
      if (next) focusCell(next[0], next[1])
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault()
      setDirection('across')
      const prev = findNextCell(r, c, 'across', true)
      if (prev) focusCell(prev[0], prev[1])
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setDirection('down')
      const next = findNextCell(r, c, 'down')
      if (next) focusCell(next[0], next[1])
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setDirection('down')
      const prev = findNextCell(r, c, 'down', true)
      if (prev) focusCell(prev[0], prev[1])
    }
  }

  function handleCheck() {
    const rows = bounds.maxR - bounds.minR + 1, cols = bounds.maxC - bounds.minC + 1
    const wrong = new Set<string>()
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const correct = solution[r + bounds.minR]?.[c + bounds.minC]
        if (correct === null || correct === undefined) continue
        if (userGrid[r]?.[c] && userGrid[r][c] !== correct) wrong.add(`${r}-${c}`)
      }
    }
    setCheckResult(wrong)
    announce(wrong.size === 0 ? 'No wrong letters so far.' : `${wrong.size} wrong ${wrong.size === 1 ? 'letter' : 'letters'}, marked in red.`)
  }

  /** "3 Across, letter 2 of 6; 1 Down, letter 4 of 5" for a square's label. */
  function cellLabel(r: number, c: number): string {
    const absR = r + bounds.minR, absC = c + bounds.minC
    const parts: string[] = []
    for (const p of placements) {
      const index = p.dir === 'across' ? absC - p.col : absR - p.row
      const inWord = p.dir === 'across' ? p.row === absR : p.col === absC
      if (!inWord || index < 0 || index >= p.word.length) continue
      const n = numbers[p.row - bounds.minR]?.[p.col - bounds.minC]
      parts.push(`${n} ${p.dir === 'across' ? 'Across' : 'Down'}, letter ${index + 1} of ${p.word.length}`)
    }
    const wrong = checkResult?.has(`${r}-${c}`) ? ', wrong' : ''
    return parts.join('; ') + wrong
  }

  function revealCell(r: number, c: number, letter: string) {
    const next = userGrid.map((row) => [...row])
    next[r][c] = letter
    updateGrid(next)
    setHintsUsed((h) => h + 1)
  }

  function giveHint() {
    if (status !== 'playing' || hintsUsed >= MAX_HINTS) return
    if (selected) {
      const [r, c] = selected
      const correct = solution[r + bounds.minR]?.[c + bounds.minC]
      if (correct && userGrid[r]?.[c] !== correct) {
        revealCell(r, c, correct)
        return
      }
    }
    const rows = bounds.maxR - bounds.minR + 1, cols = bounds.maxC - bounds.minC + 1
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const correct = solution[r + bounds.minR]?.[c + bounds.minC]
        if (correct && userGrid[r]?.[c] !== correct) {
          revealCell(r, c, correct)
          return
        }
      }
    }
  }

  function shareText() {
    const label = mode === 'daily' ? 'Daily' : 'Practice'
    return `BOMBANDS Crossword (${label}) — Solved in ${formatTime(elapsed)}! 🎉\nPlay: ${siteUrl('/games/crossword')}`
  }

  const acrossClues = placements
    .filter((p) => p.dir === 'across')
    .map((p) => ({ n: numbers[p.row - bounds.minR]?.[p.col - bounds.minC], clue: p.clue }))
    .sort((a, b) => (a.n ?? 0) - (b.n ?? 0))
  const downClues = placements
    .filter((p) => p.dir === 'down')
    .map((p) => ({ n: numbers[p.row - bounds.minR]?.[p.col - bounds.minC], clue: p.clue }))
    .sort((a, b) => (a.n ?? 0) - (b.n ?? 0))

  const rows = bounds.maxR - bounds.minR + 1
  const cols = bounds.maxC - bounds.minC + 1

  return (
    <main className="flex justify-center p-4 sm:p-6">
      <div className="w-full max-w-3xl flex flex-col items-center gap-4 border-2 border-gray-900/10 dark:border-white/10 rounded-3xl bg-white/90 dark:bg-gray-900/90 p-4 sm:p-8 piece">
        {confettiId !== null && <Confetti key={confettiId} />}

        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Crossword</h1>
          <StatsButton onClick={() => showStats()} />
        </div>

        <div className="flex gap-2 flex-wrap justify-center">
          <ModeToggle mode={mode} onChange={switchMode} />
          {mode === 'practice' && (
            <button
              onClick={() => startPuzzle(false, category)}
              className="px-4 py-2 rounded-xl font-semibold bg-blue-600 text-white transition hover:brightness-110 btn-piece"
            >
              New puzzle
            </button>
          )}
          {status === 'playing' && (
            <>
              <button
                onClick={() => setIsPaused((p) => !p)}
                className="px-4 py-2 rounded-xl font-semibold bg-indigo-500 text-white transition hover:brightness-110 btn-piece"
              >
                {isPaused ? '▶ Resume' : '⏸ Pause'}
              </button>
              <button
                onClick={handleCheck}
                disabled={isPaused}
                className="px-4 py-2 rounded-xl font-semibold bg-gray-500 text-white transition hover:brightness-110 disabled:opacity-40 btn-piece"
              >
                ✓ Check
              </button>
              <button
                onClick={giveHint}
                disabled={hintsUsed >= MAX_HINTS || isPaused}
                className="px-4 py-2 rounded-xl font-semibold bg-amber-400 text-gray-900 transition hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed btn-piece"
              >
                💡 Hint ({MAX_HINTS - hintsUsed})
              </button>
            </>
          )}
        </div>

        {mode === 'practice' && (
          <div className="flex gap-2 flex-wrap justify-center">
            {CATEGORY_KEYS.map((cat) => (
              <button
                key={cat}
                data-category={cat}
                onClick={onCategoryClick}
                className={`px-3 py-1 rounded-full text-xs border transition ${
                  category === cat
                    ? 'bg-purple-600 text-white border-purple-500'
                    : 'bg-transparent text-gray-600 dark:text-gray-300 border-gray-400 dark:border-gray-600'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-col items-center gap-1 text-sm text-gray-600 dark:text-gray-400">
          {mode === 'daily' && <p>🔥 Streak: {stats.currentStreak}</p>}
          <p>Category: {effectiveCategory}</p>
          <p>⏱ {isPaused ? 'Paused' : formatTime(elapsed)}</p>
        </div>

        {status === 'won' && (
          <p className="win-pop text-green-600 dark:text-green-400 font-bold text-lg">
            Solved in {formatTime(elapsed)}! 🎉
          </p>
        )}

        <div className="relative flex gap-6 flex-wrap justify-center w-full">
          {isPaused && (
            <div className="absolute inset-0 z-10 flex items-center justify-center bg-gray-200/90 dark:bg-black/80 rounded-lg">
              <p className="text-gray-900 dark:text-white font-semibold">Paused — click Resume to continue</p>
            </div>
          )}
          <div
            className="inline-grid gap-0.5"
            style={{ gridTemplateColumns: `repeat(${cols}, 26px)`, gridTemplateRows: `repeat(${rows}, 26px)` }}
          >
            {Array.from({ length: rows }).map((_, r) =>
              Array.from({ length: cols }).map((_, c) => {
                const letter = solution[r + bounds.minR]?.[c + bounds.minC]
                if (letter === null || letter === undefined) {
                  return <div key={`${r}-${c}`} className="bg-gray-900 dark:bg-black" />
                }
                const num = numbers[r]?.[c]
                const isWrong = checkResult?.has(`${r}-${c}`)
                const isSelected = selected && selected[0] === r && selected[1] === c
                const dirs = directionsAt(r, c)
                const isInActiveWord =
                  selected &&
                  ((direction === 'across' && dirs.across && directionsAt(selected[0], selected[1]).across &&
                    placements.some(p => p.dir === 'across' && p.row === r + bounds.minR &&
                      c + bounds.minC >= p.col && c + bounds.minC < p.col + p.word.length &&
                      selected[1] + bounds.minC >= p.col && selected[1] + bounds.minC < p.col + p.word.length &&
                      selected[0] + bounds.minR === p.row)) ||
                  (direction === 'down' && dirs.down &&
                    placements.some(p => p.dir === 'down' && p.col === c + bounds.minC &&
                      r + bounds.minR >= p.row && r + bounds.minR < p.row + p.word.length &&
                      selected[0] + bounds.minR >= p.row && selected[0] + bounds.minR < p.row + p.word.length &&
                      selected[1] + bounds.minC === p.col)))

                return (
                  <div
                    key={`${r}-${c}`}
                    className={`relative border ${
                      isSelected
                        ? 'border-blue-500 bg-blue-200 dark:bg-blue-900/60'
                        : isWrong
                        ? 'border-red-500 bg-red-100 dark:bg-red-900/40'
                        : status === 'won'
                        ? 'border-green-400 bg-green-100 dark:bg-green-900/40'
                        : isInActiveWord
                        ? 'border-gray-400 dark:border-gray-600 bg-blue-50 dark:bg-blue-950/40'
                        : 'border-gray-400 dark:border-gray-600 bg-white dark:bg-gray-900'
                    }`}
                  >
                    {num && (
                      <span className="absolute top-0 left-0.5 text-[8px] text-gray-500 dark:text-gray-400">
                        {num}
                      </span>
                    )}
                    <input
                      data-cell={`${r}-${c}`}
                      aria-label={cellLabel(r, c)}
                      maxLength={2}
                      value={userGrid[r]?.[c] ?? ''}
                      onChange={onCellChange}
                      onKeyDown={onCellKeyDown}
                      onFocus={onCellFocus}
                      onClick={onCellClick}
                      disabled={status !== 'playing' || isPaused}
                      className="w-full h-full text-center font-medium uppercase bg-transparent outline-none text-sm text-gray-900 dark:text-white"
                    />
                  </div>
                )
              })
            )}
          </div>

          <div className="flex gap-6 flex-1 min-w-[180px] text-gray-700 dark:text-gray-300">
            <div>
              <div className="text-sm font-semibold text-gray-900 dark:text-white mb-1">Across</div>
              {acrossClues.map((i, idx) => (
                <div key={idx} className="text-xs mb-1">{i.n}. {i.clue}</div>
              ))}
            </div>
            <div>
              <div className="text-sm font-semibold text-gray-900 dark:text-white mb-1">Down</div>
              {downClues.map((i, idx) => (
                <div key={idx} className="text-xs mb-1">{i.n}. {i.clue}</div>
              ))}
            </div>
          </div>
        </div>

        {status === 'won' && (
          <ShareButton getText={shareText} />
        )}
        <LiveRegion message={spoken} />
        <ResultModal
          game="crossword"
          open={statsOpen}
          onClose={closeStats}
          outcome={status === 'won' ? { tone: 'win', title: 'Solved! 🎉', message: `${effectiveCategory} in ${formatTime(elapsed)}.` } : null}
          shareText={status === 'won' ? shareText : undefined}
          playAgain={
            status !== 'won'
              ? null
              : mode === 'practice'
                ? { label: 'New puzzle', onClick: () => startPuzzle(false, category) }
                : { label: 'Play practice', onClick: () => switchMode('practice') }
          }
        />
      </div>
    </main>
  )
}