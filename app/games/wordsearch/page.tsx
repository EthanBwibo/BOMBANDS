'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { siteUrl } from '@/lib/basePath'
import ClientOnly from '@/components/game/ClientOnly'
import Confetti from '@/components/game/Confetti'
import ModeToggle, { type GameMode } from '@/components/game/ModeToggle'
import ShareButton from '@/components/game/ShareButton'
import { formatTime } from '@/lib/game/format'
import ResultModal, { StatsButton, useResultModal } from '@/components/game/ResultModal'
import { recordResult, useGameStats } from '@/lib/stats'
import { useDailySeed } from '@/lib/game/useDailySeed'
import { isStringArray, loadDailyProgress, saveDailyProgress } from '@/lib/game/dailyProgress'

type Puzzle = {
  theme: string
  grid: string[][]
  words: string[]
}

const PUZZLES: Puzzle[] = [
  {
    theme: 'Git Basics',
    grid: [
      ['B', 'R', 'A', 'N', 'C', 'H', 'K', 'R'],
      ['K', 'J', 'Q', 'V', 'W', 'L', 'X', 'E'],
      ['K', 'R', 'E', 'A', 'C', 'T', 'Y', 'P'],
      ['M', 'J', 'Q', 'V', 'W', 'L', 'Z', 'O'],
      ['K', 'E', 'Q', 'V', 'W', 'L', 'X', 'Y'],
      ['K', 'L', 'R', 'I', 'S', 'S', 'U', 'E'],
      ['K', 'J', 'Q', 'G', 'W', 'L', 'X', 'Y'],
      ['K', 'J', 'Q', 'V', 'E', 'L', 'X', 'Y'],
    ],
    words: ['REACT', 'BRANCH', 'REPO', 'MERGE', 'ISSUE'],
  },
  {
    theme: 'Git Commands',
    grid: [
      ['S', 'T', 'A', 'S', 'H', 'K', 'J', 'C'],
      ['K', 'J', 'Q', 'V', 'W', 'L', 'Z', 'L'],
      ['K', 'F', 'E', 'T', 'C', 'H', 'Y', 'O'],
      ['P', 'J', 'Q', 'V', 'W', 'L', 'Z', 'N'],
      ['K', 'U', 'Q', 'V', 'W', 'L', 'Z', 'E'],
      ['K', 'L', 'S', 'V', 'W', 'L', 'Z', 'Y'],
      ['K', 'J', 'Q', 'H', 'P', 'U', 'L', 'L'],
      ['K', 'J', 'Q', 'V', 'W', 'L', 'Z', 'Y'],
    ],
    words: ['STASH', 'FETCH', 'CLONE', 'PUSH', 'PULL'],
  },
  {
    theme: 'GitHub Actions',
    grid: [
      ['D', 'E', 'P', 'L', 'O', 'Y', 'K', 'J'],
      ['K', 'J', 'Q', 'V', 'W', 'L', 'Y', 'Q'],
      ['A', 'C', 'T', 'I', 'O', 'N', 'A', 'V'],
      ['K', 'J', 'Q', 'V', 'W', 'L', 'M', 'W'],
      ['B', 'U', 'I', 'L', 'D', 'K', 'L', 'L'],
      ['K', 'J', 'Q', 'V', 'W', 'L', 'K', 'J'],
      ['R', 'U', 'N', 'V', 'W', 'L', 'J', 'Q'],
      ['K', 'J', 'Q', 'V', 'W', 'L', 'Q', 'V'],
    ],
    words: ['DEPLOY', 'ACTION', 'BUILD', 'YAML', 'RUN'],
  },
  {
    theme: 'Branches & Merging',
    grid: [
      ['R', 'E', 'B', 'A', 'S', 'E', 'K', 'J'],
      ['K', 'J', 'Q', 'V', 'W', 'L', 'M', 'Q'],
      ['S', 'Q', 'U', 'A', 'S', 'H', 'A', 'V'],
      ['K', 'J', 'Q', 'V', 'W', 'L', 'I', 'W'],
      ['O', 'R', 'I', 'G', 'I', 'N', 'N', 'L'],
      ['K', 'J', 'Q', 'V', 'W', 'L', 'K', 'J'],
      ['H', 'E', 'A', 'D', 'W', 'L', 'J', 'Q'],
      ['K', 'J', 'Q', 'V', 'W', 'L', 'Q', 'V'],
    ],
    words: ['REBASE', 'SQUASH', 'ORIGIN', 'MAIN', 'HEAD'],
  },
]

function getDailyPuzzle(day: number): Puzzle {
  return PUZZLES[day % PUZZLES.length]
}

function getRandomPuzzle(exclude?: Puzzle): Puzzle {
  let puzzle = PUZZLES[Math.floor(Math.random() * PUZZLES.length)]
  while (puzzle === exclude && PUZZLES.length > 1) {
    puzzle = PUZZLES[Math.floor(Math.random() * PUZZLES.length)]
  }
  return puzzle
}

type Cell = [number, number]

function getLine(start: Cell, end: Cell): Cell[] | null {
  const [r1, c1] = start
  const [r2, c2] = end
  const dr = r2 - r1
  const dc = c2 - c1
  if (dr !== 0 && dc !== 0 && Math.abs(dr) !== Math.abs(dc)) return null
  const steps = Math.max(Math.abs(dr), Math.abs(dc))
  if (steps === 0) return null
  const stepR = dr === 0 ? 0 : dr / steps
  const stepC = dc === 0 ? 0 : dc / steps
  const cells: Cell[] = []
  for (let i = 0; i <= steps; i++) {
    cells.push([r1 + stepR * i, c1 + stepC * i])
  }
  return cells
}

function cellKey(cell: Cell): string {
  return `${cell[0]}-${cell[1]}`
}

const BEST_TIMES_KEY = 'bombands_wordsearch_besttimes'

function getBestTime(theme: string): number | null {
  if (typeof window === 'undefined') return null
  const raw = localStorage.getItem(BEST_TIMES_KEY)
  const times: Record<string, number> = raw ? JSON.parse(raw) : {}
  return times[theme] ?? null
}

function maybeUpdateBestTime(theme: string, seconds: number): number {
  const raw = localStorage.getItem(BEST_TIMES_KEY)
  const times: Record<string, number> = raw ? JSON.parse(raw) : {}
  const current = times[theme]
  const best = current === undefined || seconds < current ? seconds : current
  times[theme] = best
  localStorage.setItem(BEST_TIMES_KEY, JSON.stringify(times))
  return best
}

type DailySave = { words: string[]; cells: string[]; elapsed: number }

const isDailySave = (v: unknown): v is DailySave =>
  typeof v === 'object' && v !== null &&
  isStringArray((v as DailySave).words) && isStringArray((v as DailySave).cells) &&
  typeof (v as DailySave).elapsed === 'number'

/** Today's daily progress, so a refresh resumes the game. */
function savedDaily(day: number, puzzle: Puzzle): DailySave {
  const saved = loadDailyProgress('wordsearch', day, isDailySave)
  return saved && saved.words.every((w) => puzzle.words.includes(w)) ? saved : { words: [], cells: [], elapsed: 0 }
}

export default function WordSearchPage() {
  return (
    <ClientOnly>
      <WordSearch />
    </ClientOnly>
  )
}

function WordSearch() {
  const day = useDailySeed()
  const [mode, setMode] = useState<GameMode>('daily')
  const [puzzle, setPuzzle] = useState<Puzzle>(() => getDailyPuzzle(day))
  const [start, setStart] = useState<Cell | null>(null)
  const [dragEnd, setDragEnd] = useState<Cell | null>(null)
  const [dragging, setDragging] = useState(false)
  const [initial] = useState(() => savedDaily(day, puzzle))
  const [foundWords, setFoundWords] = useState<Set<string>>(() => new Set(initial.words))
  const [foundCells, setFoundCells] = useState<Set<string>>(() => new Set(initial.cells))
  const [shakeCell, setShakeCell] = useState<Cell | null>(null)
  const [status, setStatus] = useState<'playing' | 'won'>(() =>
    initial.words.length === puzzle.words.length ? 'won' : 'playing'
  )
  // Keyboard position on the grid (arrow keys move it; Enter/Space select).
  const [cursor, setCursor] = useState<Cell>([0, 0])
  const stats = useGameStats('wordsearch')
  const { open: statsOpen, show: showStats, close: closeStats } = useResultModal()
  const [confettiId, setConfettiId] = useState<number | null>(null)
  const [elapsed, setElapsed] = useState(initial.elapsed)
  const [bestTime, setBestTime] = useState<number | null>(() => getBestTime(puzzle.theme))
  const gridRef = useRef<HTMLDivElement>(null)

  function startPuzzle(next: Puzzle, progress: DailySave = { words: [], cells: [], elapsed: 0 }) {
    closeStats()
    setPuzzle(next)
    setBestTime(getBestTime(next.theme))
    setStart(null)
    setDragEnd(null)
    setFoundWords(new Set(progress.words))
    setFoundCells(new Set(progress.cells))
    setStatus(progress.words.length === next.words.length ? 'won' : 'playing')
    setElapsed(progress.elapsed)
    setCursor([0, 0])
  }

  function switchMode(next: GameMode) {
    if (next === mode) return
    setMode(next)
    // Daily comes back exactly as it was left.
    if (next === 'daily') startPuzzle(getDailyPuzzle(day), savedDaily(day, getDailyPuzzle(day)))
    else startPuzzle(getRandomPuzzle())
  }

  useEffect(() => {
    if (mode === 'daily') saveDailyProgress('wordsearch', day, { words: [...foundWords], cells: [...foundCells], elapsed })
  }, [mode, day, foundWords, foundCells, elapsed])

  // Timer
  useEffect(() => {
    if (status !== 'playing') return
    const interval = setInterval(() => setElapsed((e) => e + 1), 1000)
    return () => clearInterval(interval)
  }, [status, puzzle])

  const evaluateSelection = useCallback(
    (from: Cell, to: Cell) => {
      if (from[0] === to[0] && from[1] === to[1]) {
        setStart(null)
        setDragEnd(null)
        return
      }
      const line = getLine(from, to)
      if (!line) {
        setShakeCell(to)
        setTimeout(() => setShakeCell(null), 400)
        setStart(null)
        setDragEnd(null)
        return
      }
      const forward = line.map(([r, c]) => puzzle.grid[r][c]).join('')
      const backward = forward.split('').reverse().join('')
      const match = puzzle.words.find((w) => (w === forward || w === backward) && !foundWords.has(w))

      if (match) {
        const nextFound = new Set(foundWords).add(match)
        setFoundWords(nextFound)
        if (nextFound.size === puzzle.words.length) {
          setStatus('won')
          recordResult({ game: 'wordsearch', mode, won: true, durationSeconds: elapsed, details: { theme: puzzle.theme } })
          showStats(2000)
          setBestTime(maybeUpdateBestTime(puzzle.theme, elapsed))
          setConfettiId(Date.now())
        }
        setFoundCells((prev) => {
          const next = new Set(prev)
          line.forEach((c) => next.add(cellKey(c)))
          return next
        })
      } else {
        setShakeCell(to)
        setTimeout(() => setShakeCell(null), 400)
      }
      setStart(null)
      setDragEnd(null)
    },
    [puzzle, foundWords, mode, elapsed, showStats]
  )

  const handlePointerDown = useCallback(
    (cell: Cell) => {
      if (status !== 'playing') return
      if (!start) {
        setStart(cell)
        setDragEnd(cell)
        setDragging(true)
      } else if (!dragging) {
        evaluateSelection(start, cell)
      }
    },
    [status, start, dragging, evaluateSelection]
  )

  const cellFromPoint = useCallback((x: number, y: number): Cell | null => {
    const el = document.elementFromPoint(x, y) as HTMLElement | null
    const r = el?.dataset.row
    const c = el?.dataset.col
    if (r === undefined || c === undefined) return null
    return [parseInt(r), parseInt(c)]
  }, [])

  useEffect(() => {
    if (!dragging) return

    function onMove(e: PointerEvent) {
      if (!start) return
      const cell = cellFromPoint(e.clientX, e.clientY)
      if (cell) {
        const line = getLine(start, cell)
        if (line) setDragEnd(cell)
      }
    }

    function onUp() {
      setDragging(false)
      // Lifting on the first letter keeps it selected, so the player can tap
      // the last letter next instead of dragging.
      if (start && dragEnd && (start[0] !== dragEnd[0] || start[1] !== dragEnd[1])) {
        evaluateSelection(start, dragEnd)
      }
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
  }, [dragging, start, dragEnd, cellFromPoint, evaluateSelection])

  /** Arrow keys move around the grid; Enter or Space picks the first, then the last letter; Escape cancels. */
  function handleGridKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (status !== 'playing') return
    const rows = puzzle.grid.length, cols = puzzle.grid[0].length
    const moves: Record<string, Cell> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }
    const move = moves[e.key]
    if (move) {
      e.preventDefault()
      const next: Cell = [
        Math.min(rows - 1, Math.max(0, cursor[0] + move[0])),
        Math.min(cols - 1, Math.max(0, cursor[1] + move[1])),
      ]
      setCursor(next)
      if (start && getLine(start, next)) setDragEnd(next)
      document.querySelector<HTMLButtonElement>(`button[data-row="${next[0]}"][data-col="${next[1]}"]`)?.focus()
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      if (!start) {
        setStart(cursor)
        setDragEnd(cursor)
      } else {
        evaluateSelection(start, cursor)
      }
    } else if (e.key === 'Escape' && start) {
      setStart(null)
      setDragEnd(null)
    }
  }

  const onCellFocus = (e: React.FocusEvent<HTMLButtonElement>) =>
    setCursor([Number(e.currentTarget.dataset.row), Number(e.currentTarget.dataset.col)])

  function shareText() {
    const label = mode === 'daily' ? 'Daily' : 'Practice'
    return `BOMBANDS Word Search (${label}) — Found all ${puzzle.words.length} words in ${formatTime(elapsed)}! 🎉\nPlay: ${siteUrl('/games/wordsearch')}`
  }

  const trailCells = start && dragEnd ? getLine(start, dragEnd) : null
  const trailKeys = new Set((trailCells ?? []).map(cellKey))

  return (
    <main className="flex justify-center p-4 sm:p-6">
      <div className="w-full max-w-lg flex flex-col items-center gap-4 sm:gap-6 border border-gray-300 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-black/40 p-4 sm:p-8 shadow-lg">
        {confettiId !== null && <Confetti key={confettiId} />}

        <div className="flex items-center gap-2">
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Word Search</h1>
          <StatsButton onClick={() => showStats()} />
        </div>

        <div className="flex gap-2 flex-wrap justify-center">
          <ModeToggle mode={mode} onChange={switchMode} />
          {mode === 'practice' && status === 'won' && (
            <button
              onClick={() => startPuzzle(getRandomPuzzle(puzzle))}
              className="px-4 py-2 rounded bg-blue-500 text-white transition active:scale-95 hover:brightness-110"
            >
              New puzzle
            </button>
          )}
        </div>

        <div className="flex flex-col items-center gap-1 text-sm text-gray-600 dark:text-gray-400">
          {mode === 'daily' && <p>🔥 Streak: {stats.currentStreak}</p>}
          <p>Theme: {puzzle.theme}</p>
          <p>
            ⏱ {formatTime(elapsed)}
            {bestTime !== null && <span className="ml-2">🏆 Best: {formatTime(bestTime)}</span>}
          </p>
        </div>

        <div
          ref={gridRef}
          className="grid gap-1 select-none touch-none"
          role="group"
          aria-label="Word search grid. Arrow keys move; Enter or Space selects the first and last letter of a word."
          onKeyDown={handleGridKeyDown}
          style={{ gridTemplateColumns: `repeat(${puzzle.grid[0].length}, minmax(0, 1fr))` }}
        >
          {puzzle.grid.flatMap((row, r) =>
            row.map((letter, c) => {
              const key = cellKey([r, c])
              const isFound = foundCells.has(key)
              const isStart = start && start[0] === r && start[1] === c
              const isTrail = trailKeys.has(key)
              const isShaking = shakeCell && shakeCell[0] === r && shakeCell[1] === c
              return (
                <button
                  key={key}
                  data-row={r}
                  data-col={c}
                  onPointerDown={() => handlePointerDown([r, c])}
                  onFocus={onCellFocus}
                  tabIndex={cursor[0] === r && cursor[1] === c ? 0 : -1}
                  disabled={status !== 'playing'}
                  className={`w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded text-xs sm:text-sm font-bold uppercase border transition ${
                    isShaking ? 'shake' : ''
                  } ${
                    isFound
                      ? 'bg-green-500 text-white border-green-500'
                      : isStart || isTrail
                      ? 'bg-blue-500 text-white border-blue-500'
                      : 'bg-gray-200 dark:bg-gray-800 text-gray-900 dark:text-white border-gray-400 dark:border-gray-600 hover:brightness-110'
                  }`}
                >
                  {letter}
                </button>
              )
            })
          )}
        </div>

        <p className="text-xs text-gray-400 dark:text-gray-600">
          Tap a letter, then drag or tap the last letter of a word. Keyboard: arrows, then Enter on the first and last letter.
        </p>

        <div className="flex flex-wrap gap-2 justify-center">
          {puzzle.words.map((word) => (
            <span
              key={word}
              className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
                foundWords.has(word)
                  ? 'bg-green-500 text-white border-green-500 line-through'
                  : 'bg-gray-200 dark:bg-gray-800 text-gray-900 dark:text-white border-gray-400 dark:border-gray-600'
              }`}
            >
              {word}
            </span>
          ))}
        </div>

        {status === 'won' && (
          <>
            <p className="win-pop text-green-600 dark:text-green-400 font-bold text-lg">
              All found in {formatTime(elapsed)}! 🎉
            </p>
            <ShareButton getText={shareText} />
          </>
        )}
        <ResultModal
          game="wordsearch"
          open={statsOpen}
          onClose={closeStats}
          outcome={status === 'won' ? { tone: 'win', title: 'All found! 🎉', message: `${puzzle.theme} in ${formatTime(elapsed)}.` } : null}
          shareText={status === 'won' ? shareText : undefined}
          playAgain={
            status !== 'won'
              ? null
              : mode === 'practice'
                ? { label: 'New puzzle', onClick: () => startPuzzle(getRandomPuzzle(puzzle)) }
                : { label: 'Play practice', onClick: () => switchMode('practice') }
          }
        />
      </div>
    </main>
  )
}