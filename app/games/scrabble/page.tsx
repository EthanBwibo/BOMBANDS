'use client'

import { useState, useCallback, useEffect } from 'react'
import { siteUrl } from '@/lib/basePath'
import ClientOnly, { noop } from '@/components/game/ClientOnly'
import Confetti from '@/components/game/Confetti'
import ShareButton from '@/components/game/ShareButton'
import LiveRegion, { useAnnouncer } from '@/components/game/LiveRegion'
import ResultModal, { StatsButton, useResultModal } from '@/components/game/ResultModal'
import { isRealWord } from '@/lib/game/dictionary'
import { recordResult } from '@/lib/stats'

const BOARD_SIZE = 11
const RACK_SIZE = 7
const CENTER = Math.floor(BOARD_SIZE / 2)

const LETTER_VALUES: Record<string, number> = {
  a: 1, b: 3, c: 3, d: 2, e: 1, f: 4, g: 2, h: 4, i: 1, j: 8, k: 5,
  l: 1, m: 3, n: 1, o: 1, p: 3, q: 10, r: 1, s: 1, t: 1, u: 1, v: 4,
  w: 4, x: 8, y: 4, z: 10,
}

const LETTER_POOL: string[] = (() => {
  const counts: Record<string, number> = {
    a: 9, b: 2, c: 2, d: 4, e: 12, f: 2, g: 3, h: 2, i: 9, j: 1, k: 1,
    l: 4, m: 2, n: 6, o: 8, p: 2, q: 1, r: 6, s: 4, t: 6, u: 4, v: 2,
    w: 2, x: 1, y: 2, z: 1,
  }
  const pool: string[] = []
  Object.entries(counts).forEach(([letter, count]) => {
    for (let i = 0; i < count; i++) pool.push(letter)
  })
  return pool
})()


function shuffleArray<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** A new round: a shuffled bag of all the tiles, with the first rack dealt from it. */
function dealRound(): { rack: string[]; bag: string[] } {
  const bag = shuffleArray(LETTER_POOL)
  return { rack: bag.slice(0, RACK_SIZE), bag: bag.slice(RACK_SIZE) }
}

type PlacedTile = { row: number; col: number; letter: string; rackIndex: number }
type Cell = [number, number]
type BonusType = 'TW' | 'DW' | 'TL' | 'DL'

const BONUS: Record<string, BonusType> = {}
;[[0, 0], [0, 10], [10, 0], [10, 10]].forEach(([r, c]) => (BONUS[`${r}-${c}`] = 'TW'))
;[
  [1, 1], [2, 2], [3, 3], [4, 4], [6, 6], [7, 7], [8, 8], [9, 9],
  [1, 9], [2, 8], [3, 7], [4, 6], [6, 4], [7, 3], [8, 2], [9, 1],
  [5, 5],
].forEach(([r, c]) => (BONUS[`${r}-${c}`] = 'DW'))
;[[0, 5], [5, 0], [5, 10], [10, 5]].forEach(([r, c]) => (BONUS[`${r}-${c}`] = 'TL'))
;[[2, 6], [6, 2], [2, 4], [4, 2], [6, 8], [8, 6], [4, 8], [8, 4]].forEach(
  ([r, c]) => (BONUS[`${r}-${c}`] = 'DL')
)

/** Points lost for each swap, however many tiles are traded. */
const SWAP_COST = 10

const BONUS_NAMES: Record<BonusType, string> = {
  TW: 'triple word', DW: 'double word', TL: 'triple letter', DL: 'double letter',
}

const BONUS_STYLES: Record<BonusType, string> = {
  TW: 'bg-red-200 dark:bg-red-900/40 text-red-800 dark:text-red-300',
  DW: 'bg-pink-200 dark:bg-pink-900/40 text-pink-800 dark:text-pink-300',
  TL: 'bg-blue-200 dark:bg-blue-900/40 text-blue-700 dark:text-blue-400',
  DL: 'bg-sky-100 dark:bg-sky-900/30 text-sky-700 dark:text-sky-400',
}

const BEST_SCORE_KEY = 'bombands_scrabble_bestscore'

function getBestScore(): number {
  if (typeof window === 'undefined') return 0
  return parseInt(localStorage.getItem(BEST_SCORE_KEY) || '0', 10)
}

function maybeUpdateBestScore(score: number): number {
  const best = Math.max(getBestScore(), score)
  localStorage.setItem(BEST_SCORE_KEY, best.toString())
  return best
}

export default function ScrabblePage() {
  return (
    <ClientOnly label="Scrabble" fallback={<ScrabbleSkeleton />}>
      <Scrabble />
    </ClientOnly>
  )
}

function ScrabbleHelp() {
  return (
    <p className="text-xs text-gray-600 dark:text-gray-400">
      Tap a tile, then a board square. Or click a square and type: Space turns across/down, Enter submits, Backspace takes back a tile. Stuck? 🔁 Swap trades rack tiles for new ones, for {SWAP_COST} points. Double-click a placed tile to undo just that one. Every word your tiles form (main + crossing) must be valid.
    </p>
  )
}

const SKELETON_BUTTON = 'px-4 py-2 rounded text-white font-semibold'

/** The empty board and rack, in the static page until the game loads. Same sizes as the game. */
function ScrabbleSkeleton() {
  return (
    <main className="flex justify-center p-4 sm:p-6">
      <div className="w-full max-w-2xl flex flex-col items-center gap-4 border-2 border-gray-900/10 dark:border-white/10 rounded-3xl bg-white/90 dark:bg-gray-900/90 p-4 sm:p-8 piece">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Scrabble</h1>
          <StatsButton onClick={noop} />
        </div>
        <div className="flex items-center gap-4 text-sm text-gray-600 dark:text-gray-400">
          <p>Score: <span className="font-bold text-gray-900 dark:text-white">0</span></p>
          <p>🏆 Best: …</p>
          <p>🎒 … left</p>
          <span className="px-3 py-1.5 rounded-xl font-semibold bg-blue-600 text-white text-xs btn-piece">New round</span>
        </div>
        <div className="grid gap-0.5" style={{ gridTemplateColumns: `repeat(${BOARD_SIZE}, minmax(0, 1fr))` }}>
          {Array.from({ length: BOARD_SIZE * BOARD_SIZE }, (_, i) => {
            const r = Math.floor(i / BOARD_SIZE)
            const c = i % BOARD_SIZE
            const bonus = BONUS[`${r}-${c}`]
            const isCenter = r === CENTER && c === CENTER
            return (
              <div
                key={i}
                className={`w-6 h-6 sm:w-7 sm:h-7 flex items-center justify-center text-[10px] sm:text-xs font-bold uppercase border ${
                  bonus
                    ? `${BONUS_STYLES[bonus]} border-gray-300 dark:border-gray-700`
                    : isCenter
                      ? 'bg-blue-100 dark:bg-blue-900/40 border-gray-300 dark:border-gray-700'
                      : 'bg-white dark:bg-gray-900 border-gray-300 dark:border-gray-700'
                }`}
              >
                {isCenter ? '★' : bonus ? <span className="text-[7px] sm:text-[8px]">{bonus}</span> : ''}
              </div>
            )
          })}
        </div>
        <div className="flex gap-2 flex-wrap justify-center">
          <span className={`${SKELETON_BUTTON} bg-green-600 opacity-40`}>Submit word</span>
          <span className={`${SKELETON_BUTTON} bg-gray-500 opacity-40`}>Recall all</span>
          <span className={`${SKELETON_BUTTON} bg-purple-600`}>🔀 Shuffle</span>
          <span className={`${SKELETON_BUTTON} bg-teal-700`}>
            🔁 Swap <span className="font-normal opacity-90">(−{SWAP_COST})</span>
          </span>
          <span className="px-4 py-2 rounded-xl bg-brand text-white font-semibold btn-piece">Share</span>
        </div>
        <div className="flex gap-1.5 flex-wrap justify-center mt-2">
          {Array.from({ length: RACK_SIZE }, (_, i) => (
            <div
              key={i}
              className="w-10 h-10 sm:w-12 sm:h-12 rounded-lg border-2 shadow-md bg-amber-100 dark:bg-amber-900/70 border-amber-400 dark:border-amber-700"
            />
          ))}
        </div>
        <ScrabbleHelp />
      </div>
    </main>
  )
}

function Scrabble() {
  const [deal] = useState(dealRound)
  const [rack, setRack] = useState<string[]>(deal.rack)
  // Tiles still to draw. The bag is finite, so a round ends when it and the rack are empty.
  const [bag, setBag] = useState<string[]>(deal.bag)
  const [board, setBoard] = useState<(PlacedTile | null)[][]>(() =>
    Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(null))
  )
  const [selectedRackIndex, setSelectedRackIndex] = useState<number | null>(null)
  // Rack tiles picked to swap back into the bag; null when not swapping.
  const [swapPicks, setSwapPicks] = useState<Set<number> | null>(null)
  const [totalScore, setTotalScore] = useState(0)
  const [pendingTiles, setPendingTiles] = useState<PlacedTile[]>([])
  const [message, setMessage] = useState('')
  const [isValidating, setIsValidating] = useState(false)
  const [bestScore, setBestScore] = useState(getBestScore)
  const [confettiId, setConfettiId] = useState<number | null>(null)
  // Score of the round that just ended, shown in the result modal.
  const [finishedScore, setFinishedScore] = useState<number | null>(null)
  const { open: statsOpen, show: showStats, close: closeStats } = useResultModal()
  const [lastWord, setLastWord] = useState<{ words: string[]; points: number } | null>(null)
  const { message: spoken, announce } = useAnnouncer()
  const usedRackIndices = new Set(pendingTiles.map((t) => t.rackIndex))
  // Keyboard cursor: typed letters go here, then it moves across or down.
  const [cursor, setCursor] = useState<Cell | null>(null)
  const [cursorDir, setCursorDir] = useState<'h' | 'v'>('h')

  const placeTile = useCallback(
    (row: number, col: number, rackIndex: number | null = selectedRackIndex) => {
      if (rackIndex === null) return
      if (board[row][col] !== null) return

      const letter = rack[rackIndex]
      const tile: PlacedTile = { row, col, letter, rackIndex }

      setBoard((prev) => {
        const next = prev.map((r) => [...r])
        next[row][col] = tile
        return next
      })
      setPendingTiles((prev) => [...prev, tile])
      setSelectedRackIndex(null)
      setMessage('')
    },
    [selectedRackIndex, rack, board]
  )

  /** Clicking a square places the selected rack tile, or else puts the keyboard cursor there. */
  function onSquareClick(row: number, col: number) {
    if (swapPicks) return
    if (selectedRackIndex !== null) {
      placeTile(row, col)
      return
    }
    if (board[row][col] !== null) return
    if (cursor && cursor[0] === row && cursor[1] === col) setCursorDir((d) => (d === 'h' ? 'v' : 'h'))
    else setCursor([row, col])
  }

  /** The next square after `from` in the cursor's direction, skipping tiles already on the board. */
  function stepCursor(from: Cell, filled: (r: number, c: number) => boolean): Cell {
    let [r, c] = from
    do {
      if (cursorDir === 'h') c++
      else r++
    } while (r < BOARD_SIZE && c < BOARD_SIZE && filled(r, c))
    return r < BOARD_SIZE && c < BOARD_SIZE ? [r, c] : from
  }

  /** Places `letter` from the rack at `at` (the cursor, or the centre if there is none yet). */
  function typeLetter(letter: string, at: Cell) {
    if (isValidating) return
    const [row, col] = at
    if (board[row][col] !== null) {
      setCursor(at)
      return
    }
    const rackIndex = rack.findIndex((l, i) => l === letter && !usedRackIndices.has(i))
    if (rackIndex === -1) {
      setMessage(`No ${letter.toUpperCase()} left on your rack`)
      return
    }
    placeTile(row, col, rackIndex)
    setCursor(stepCursor(at, (r, c) => (r === row && c === col) || board[r][c] !== null))
  }

  function backspace() {
    const last = pendingTiles[pendingTiles.length - 1]
    if (!last) return
    returnSingleTile(last.row, last.col)
    setCursor([last.row, last.col])
  }

  // Keyboard: letters place tiles at the cursor, arrows move it, Space turns it,
  // Enter submits, Backspace takes back the last tile, Escape hides the cursor.
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (statsOpen || swapPicks || e.ctrlKey || e.metaKey || e.altKey) return
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      const key = e.key
      const arrows: Record<string, [number, number, 'h' | 'v']> = {
        ArrowUp: [-1, 0, 'v'], ArrowDown: [1, 0, 'v'], ArrowLeft: [0, -1, 'h'], ArrowRight: [0, 1, 'h'],
      }
      if (arrows[key]) {
        e.preventDefault()
        const [dr, dc, dir] = arrows[key]
        setCursorDir(dir)
        setCursor((cur) => {
          if (!cur) return [CENTER, CENTER]
          return [Math.min(BOARD_SIZE - 1, Math.max(0, cur[0] + dr)), Math.min(BOARD_SIZE - 1, Math.max(0, cur[1] + dc))]
        })
      } else if (/^[a-zA-Z]$/.test(key)) {
        e.preventDefault()
        typeLetter(key.toLowerCase(), cursor ?? [CENTER, CENTER])
      } else if (key === 'Enter') {
        e.preventDefault()
        if (pendingTiles.length > 0 && !isValidating) submitWord()
      } else if (key === 'Backspace') {
        e.preventDefault()
        backspace()
      } else if (key === ' ' && cursor) {
        e.preventDefault()
        setCursorDir((d) => (d === 'h' ? 'v' : 'h'))
      } else if (key === 'Escape') {
        setCursor(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  function returnSingleTile(row: number, col: number) {
    const isPending = pendingTiles.some((t) => t.row === row && t.col === col)
    if (!isPending) return
    setBoard((prev) => {
      const next = prev.map((r) => [...r])
      next[row][col] = null
      return next
    })
    setPendingTiles((prev) => prev.filter((t) => !(t.row === row && t.col === col)))
    setMessage('')
  }

  function recallPendingTiles() {
    setBoard((prev) => {
      const next = prev.map((r) => [...r])
      pendingTiles.forEach((t) => {
        next[t.row][t.col] = null
      })
      return next
    })
    setPendingTiles([])
    setMessage('')
  }

  function startSwap() {
    if (pendingTiles.length > 0 || bag.length === 0) return
    setSelectedRackIndex(null)
    setCursor(null)
    setMessage('')
    setSwapPicks(new Set())
  }

  function toggleSwapPick(i: number) {
    setSwapPicks((prev) => {
      if (!prev) return prev
      const next = new Set(prev)
      if (next.has(i)) next.delete(i)
      else next.add(i)
      return next
    })
  }

  /** Puts the picked tiles back in the bag and draws the same number of new ones. */
  function confirmSwap() {
    if (!swapPicks || swapPicks.size === 0 || swapPicks.size > bag.length) return
    const returned = rack.filter((_, i) => swapPicks.has(i))
    const kept = rack.filter((_, i) => !swapPicks.has(i))
    const drawn = bag.slice(0, returned.length)
    setRack([...kept, ...drawn])
    setBag(shuffleArray([...bag.slice(returned.length), ...returned]))
    setSwapPicks(null)
    setLastWord(null)
    // A swap always costs points, even if that takes the score below zero.
    const newTotal = totalScore - SWAP_COST
    setTotalScore(newTotal)
    announce(
      `Swapped ${returned.length} ${returned.length === 1 ? 'tile' : 'tiles'} for ${SWAP_COST} points. Score ${newTotal}. New rack: ${[...kept, ...drawn]
        .map((t) => t.toUpperCase())
        .join(' ')}.`
    )
  }

  function shuffleRack() {
    if (pendingTiles.length > 0) return
    setRack((prev) => shuffleArray(prev))
  }

  function computeMainWord(): { cells: Cell[]; direction: 'h' | 'v' } | null {
    if (pendingTiles.length === 0) return null

    const rows = new Set(pendingTiles.map((t) => t.row))
    const cols = new Set(pendingTiles.map((t) => t.col))

    let direction: 'h' | 'v'
    if (pendingTiles.length > 1) {
      if (rows.size === 1) direction = 'h'
      else if (cols.size === 1) direction = 'v'
      else return null
    } else {
      const t = pendingTiles[0]
      const hasHorizNeighbor = board[t.row][t.col - 1] || board[t.row][t.col + 1]
      direction = hasHorizNeighbor ? 'h' : 'v'
    }

    if (direction === 'h') {
      const row = pendingTiles[0].row
      let minCol = Math.min(...pendingTiles.map((t) => t.col))
      let maxCol = Math.max(...pendingTiles.map((t) => t.col))
      while (minCol > 0 && board[row][minCol - 1]) minCol--
      while (maxCol < BOARD_SIZE - 1 && board[row][maxCol + 1]) maxCol++
      const cells: Cell[] = []
      for (let c = minCol; c <= maxCol; c++) {
        if (!board[row][c]) return null
        cells.push([row, c])
      }
      return { cells, direction }
    } else {
      const col = pendingTiles[0].col
      let minRow = Math.min(...pendingTiles.map((t) => t.row))
      let maxRow = Math.max(...pendingTiles.map((t) => t.row))
      while (minRow > 0 && board[minRow - 1][col]) minRow--
      while (maxRow < BOARD_SIZE - 1 && board[maxRow + 1][col]) maxRow++
      const cells: Cell[] = []
      for (let r = minRow; r <= maxRow; r++) {
        if (!board[r][col]) return null
        cells.push([r, col])
      }
      return { cells, direction }
    }
  }

  function getPerpendicularWords(mainDirection: 'h' | 'v'): Cell[][] {
    const perpWords: Cell[][] = []
    const perpIsVertical = mainDirection === 'h'

    pendingTiles.forEach(({ row, col }) => {
      if (perpIsVertical) {
        let minRow = row
        let maxRow = row
        while (minRow > 0 && board[minRow - 1][col]) minRow--
        while (maxRow < BOARD_SIZE - 1 && board[maxRow + 1][col]) maxRow++
        if (maxRow > minRow) {
          const cells: Cell[] = []
          for (let r = minRow; r <= maxRow; r++) cells.push([r, col])
          perpWords.push(cells)
        }
      } else {
        let minCol = col
        let maxCol = col
        while (minCol > 0 && board[row][minCol - 1]) minCol--
        while (maxCol < BOARD_SIZE - 1 && board[row][maxCol + 1]) maxCol++
        if (maxCol > minCol) {
          const cells: Cell[] = []
          for (let c = minCol; c <= maxCol; c++) cells.push([row, c])
          perpWords.push(cells)
        }
      }
    })

    return perpWords
  }

  function scoreWord(cells: Cell[]): number {
    let letterSum = 0
    let wordMultiplier = 1
    cells.forEach(([r, c]) => {
      const tile = board[r][c]!
      let val = LETTER_VALUES[tile.letter]
      const isPending = pendingTiles.some((p) => p.row === r && p.col === c)
      const bonus = BONUS[`${r}-${c}`]
      if (isPending && bonus) {
        if (bonus === 'DL') val *= 2
        if (bonus === 'TL') val *= 3
        if (bonus === 'DW') wordMultiplier *= 2
        if (bonus === 'TW') wordMultiplier *= 3
      }
      letterSum += val
    })
    return letterSum * wordMultiplier
  }

  async function submitWord() {
    if (pendingTiles.length === 0) {
      setMessage('Place some tiles first')
      return
    }

    const main = computeMainWord()
    if (!main || main.cells.length < 2) {
      setMessage('Tiles must form a word of at least 2 letters, no gaps')
      return
    }

    const isPending = (r: number, c: number) => pendingTiles.some((t) => t.row === r && t.col === c)
    const firstWord = board.every((row, r) => row.every((tile, c) => !tile || isPending(r, c)))
    if (firstWord && !isPending(CENTER, CENTER)) {
      setMessage('The first word must cover the ★ square')
      return
    }

    const perpWords = getPerpendicularWords(main.direction)
    if (!firstWord && perpWords.length === 0 && main.cells.every(([r, c]) => isPending(r, c))) {
      setMessage('New words must connect to tiles already on the board')
      return
    }
    const allWords = [main.cells, ...perpWords]
    const wordTexts = allWords.map((cells) => cells.map(([r, c]) => board[r][c]!.letter).join(''))

    setIsValidating(true)
    const results = await Promise.all(wordTexts.map((w) => isRealWord(w)))
    setIsValidating(false)

    const invalidIndex = results.findIndex((v) => !v)
    if (invalidIndex !== -1) {
      setMessage(`"${wordTexts[invalidIndex].toUpperCase()}" isn't a recognized word — the whole play is rejected. Adjust or recall.`)
      return
    }

    const roundScore = allWords.reduce((sum, cells) => sum + scoreWord(cells), 0)
    const newTotal = totalScore + roundScore
    setTotalScore(newTotal)
    setLastWord({ words: wordTexts.map((w) => w.toUpperCase()), points: roundScore })
    announce(`${wordTexts.map((w) => w.toUpperCase()).join(', ')} scored ${roundScore}. Total ${newTotal}.`)

    const remaining = rack.filter((_, i) => !usedRackIndices.has(i))
    const newTiles = bag.slice(0, pendingTiles.length)
    const nextRack = [...remaining, ...newTiles]
    setRack(nextRack)
    setBag(bag.slice(newTiles.length))

    setPendingTiles([])
    setMessage('')
    setBestScore(maybeUpdateBestScore(newTotal))

    setConfettiId(Date.now())
    // Every tile has been played: the round is over.
    if (nextRack.length === 0) endRound(newTotal)
  }

  /** Records the round's score and shows the result. */
  function endRound(score: number) {
    if (score <= 0) return
    recordResult({ game: 'scrabble', mode: 'practice', won: true, score })
    setFinishedScore(score)
    showStats(1500)
  }

  function newRound() {
    // Starting over mid-round still counts the round played so far. A round
    // that ended by using every tile was already recorded.
    if (rack.length > 0) endRound(totalScore)
    const next = dealRound()
    setBoard(Array.from({ length: BOARD_SIZE }, () => Array(BOARD_SIZE).fill(null)))
    setRack(next.rack)
    setBag(next.bag)
    setTotalScore(0)
    setPendingTiles([])
    setMessage('')
    setLastWord(null)
    setCursor(null)
    setSwapPicks(null)
  }

  function shareText() {
    const points = statsOpen && finishedScore !== null ? finishedScore : totalScore
    return `BOMBANDS Scrabble — Scored ${points} points! 🔤\nPlay: ${siteUrl('/games/scrabble')}`
  }

  return (
    <main className="flex justify-center p-4 sm:p-6">
      <div className="w-full max-w-2xl flex flex-col items-center gap-4 border-2 border-gray-900/10 dark:border-white/10 rounded-3xl bg-white/90 dark:bg-gray-900/90 p-4 sm:p-8 piece">
        {confettiId !== null && <Confetti key={confettiId} durationMs={4000} />}

        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Scrabble</h1>
          <StatsButton onClick={() => { setFinishedScore(null); showStats() }} />
        </div>

        <div className="flex items-center gap-4 text-sm text-gray-600 dark:text-gray-400">
          <p>Score: <span className="font-bold text-gray-900 dark:text-white">{totalScore}</span></p>
          <p>🏆 Best: {bestScore}</p>
          <p title="Tiles left to draw">🎒 {bag.length} left</p>
          <button
            onClick={newRound}
            className="px-3 py-1.5 rounded-xl font-semibold bg-blue-600 text-white text-xs transition hover:brightness-110 btn-piece"
          >
            New round
          </button>
        </div>

        {lastWord && (
          <p className="text-sm text-green-600 dark:text-green-400 font-medium text-center">
            Words: {lastWord.words.join(', ')} (+{lastWord.points})
          </p>
        )}

        <div
          className="grid gap-0.5 select-none"
          style={{ gridTemplateColumns: `repeat(${BOARD_SIZE}, minmax(0, 1fr))` }}
        >
          {board.flatMap((row, r) =>
            row.map((tile, c) => {
              const isCenter = r === CENTER && c === CENTER
              const isPending = pendingTiles.some((t) => t.row === r && t.col === c)
              const bonus = BONUS[`${r}-${c}`]
              const isCursor = cursor !== null && cursor[0] === r && cursor[1] === c
              return (
                <button
                  key={`${r}-${c}`}
                  onClick={() => onSquareClick(r, c)}
                  aria-label={`${
                    tile
                      ? `${tile.letter.toUpperCase()} ${LETTER_VALUES[tile.letter]}, ${LETTER_VALUES[tile.letter] === 1 ? 'point' : 'points'}${isPending ? ', just placed' : ''}`
                      : bonus
                        ? `${bonus}, ${BONUS_NAMES[bonus]}`
                        : isCenter
                          ? 'Centre star'
                          : 'Empty'
                  }, row ${r + 1}, column ${c + 1}${isCursor ? `. Cursor, typing ${cursorDir === 'h' ? 'across' : 'down'}` : ''}`}
                  onDoubleClick={() => returnSingleTile(r, c)}
                  title={isPending ? 'Double-click to return to rack' : undefined}
                  className={`w-6 h-6 sm:w-7 sm:h-7 flex items-center justify-center relative text-[10px] sm:text-xs font-bold uppercase border transition ${
                    isCursor ? 'ring-2 ring-inset ring-blue-500 z-10' : ''
                  } ${
                    tile
                      ? isPending
                        ? 'bg-amber-400 border-amber-500 text-amber-950 cursor-pointer'
                        : 'bg-amber-100 dark:bg-amber-900/60 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200'
                      : bonus
                      ? `${BONUS_STYLES[bonus]} border-gray-300 dark:border-gray-700 hover:brightness-95`
                      : isCenter
                      ? 'bg-blue-100 dark:bg-blue-900/40 border-gray-300 dark:border-gray-700 hover:brightness-110'
                      : 'bg-white dark:bg-gray-900 border-gray-300 dark:border-gray-700 hover:brightness-95 dark:hover:brightness-125'
                  }`}
                >
                  {tile ? (
                    <>
                      {tile.letter}
                      <span className="absolute bottom-0 right-0.5 text-[6px] sm:text-[7px] font-normal">
                        {LETTER_VALUES[tile.letter]}
                      </span>
                    </>
                  ) : isCursor ? (
                    <span className="text-blue-500" aria-hidden="true">{cursorDir === 'h' ? '→' : '↓'}</span>
                  ) : isCenter ? (
                    '★'
                  ) : bonus ? (
                    <span className="text-[7px] sm:text-[8px]">{bonus}</span>
                  ) : (
                    ''
                  )}
                </button>
              )
            })
          )}
        </div>

        {message && <p role="alert" className="text-red-600 dark:text-red-400 text-sm text-center max-w-sm">{message}</p>}
        {isValidating && <p className="text-gray-500 dark:text-gray-400 text-sm">Checking words...</p>}

        <div className="flex gap-2 flex-wrap justify-center">
          <button
            onClick={submitWord}
            disabled={pendingTiles.length === 0 || isValidating}
            className="px-4 py-2 rounded-xl bg-green-600 text-white font-semibold transition hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed btn-piece"
          >
            Submit word
          </button>
          <button
            onClick={recallPendingTiles}
            disabled={pendingTiles.length === 0}
            className="px-4 py-2 rounded-xl bg-gray-500 text-white font-semibold transition hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed btn-piece"
          >
            Recall all
          </button>
          <button
            onClick={shuffleRack}
            disabled={pendingTiles.length > 0}
            title={pendingTiles.length > 0 ? 'Recall placed tiles first' : 'Shuffle rack'}
            className="px-4 py-2 rounded-xl bg-purple-600 text-white font-semibold transition hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed btn-piece"
          >
            🔀 Shuffle
          </button>
          <button
            onClick={startSwap}
            disabled={pendingTiles.length > 0 || bag.length === 0 || swapPicks !== null}
            title={
              pendingTiles.length > 0
                ? 'Recall placed tiles first'
                : bag.length === 0
                  ? 'The bag is empty'
                  : `Swap tiles from your rack for new ones from the bag, for ${SWAP_COST} points`
            }
            className="px-4 py-2 rounded-xl bg-teal-700 text-white font-semibold transition hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed btn-piece"
          >
            🔁 Swap <span className="font-normal opacity-90">(−{SWAP_COST})</span>
          </button>
          <ShareButton getText={shareText} label="Share" />
        </div>

        {swapPicks && (
          <div role="status" className="flex flex-wrap items-center justify-center gap-2 text-sm text-gray-700 dark:text-gray-300">
            <span>
              Tap the tiles to swap ({swapPicks.size} picked
              {swapPicks.size > bag.length ? `, only ${bag.length} in the bag` : ''})
            </span>
            <button
              onClick={confirmSwap}
              disabled={swapPicks.size === 0 || swapPicks.size > bag.length}
              className="px-3 py-1.5 rounded-xl bg-teal-700 text-white font-semibold transition hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed btn-piece"
            >
              {swapPicks.size > 0 ? `Swap ${swapPicks.size} for −${SWAP_COST} points` : 'Swap'}
            </button>
            <button
              onClick={() => setSwapPicks(null)}
              className="px-3 py-1.5 rounded-full border-2 font-semibold border-gray-400 dark:border-gray-600 transition active:scale-95"
            >
              Cancel
            </button>
          </div>
        )}

        <div className="flex gap-1.5 flex-wrap justify-center mt-2">
          {rack.map((letter, i) => {
            const isUsed = usedRackIndices.has(i)
            const isPicked = swapPicks?.has(i) ?? false
            return (
              <button
                key={i}
                onClick={() => {
                  if (isUsed) return
                  if (swapPicks) toggleSwapPick(i)
                  else setSelectedRackIndex(selectedRackIndex === i ? null : i)
                }}
                aria-pressed={swapPicks ? isPicked : undefined}
                disabled={isUsed}
                className={`relative w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center rounded-lg text-lg sm:text-xl font-bold uppercase border-2 shadow-md transition active:scale-90 ${
                  isUsed
                    ? 'bg-gray-200 dark:bg-gray-800 border-gray-300 dark:border-gray-700 text-gray-600 dark:text-gray-400 opacity-40 cursor-not-allowed'
                    : isPicked
                    ? 'bg-teal-700 border-teal-900 text-white -translate-y-1'
                    : selectedRackIndex === i
                    ? 'bg-blue-400 border-blue-600 text-white scale-110'
                    : 'bg-amber-100 dark:bg-amber-900/70 border-amber-400 dark:border-amber-700 text-amber-900 dark:text-amber-200 hover:brightness-105'
                }`}
              >
                {letter}
                <span className="absolute bottom-0.5 right-1 text-[9px] font-normal">
                  {LETTER_VALUES[letter]}
                </span>
              </button>
            )
          })}
        </div>
        <ScrabbleHelp />
        <LiveRegion message={spoken} />
        <ResultModal
          game="scrabble"
          open={statsOpen}
          onClose={closeStats}
          outcome={finishedScore !== null ? { tone: 'neutral', title: `Round over: ${finishedScore} points` } : null}
          shareText={finishedScore !== null ? shareText : undefined}
        />
      </div>
    </main>
  )
}