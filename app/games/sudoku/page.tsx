'use client'

import { useState, useEffect, useCallback, useMemo } from 'react'
import { siteUrl } from '@/lib/basePath'
import ClientOnly, { noop } from '@/components/game/ClientOnly'
import Confetti from '@/components/game/Confetti'
import ShareButton from '@/components/game/ShareButton'
import LiveRegion, { useAnnouncer } from '@/components/game/LiveRegion'
import { formatTime } from '@/lib/game/format'
import ResultModal, { StatsButton, useResultModal } from '@/components/game/ResultModal'
import { recordResult, useGameStats } from '@/lib/stats'

type Board = (number | null)[][]
type NotesBoard = Set<number>[][]
type Difficulty = 'easy' | 'medium' | 'hard' | 'expert'
type Status = 'playing' | 'won' | 'lost'

const SIZE = 9
const BOX = 3
const MAX_MISTAKES = 5

const CLUES: Record<Difficulty, number> = {
  easy: 46,
  medium: 38,
  hard: 30,
  expert: 24,
}

// ---------- Sudoku generation ----------

function emptyBoard(): Board {
  return Array.from({ length: SIZE }, () => Array(SIZE).fill(null))
}

function cloneBoard(board: Board): Board {
  return board.map((row) => [...row])
}

function isValidPlacement(board: Board, row: number, col: number, num: number): boolean {
  for (let i = 0; i < SIZE; i++) {
    if (board[row][i] === num) return false
    if (board[i][col] === num) return false
  }
  const boxRow = Math.floor(row / BOX) * BOX
  const boxCol = Math.floor(col / BOX) * BOX
  for (let r = 0; r < BOX; r++) {
    for (let c = 0; c < BOX; c++) {
      if (board[boxRow + r][boxCol + c] === num) return false
    }
  }
  return true
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function fillBoard(board: Board): boolean {
  for (let row = 0; row < SIZE; row++) {
    for (let col = 0; col < SIZE; col++) {
      if (board[row][col] === null) {
        const nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9])
        for (const num of nums) {
          if (isValidPlacement(board, row, col, num)) {
            board[row][col] = num
            if (fillBoard(board)) return true
            board[row][col] = null
          }
        }
        return false
      }
    }
  }
  return true
}

function countSolutions(board: Board, limit = 2): number {
  let count = 0

  // Returns true once `limit` solutions have been found, to stop the search early.
  function solve(b: Board): boolean {
    // Branch on the empty cell with the fewest candidates: this prunes the
    // search tree far more than taking cells in reading order.
    let best: { row: number; col: number; candidates: number[] } | null = null
    for (let row = 0; row < SIZE && best?.candidates.length !== 0; row++) {
      for (let col = 0; col < SIZE; col++) {
        if (b[row][col] !== null) continue
        const candidates: number[] = []
        for (let num = 1; num <= 9; num++) {
          if (isValidPlacement(b, row, col, num)) candidates.push(num)
        }
        if (!best || candidates.length < best.candidates.length) {
          best = { row, col, candidates }
          if (candidates.length <= 1) break
        }
      }
    }

    if (!best) {
      count++
      return count >= limit
    }

    for (const num of best.candidates) {
      b[best.row][best.col] = num
      const limitReached = solve(b)
      b[best.row][best.col] = null
      if (limitReached) return true
    }
    return false
  }

  const copy = cloneBoard(board)
  solve(copy)
  return count
}

function generatePuzzle(difficulty: Difficulty): { puzzle: Board; solution: Board } {
  const solved = emptyBoard()
  fillBoard(solved)
  const solution = cloneBoard(solved)
  const puzzle = cloneBoard(solved)

  const cells = shuffle(
    Array.from({ length: SIZE * SIZE }, (_, i) => [Math.floor(i / SIZE), i % SIZE] as [number, number])
  )

  const clueTarget = CLUES[difficulty]
  let filled = SIZE * SIZE

  for (const [row, col] of cells) {
    if (filled <= clueTarget) break
    const backup = puzzle[row][col]
    puzzle[row][col] = null

    const solutions = countSolutions(puzzle, 2)
    if (solutions !== 1) {
      puzzle[row][col] = backup
    } else {
      filled--
    }
  }

  return { puzzle, solution }
}

function emptyNotes(): NotesBoard {
  return Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => new Set<number>()))
}

const LOSS_EMOJIS = ['💀', '😵', '🔴']

// ---------- Component ----------

export default function SudokuPage() {
  return (
    <ClientOnly label="Sudoku" fallback={<SudokuSkeleton />}>
      <Sudoku />
    </ClientOnly>
  )
}

const SKELETON_BUTTON =
  'px-3 py-2 rounded-lg text-sm border border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white'

/** The empty board and number pad, in the static page until the game loads. Same sizes as the game. */
function SudokuSkeleton() {
  return (
    <main className="flex justify-center p-4 sm:p-6">
      <div className="w-full max-w-2xl flex flex-col items-center gap-4 border-2 border-gray-900/10 dark:border-white/10 rounded-3xl bg-white/90 dark:bg-gray-900/90 p-4 sm:p-8 piece">
        <div className="w-full flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Sudoku</h1>
            <StatsButton onClick={noop} />
          </div>
          <div className="flex items-center gap-3 text-sm text-gray-700 dark:text-gray-300">
            <span className="font-mono">0:00</span>
            <span className="text-red-600 dark:text-red-400">Mistakes: 0/{MAX_MISTAKES}</span>
          </div>
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400">🔥 Streak: …</p>
        <div className="w-full flex flex-wrap items-center gap-2">
          {['easy', 'medium', 'hard', 'expert'].map((d) => (
            <span
              key={d}
              className={`px-3 py-1 rounded-full text-sm capitalize border ${
                d === 'medium'
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-600'
              }`}
            >
              {d}
            </span>
          ))}
          <span className="ml-auto px-3 py-1 rounded-full text-sm border border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white">
            New game
          </span>
        </div>
        <div className="grid grid-cols-9 border-2 border-gray-800 dark:border-gray-300 w-full aspect-square">
          {Array.from({ length: SIZE * SIZE }, (_, i) => {
            const r = Math.floor(i / SIZE)
            const c = i % SIZE
            const borderRight =
              (c + 1) % BOX === 0 && c !== SIZE - 1
                ? 'border-r-2 border-r-gray-800 dark:border-r-gray-300'
                : 'border-r border-r-gray-300 dark:border-r-gray-700'
            const borderBottom =
              (r + 1) % BOX === 0 && r !== SIZE - 1
                ? 'border-b-2 border-b-gray-800 dark:border-b-gray-300'
                : 'border-b border-b-gray-300 dark:border-b-gray-700'
            return <div key={i} className={`aspect-square bg-white dark:bg-gray-900 ${borderRight} ${borderBottom}`} />
          })}
        </div>
        <div className="flex items-center justify-center gap-2">
          <span className={SKELETON_BUTTON}>✏️ Notes Off</span>
          <span className={SKELETON_BUTTON}>⌫ Erase</span>
          <span className={SKELETON_BUTTON}>💡 Hint</span>
        </div>
        <div className="grid grid-cols-9 gap-1 w-full">
          {Array.from({ length: 9 }, (_, i) => (
            <div
              key={i}
              className="aspect-square flex items-center justify-center rounded-lg border border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white text-lg font-medium"
            >
              {i + 1}
            </div>
          ))}
        </div>
      </div>
    </main>
  )
}

type Burst = { id: number; emojis?: string[] }

function Sudoku() {
  const [difficulty, setDifficulty] = useState<Difficulty>('medium')
  const [first] = useState(() => generatePuzzle('medium'))
  const [puzzle, setPuzzle] = useState<Board>(first.puzzle)
  const [solution, setSolution] = useState<Board>(first.solution)
  const [board, setBoard] = useState<Board>(() => cloneBoard(first.puzzle))
  const [notes, setNotes] = useState<NotesBoard>(() => emptyNotes())
  const [selected, setSelected] = useState<[number, number] | null>(null)
  const [noteMode, setNoteMode] = useState(false)
  const [mistakes, setMistakes] = useState(0)
  const { message: spoken, announce } = useAnnouncer()
  const [seconds, setSeconds] = useState(0)
  const [isRunning, setIsRunning] = useState(true)
  const [status, setStatus] = useState<Status>('playing')
  const [invalidCells, setInvalidCells] = useState<Set<string>>(new Set())
  const stats = useGameStats('sudoku')
  const { open: statsOpen, show: showStats, close: closeStats } = useResultModal()
  const [burst, setBurst] = useState<Burst | null>(null)

  const newGame = useCallback((diff: Difficulty) => {
    closeStats()
    const { puzzle: p, solution: s } = generatePuzzle(diff)
    setPuzzle(p)
    setSolution(s)
    setBoard(cloneBoard(p))
    setNotes(emptyNotes())
    setSelected(null)
    setNoteMode(false)
    setMistakes(0)
    setSeconds(0)
    setIsRunning(true)
    setStatus('playing')
    setInvalidCells(new Set())
  }, [closeStats])

  function finishGame(won: boolean, mistakeCount: number) {
    setStatus(won ? 'won' : 'lost')
    announce(won ? `Solved in ${formatTime(seconds)}!` : `Out of chances: ${MAX_MISTAKES} mistakes. The board is locked.`)
    recordResult({
      game: 'sudoku',
      mode: 'practice',
      won,
      durationSeconds: seconds,
      details: { difficulty, mistakes: mistakeCount },
    })
    setBurst({ id: Date.now(), emojis: won ? undefined : LOSS_EMOJIS })
    showStats(won ? 2000 : 1200)
  }

  useEffect(() => {
    if (!isRunning || status !== 'playing') return
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => clearInterval(timer)
  }, [isRunning, status])

  const checkComplete = useCallback(
    (b: Board) => {
      for (let r = 0; r < SIZE; r++) {
        for (let c = 0; c < SIZE; c++) {
          if (b[r][c] !== solution[r][c]) return false
        }
      }
      return true
    },
    [solution]
  )

  const handleSelect = (row: number, col: number) => {
    if (status !== 'playing') return
    setSelected([row, col])
  }

  const handleNumberInput = (num: number) => {
    if (!selected || status !== 'playing') return
    const [row, col] = selected
    if (puzzle[row][col] !== null) return

    if (noteMode) {
      setNotes((prev) => {
        const next = prev.map((r) => r.map((s) => new Set(s)))
        const cellNotes = next[row][col]
        if (cellNotes.has(num)) {
          cellNotes.delete(num)
        } else {
          cellNotes.add(num)
        }
        return next
      })
      return
    }

    const newBoard = cloneBoard(board)
    newBoard[row][col] = num
    setBoard(newBoard)

    setNotes((prev) => {
      const next = prev.map((r) => r.map((s) => new Set(s)))
      next[row][col].clear()
      return next
    })

    const correct = solution[row][col] === num
    const key = `${row}-${col}`
    setInvalidCells((prev) => {
      const next = new Set(prev)
      if (correct) {
        next.delete(key)
      } else {
        next.add(key)
      }
      return next
    })

    if (!correct) {
      const newMistakes = mistakes + 1
      setMistakes(newMistakes)
      if (newMistakes < MAX_MISTAKES) announce(`${num} is wrong there. Mistake ${newMistakes} of ${MAX_MISTAKES}.`)
      if (newMistakes >= MAX_MISTAKES) {
        finishGame(false, newMistakes)
      }
    } else if (checkComplete(newBoard)) {
      finishGame(true, mistakes)
    }
  }

  const handleErase = () => {
    if (!selected || status !== 'playing') return
    const [row, col] = selected
    if (puzzle[row][col] !== null) return

    const newBoard = cloneBoard(board)
    newBoard[row][col] = null
    setBoard(newBoard)

    setNotes((prev) => {
      const next = prev.map((r) => r.map((s) => new Set(s)))
      next[row][col].clear()
      return next
    })

    setInvalidCells((prev) => {
      const next = new Set(prev)
      next.delete(`${row}-${col}`)
      return next
    })
  }

  const handleHint = () => {
    if (!selected || status !== 'playing') return
    const [row, col] = selected
    if (puzzle[row][col] !== null) return

    const newBoard = cloneBoard(board)
    newBoard[row][col] = solution[row][col]
    setBoard(newBoard)

    setNotes((prev) => {
      const next = prev.map((r) => r.map((s) => new Set(s)))
      next[row][col].clear()
      return next
    })

    setInvalidCells((prev) => {
      const next = new Set(prev)
      next.delete(`${row}-${col}`)
      return next
    })

    if (checkComplete(newBoard)) {
      finishGame(true, mistakes)
    }
  }

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (!selected || status !== 'playing') return
      const [row, col] = selected
      if (e.key >= '1' && e.key <= '9') {
        handleNumberInput(parseInt(e.key, 10))
      } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
        handleErase()
      } else if (e.key === 'ArrowUp') {
        setSelected([Math.max(0, row - 1), col])
      } else if (e.key === 'ArrowDown') {
        setSelected([Math.min(SIZE - 1, row + 1), col])
      } else if (e.key === 'ArrowLeft') {
        setSelected([row, Math.max(0, col - 1)])
      } else if (e.key === 'ArrowRight') {
        setSelected([row, Math.min(SIZE - 1, col + 1)])
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected, board, noteMode, status])

  function shareText() {
    return status === 'won'
      ? `BOMBANDS Sudoku (${difficulty}) — Solved in ${formatTime(seconds)} with ${mistakes} mistake${mistakes === 1 ? '' : 's'}! 🎉\nPlay: ${siteUrl('/games/sudoku')}`
      : `BOMBANDS Sudoku (${difficulty}) — Ran out of chances at ${MAX_MISTAKES} mistakes 💀\nPlay: ${siteUrl('/games/sudoku')}`
  }

  const selectedValue = selected ? board[selected[0]][selected[1]] : null

  // Only correct entries count, so a wrong guess never greys out a number that is still needed.
  const numberCounts = useMemo(() => {
    const counts: Record<number, number> = {}
    for (let n = 1; n <= 9; n++) counts[n] = 0
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const v = board[r][c]
        if (v && v === solution[r][c]) counts[v]++
      }
    }
    return counts
  }, [board, solution])

  return (
    <main className="flex justify-center p-4 sm:p-6">
      <div className="w-full max-w-2xl flex flex-col items-center gap-4 border-2 border-gray-900/10 dark:border-white/10 rounded-3xl bg-white/90 dark:bg-gray-900/90 p-4 sm:p-8 piece">
        {burst && <Confetti key={burst.id} emojis={burst.emojis} />}

        <div className="w-full flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Sudoku</h1>
          <StatsButton onClick={() => showStats()} />
        </div>
          <div className="flex items-center gap-3 text-sm text-gray-700 dark:text-gray-300">
            <span className="font-mono">{formatTime(seconds)}</span>
            <span className={mistakes >= MAX_MISTAKES - 1 ? 'text-red-600 dark:text-red-400 font-semibold' : 'text-red-600 dark:text-red-400'}>
              Mistakes: {mistakes}/{MAX_MISTAKES}
            </span>
          </div>
        </div>

        <p className="text-sm text-gray-500 dark:text-gray-400">🔥 Streak: {stats.currentStreak} {stats.currentStreak === 1 ? 'day' : 'days'}</p>

        <div className="w-full flex flex-wrap items-center gap-2">
          {(['easy', 'medium', 'hard', 'expert'] as Difficulty[]).map((d) => (
            <button
              key={d}
              onClick={() => {
                setDifficulty(d)
                newGame(d)
              }}
              className={`px-3 py-1 rounded-full text-sm capitalize border transition active:scale-95 hover:brightness-110 ${
                difficulty === d
                  ? 'bg-blue-600 text-white border-blue-600'
                  : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700'
              }`}
            >
              {d}
            </button>
          ))}
          <button
            onClick={() => newGame(difficulty)}
            className="ml-auto px-3 py-1 rounded-full text-sm border border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white hover:bg-gray-50 dark:hover:bg-gray-800 transition active:scale-95"
          >
            New game
          </button>
        </div>

        {status === 'won' && (
          <div className="win-pop w-full p-3 rounded-2xl font-display text-lg bg-green-100 dark:bg-green-900/40 text-green-800 dark:text-green-300 text-center font-medium">
            🎉 Solved in {formatTime(seconds)} with {mistakes} mistake{mistakes !== 1 ? 's' : ''}!
          </div>
        )}
        {status === 'lost' && (
          <div className="win-pop w-full p-3 rounded-2xl font-display text-lg bg-red-100 dark:bg-red-900/40 text-red-800 dark:text-red-300 text-center font-medium">
            💀 Out of chances — {MAX_MISTAKES} mistakes reached. The board is locked.
          </div>
        )}
        {(status === 'won' || status === 'lost') && (
          <ShareButton getText={shareText} />
        )}

        <div className="grid grid-cols-9 border-2 border-gray-800 dark:border-gray-300 w-full aspect-square select-none" role="group" aria-label="Sudoku board. Arrow keys move; type 1 to 9 to fill a square.">
          {board.map((row, r) =>
            row.map((cell, c) => {
              const isGiven = puzzle[r][c] !== null
              const isSelected = selected?.[0] === r && selected?.[1] === c
              const isSameRowCol = selected && (selected[0] === r || selected[1] === c)
              const isSameBox =
                selected &&
                Math.floor(selected[0] / BOX) === Math.floor(r / BOX) &&
                Math.floor(selected[1] / BOX) === Math.floor(c / BOX)
              const isSameValue = selectedValue !== null && cell === selectedValue
              const isInvalid = invalidCells.has(`${r}-${c}`)

              const borderRight =
                (c + 1) % BOX === 0 && c !== SIZE - 1
                  ? 'border-r-2 border-r-gray-800 dark:border-r-gray-300'
                  : 'border-r border-r-gray-300 dark:border-r-gray-700'
              const borderBottom =
                (r + 1) % BOX === 0 && r !== SIZE - 1
                  ? 'border-b-2 border-b-gray-800 dark:border-b-gray-300'
                  : 'border-b border-b-gray-300 dark:border-b-gray-700'

              let bg = 'bg-white dark:bg-gray-900'
              if (isSelected) bg = 'bg-blue-200 dark:bg-blue-900/60'
              else if (isSameValue) bg = 'bg-blue-100 dark:bg-blue-900/30'
              else if (isSameRowCol || isSameBox) bg = 'bg-gray-100 dark:bg-gray-800'

              return (
                <button
                  key={`${r}-${c}`}
                  onClick={() => handleSelect(r, c)}
                  aria-label={`Row ${r + 1}, column ${c + 1}: ${
                    cell
                      ? `${cell}${isGiven ? ', given' : isInvalid ? ', wrong' : ''}`
                      : notes[r][c].size > 0
                        ? `empty, notes ${[...notes[r][c]].sort().join(' ')}`
                        : 'empty'
                  }`}
                  aria-pressed={isSelected}
                  disabled={status !== 'playing'}
                  className={`relative aspect-square flex items-center justify-center text-lg sm:text-xl font-medium transition-colors ${borderRight} ${borderBottom} ${bg} ${
                    isGiven
                      ? 'text-gray-900 dark:text-white font-bold'
                      : isInvalid
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-blue-700 dark:text-blue-300'
                  }`}
                >
                  {cell !== null ? (
                    cell
                  ) : notes[r][c].size > 0 ? (
                    <div className="grid grid-cols-3 gap-0 w-full h-full p-0.5 text-[8px] sm:text-[10px] text-gray-500 dark:text-gray-400 leading-none">
                      {Array.from({ length: 9 }, (_, i) => i + 1).map((n) => (
                        <div key={n} className="flex items-center justify-center">
                          {notes[r][c].has(n) ? n : ''}
                        </div>
                      ))}
                    </div>
                  ) : null}
                </button>
              )
            })
          )}
        </div>

        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => setNoteMode((v) => !v)}
            disabled={status !== 'playing'}
            className={`px-3 py-2 rounded-xl text-sm font-medium border-2 transition active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed ${
              noteMode
                ? 'bg-yellow-400 border-yellow-500 text-black'
                : 'bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white hover:bg-gray-50 dark:hover:bg-gray-700'
            }`}
          >
            ✏️ Notes {noteMode ? 'On' : 'Off'}
          </button>
          <button
            onClick={handleErase}
            disabled={status !== 'playing'}
            className="px-3 py-2 rounded-xl text-sm font-medium border-2 border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white hover:bg-gray-50 dark:hover:bg-gray-700 transition active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            ⌫ Erase
          </button>
          <button
            onClick={handleHint}
            disabled={status !== 'playing'}
            className="px-3 py-2 rounded-xl text-sm font-medium border-2 border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white hover:bg-gray-50 dark:hover:bg-gray-700 transition active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            💡 Hint
          </button>
        </div>

        <div className="grid grid-cols-9 gap-1 w-full">
          {Array.from({ length: 9 }, (_, i) => i + 1).map((num) => (
            <button
              key={num}
              onClick={() => handleNumberInput(num)}
              disabled={numberCounts[num] >= 9 || status !== 'playing'}
              className="aspect-square rounded-lg border border-gray-300 dark:border-gray-600 text-gray-900 dark:text-white text-lg font-medium hover:bg-gray-50 dark:hover:bg-gray-800 transition active:scale-90 disabled:opacity-30 disabled:cursor-not-allowed"
            >
              {num}
            </button>
          ))}
        </div>
        <LiveRegion message={spoken} />
        <ResultModal
          game="sudoku"
          open={statsOpen}
          onClose={closeStats}
          outcome={
            status === 'won'
              ? { tone: 'win', title: 'Solved! 🎉', message: `${formatTime(seconds)} on ${difficulty}, ${mistakes} mistake${mistakes === 1 ? '' : 's'}.` }
              : status === 'lost'
                ? { tone: 'loss', title: 'Out of chances 💀', message: `${MAX_MISTAKES} mistakes reached.` }
                : null
          }
          shareText={status !== 'playing' ? shareText : undefined}
          playAgain={status !== 'playing' ? { label: 'New game', onClick: () => newGame(difficulty) } : null}
        />
      </div>
    </main>
  )
}