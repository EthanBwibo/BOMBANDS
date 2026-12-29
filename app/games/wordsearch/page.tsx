'use client'

import { useState, useEffect, useCallback } from 'react'
import { siteUrl } from '@/lib/basePath'
import ClientOnly, { noop } from '@/components/game/ClientOnly'
import Confetti from '@/components/game/Confetti'
import ModeToggle, { type GameMode } from '@/components/game/ModeToggle'
import ShareButton from '@/components/game/ShareButton'
import LiveRegion, { useAnnouncer } from '@/components/game/LiveRegion'
import PackToggle from '@/components/game/PackToggle'
import { PACKS, loadPack, savePack, type PackId } from '@/lib/wordpacks'
import { THEMES, type Theme } from '@/lib/wordsearch/themes'
import { formatTime } from '@/lib/game/format'
import ResultModal, { StatsButton, useResultModal } from '@/components/game/ResultModal'
import { recordResult, useGameStats } from '@/lib/stats'
import { useDailySeed } from '@/lib/game/useDailySeed'
import { isStringArray, loadDailyProgress, saveDailyProgress } from '@/lib/game/dailyProgress'
import {
  dailyDifficulty,
  DIFFICULTIES,
  dailyPuzzle,
  generatePuzzle,
  type Cell,
  type Difficulty,
  type Puzzle,
} from '@/lib/wordsearch/generate'

/** The straight line of cells from `start` to `end`, or null if they aren't in a line. */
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
  for (let i = 0; i <= steps; i++) cells.push([r1 + stepR * i, c1 + stepC * i])
  return cells
}

function cellKey(cell: Cell): string {
  return `${cell[0]}-${cell[1]}`
}

function cellButton(cell: Cell): HTMLButtonElement | null {
  return document.querySelector<HTMLButtonElement>(`button[data-row="${cell[0]}"][data-col="${cell[1]}"]`)
}

/**
 * Where a drag from `start` ends: the pointer's angle snaps to the nearest of
 * the 8 directions and its distance to a whole number of cells, so a slightly
 * wobbly diagonal still selects the line.
 */
function snappedEnd(start: Cell, x: number, y: number, size: number): Cell {
  const startEl = cellButton(start)
  const a = cellButton([0, 0])?.getBoundingClientRect()
  const b = cellButton([0, 1])?.getBoundingClientRect()
  if (!startEl || !a || !b) return start
  const pitch = b.left - a.left
  const rect = startEl.getBoundingClientRect()
  const dx = x - (rect.left + rect.width / 2)
  const dy = y - (rect.top + rect.height / 2)
  const distance = Math.hypot(dx, dy)
  if (distance < pitch / 2) return start

  const k = Math.round(Math.atan2(dy, dx) / (Math.PI / 4))
  const dr = Math.round(Math.sin((k * Math.PI) / 4))
  const dc = Math.round(Math.cos((k * Math.PI) / 4))
  let steps = Math.round(distance / (pitch * (dr !== 0 && dc !== 0 ? Math.SQRT2 : 1)))
  const inGrid = (n: number) => {
    const r = start[0] + dr * n, c = start[1] + dc * n
    return r >= 0 && c >= 0 && r < size && c < size
  }
  while (steps > 0 && !inGrid(steps)) steps--
  return [start[0] + dr * steps, start[1] + dc * steps]
}

const BEST_TIMES_KEY = 'bombands_wordsearch_besttimes'
const DIFFICULTY_KEY = 'bombands_wordsearch_difficulty'

function readBestTimes(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(BEST_TIMES_KEY) ?? '{}')
  } catch {
    return {}
  }
}

/** Best times are kept per difficulty, separately for the daily and for practice. */
function bestTimeKey(mode: GameMode, difficulty: Difficulty, day: number): string {
  return mode === 'daily' ? `daily-${dailyDifficulty(day)}` : difficulty
}

function getBestTime(key: string): number | null {
  const times = readBestTimes()
  // Before the daily rotated, it was always Medium and its best was stored as 'daily'.
  return times[key] ?? (key === 'daily-medium' ? times.daily : undefined) ?? null
}

function maybeUpdateBestTime(key: string, seconds: number): number {
  const times = readBestTimes()
  const best = times[key] === undefined || seconds < times[key] ? seconds : times[key]
  times[key] = best
  try {
    localStorage.setItem(BEST_TIMES_KEY, JSON.stringify(times))
  } catch {
    // Not saved: private browsing or full storage.
  }
  return best
}

function loadDifficulty(): Difficulty {
  try {
    const saved = localStorage.getItem(DIFFICULTY_KEY)
    if (saved === 'easy' || saved === 'medium' || saved === 'hard') return saved
  } catch {
    // Fall through to the default.
  }
  return 'easy'
}

function packThemes(pack: PackId): Theme[] {
  if (pack === 'classic') return THEMES
  return PACKS[pack].categories.map((c) => ({ name: c.name, words: c.words.map((w) => w.word) }))
}

function randomPuzzle(difficulty: Difficulty, pack: PackId, exclude?: Puzzle): Puzzle {
  const themes = packThemes(pack).filter((t) => t.name !== exclude?.theme)
  const theme = themes[Math.floor(Math.random() * themes.length)]
  return generatePuzzle(Math.floor(Math.random() * 2 ** 31), difficulty, theme)
}

type DailySave = { words: string[]; cells: string[]; elapsed: number }

const isDailySave = (v: unknown): v is DailySave =>
  typeof v === 'object' && v !== null &&
  isStringArray((v as DailySave).words) && isStringArray((v as DailySave).cells) &&
  typeof (v as DailySave).elapsed === 'number'

const NO_PROGRESS: DailySave = { words: [], cells: [], elapsed: 0 }

/** Today's daily progress, so a refresh resumes the game. */
function savedDaily(day: number, puzzle: Puzzle): DailySave {
  const saved = loadDailyProgress('wordsearch', day, isDailySave)
  return saved && saved.words.every((w) => puzzle.words.includes(w)) ? saved : NO_PROGRESS
}

/**
 * The header, an empty grid and the instructions, in the static page until the
 * game loads. The daily's grid size depends on the weekday, so the empty grid
 * is Medium's size; on phones every size fills the width anyway.
 */
function WordSearchSkeleton() {
  return (
    <main className="flex justify-center p-2 sm:p-6">
      <div className="w-full max-w-3xl flex flex-col items-center gap-4 sm:gap-6 border-2 border-gray-900/10 dark:border-white/10 rounded-3xl bg-white/90 dark:bg-gray-900/90 p-3 sm:p-8 piece">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Word Search</h1>
          <StatsButton onClick={noop} />
        </div>
        <div className="flex gap-2 flex-wrap justify-center">
          <ModeToggle mode="daily" onChange={noop} />
        </div>
        <div className="flex flex-col items-center gap-1 text-sm text-gray-600 dark:text-gray-400">
          <p>🔥 Streak: …</p>
          <p>Theme: …</p>
          <p>⏱ 0:00</p>
        </div>
        <div
          className="w-full aspect-square rounded bg-gray-200/60 dark:bg-gray-800/60"
          style={{ maxWidth: `${DIFFICULTIES.medium.size * 44}px` }}
        />
        <p className="text-xs text-gray-600 dark:text-gray-400 text-center">
          Drag across a word, or tap its first and last letter. Keyboard: arrows, then Enter on the first and last letter.
        </p>
      </div>
    </main>
  )
}

export default function WordSearchPage() {
  return (
    <ClientOnly label="Word Search" fallback={<WordSearchSkeleton />}>
      <WordSearch />
    </ClientOnly>
  )
}

function WordSearch() {
  const day = useDailySeed()
  const [mode, setMode] = useState<GameMode>('daily')
  const [difficulty, setDifficulty] = useState<Difficulty>(loadDifficulty)
  const [pack, setPack] = useState<PackId>(loadPack)
  const [puzzle, setPuzzle] = useState<Puzzle>(() => dailyPuzzle(day))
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
  const { message: spoken, announce } = useAnnouncer()
  const [elapsed, setElapsed] = useState(initial.elapsed)
  const [bestTime, setBestTime] = useState<number | null>(() => getBestTime(bestTimeKey('daily', difficulty, day)))

  const level = mode === 'daily' ? dailyDifficulty(day) : difficulty
  const size = puzzle.size

  function startPuzzle(next: Puzzle, nextMode: GameMode, nextDifficulty: Difficulty, progress = NO_PROGRESS) {
    closeStats()
    setPuzzle(next)
    setBestTime(getBestTime(bestTimeKey(nextMode, nextDifficulty, day)))
    setStart(null)
    setDragEnd(null)
    setDragging(false)
    setFoundWords(new Set(progress.words))
    setFoundCells(new Set(progress.cells))
    setStatus(progress.words.length === next.words.length ? 'won' : 'playing')
    setElapsed(progress.elapsed)
    setCursor([0, 0])
  }

  function switchMode(next: GameMode) {
    if (next === mode) return
    setMode(next)
    if (next === 'daily') {
      // Daily comes back exactly as it was left.
      const daily = dailyPuzzle(day)
      startPuzzle(daily, next, difficulty, savedDaily(day, daily))
    } else {
      startPuzzle(randomPuzzle(difficulty, pack), next, difficulty)
    }
  }

  function chooseDifficulty(next: Difficulty) {
    setDifficulty(next)
    try {
      localStorage.setItem(DIFFICULTY_KEY, next)
    } catch {
      // Not remembered: private browsing.
    }
    startPuzzle(randomPuzzle(next, pack), mode, next)
  }

  function choosePack(next: PackId) {
    if (next === pack) return
    setPack(next)
    savePack(next)
    startPuzzle(randomPuzzle(difficulty, next), mode, difficulty)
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
      setStart(null)
      setDragEnd(null)
      if (from[0] === to[0] && from[1] === to[1]) return
      const line = getLine(from, to)
      const forward = line ? line.map(([r, c]) => puzzle.grid[r][c]).join('') : ''
      const backward = forward.split('').reverse().join('')
      const match = line && puzzle.words.find((w) => (w === forward || w === backward) && !foundWords.has(w))

      if (!match) {
        announce('That isn\'t one of the words.')
        setShakeCell(to)
        setTimeout(() => setShakeCell(null), 400)
        return
      }
      const nextFound = new Set(foundWords).add(match)
      announce(
        nextFound.size === puzzle.words.length
          ? `Found ${match}. All ${puzzle.words.length} words found in ${formatTime(elapsed)}!`
          : `Found ${match}. ${nextFound.size} of ${puzzle.words.length}.`
      )
      setFoundWords(nextFound)
      setFoundCells((prev) => {
        const next = new Set(prev)
        line.forEach((c) => next.add(cellKey(c)))
        return next
      })
      if (nextFound.size === puzzle.words.length) {
        setStatus('won')
        recordResult({
          game: 'wordsearch',
          mode,
          won: true,
          durationSeconds: elapsed,
          details: { theme: puzzle.theme, difficulty: level, pack: mode === 'daily' ? 'classic' : pack },
        })
        showStats(2000)
        setBestTime(maybeUpdateBestTime(bestTimeKey(mode, difficulty, day), elapsed))
        setConfettiId(Date.now())
      }
    },
    [puzzle, foundWords, mode, elapsed, showStats, level, difficulty, pack, announce, day]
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

  const onCellPointerDown = (e: React.PointerEvent<HTMLButtonElement>) =>
    handlePointerDown([Number(e.currentTarget.dataset.row), Number(e.currentTarget.dataset.col)])

  useEffect(() => {
    if (!dragging || !start) return

    function onMove(e: PointerEvent) {
      setDragEnd(snappedEnd(start!, e.clientX, e.clientY, size))
    }

    function onUp() {
      setDragging(false)
      // Lifting on the first letter keeps it selected, so the player can tap
      // the last letter next instead of dragging.
      if (dragEnd && (start![0] !== dragEnd[0] || start![1] !== dragEnd[1])) {
        evaluateSelection(start!, dragEnd)
      }
    }

    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
  }, [dragging, start, dragEnd, size, evaluateSelection])

  /** Arrow keys move around the grid; Enter or Space picks the first, then the last letter; Escape cancels. */
  function handleGridKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (status !== 'playing') return
    const moves: Record<string, Cell> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }
    const move = moves[e.key]
    if (move) {
      e.preventDefault()
      const next: Cell = [
        Math.min(size - 1, Math.max(0, cursor[0] + move[0])),
        Math.min(size - 1, Math.max(0, cursor[1] + move[1])),
      ]
      setCursor(next)
      if (start && getLine(start, next)) setDragEnd(next)
      cellButton(next)?.focus()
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

  const onDifficultyClick = (e: React.MouseEvent<HTMLButtonElement>) =>
    chooseDifficulty(e.currentTarget.dataset.difficulty as Difficulty)

  function shareText() {
    const label = `${mode === 'daily' ? 'Daily' : 'Practice'}, ${DIFFICULTIES[level].label}`
    return `BOMBANDS Word Search (${label}) — Found all ${puzzle.words.length} words in ${formatTime(elapsed)}! 🎉\nPlay: ${siteUrl('/games/wordsearch')}`
  }

  const trailCells = start && dragEnd ? getLine(start, dragEnd) : null
  const trailKeys = new Set((trailCells ?? []).map(cellKey))

  return (
    <main className="flex justify-center p-2 sm:p-6">
      <div className="w-full max-w-3xl flex flex-col items-center gap-4 sm:gap-6 border-2 border-gray-900/10 dark:border-white/10 rounded-3xl bg-white/90 dark:bg-gray-900/90 p-3 sm:p-8 piece">
        {confettiId !== null && <Confetti key={confettiId} />}

        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Word Search</h1>
          <StatsButton onClick={() => showStats()} />
        </div>

        <div className="flex gap-2 flex-wrap justify-center">
          <ModeToggle mode={mode} onChange={switchMode} />
          {mode === 'practice' && status === 'won' && (
            <button
              onClick={() => startPuzzle(randomPuzzle(difficulty, pack, puzzle), mode, difficulty)}
              className="px-4 py-2 rounded-xl font-semibold bg-blue-600 text-white transition hover:brightness-110 btn-piece"
            >
              New puzzle
            </button>
          )}
        </div>

        {mode === 'practice' && <PackToggle pack={pack} onChange={choosePack} />}

        {mode === 'practice' && (
          <div role="group" aria-label="Difficulty" className="flex gap-1 rounded-full border-2 border-gray-900/10 dark:border-white/10 bg-white/60 dark:bg-gray-900/60 p-1">
            {(Object.keys(DIFFICULTIES) as Difficulty[]).map((d) => (
              <button
                key={d}
                data-difficulty={d}
                onClick={onDifficultyClick}
                aria-pressed={difficulty === d}
                className={`px-3 py-1.5 rounded text-sm transition active:scale-95 ${
                  difficulty === d
                    ? 'bg-gray-900 text-white dark:bg-white dark:text-black font-semibold'
                    : 'text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800'
                }`}
              >
                {DIFFICULTIES[d].label} <span className="opacity-60 text-xs">{DIFFICULTIES[d].size}×{DIFFICULTIES[d].size}</span>
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-col items-center gap-1 text-sm text-gray-600 dark:text-gray-400">
          {mode === 'daily' && <p>🔥 Streak: {stats.currentStreak}</p>}
          <p>
            Theme: <span className="font-semibold text-gray-900 dark:text-white">{puzzle.theme}</span>
            {mode === 'daily' && (
              <span title="Easy Monday–Tuesday, Medium Wednesday–Friday, Hard at the weekend">
                {' '}· {DIFFICULTIES[level].label}
              </span>
            )}
          </p>
          <p>
            ⏱ {formatTime(elapsed)}
            {bestTime !== null && <span className="ml-2">🏆 Best: {formatTime(bestTime)}</span>}
          </p>
        </div>

        <div
          className="grid w-full select-none touch-none"
          role="group"
          aria-label="Word search grid. Arrow keys move; Enter or Space selects the first and last letter of a word."
          onKeyDown={handleGridKeyDown}
          style={{
            gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
            // As large as the screen allows, up to 44px squares (the usual touch-target size).
            maxWidth: `${size * 44}px`,
            gap: size >= 12 ? '2px' : '4px',
          }}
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
                  onPointerDown={onCellPointerDown}
                  onFocus={onCellFocus}
                  aria-label={`${letter}, row ${r + 1}, column ${c + 1}${isFound ? ', found' : ''}${isStart ? ', selected as first letter' : ''}`}
                  tabIndex={cursor[0] === r && cursor[1] === c ? 0 : -1}
                  disabled={status !== 'playing'}
                  style={{ fontSize: `clamp(0.7rem, ${60 / size}vw, 1.15rem)` }}
                  className={`aspect-square w-full flex items-center justify-center rounded font-bold uppercase border transition ${
                    isShaking ? 'shake' : ''
                  } ${
                    isFound
                      ? 'bg-green-700 text-white border-green-700'
                      : isStart || isTrail
                      ? 'bg-blue-600 text-white border-blue-500'
                      : 'bg-gray-200 dark:bg-gray-800 text-gray-900 dark:text-white border-gray-400 dark:border-gray-600 hover:brightness-110'
                  }`}
                >
                  {letter}
                </button>
              )
            })
          )}
        </div>

        <p className="text-xs text-gray-600 dark:text-gray-400 text-center">
          Drag across a word, or tap its first and last letter. Keyboard: arrows, then Enter on the first and last letter.
          {level === 'hard' && ' Hard: words can run backwards.'}
        </p>

        <p className="text-sm text-gray-600 dark:text-gray-400">
          Found {foundWords.size} of {puzzle.words.length}
        </p>
        <div className="flex flex-wrap gap-2 justify-center">
          {puzzle.words.map((word) => (
            <span
              key={word}
              className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${
                foundWords.has(word)
                  ? 'bg-green-700 text-white border-green-700 line-through'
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
        <LiveRegion message={spoken} />
        <ResultModal
          game="wordsearch"
          open={statsOpen}
          onClose={closeStats}
          outcome={
            status === 'won'
              ? { tone: 'win', title: 'All found! 🎉', message: `${puzzle.theme} (${DIFFICULTIES[level].label}) in ${formatTime(elapsed)}.` }
              : null
          }
          shareText={status === 'won' ? shareText : undefined}
          playAgain={
            status !== 'won'
              ? null
              : mode === 'practice'
                ? { label: 'New puzzle', onClick: () => startPuzzle(randomPuzzle(difficulty, pack, puzzle), mode, difficulty) }
                : { label: 'Play practice', onClick: () => switchMode('practice') }
          }
        />
      </div>
    </main>
  )
}
