'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { siteUrl } from '@/lib/basePath'
import ClientOnly, { noop } from '@/components/game/ClientOnly'
import Confetti from '@/components/game/Confetti'
import ModeToggle, { type GameMode } from '@/components/game/ModeToggle'
import ShareButton from '@/components/game/ShareButton'
import LiveRegion, { useAnnouncer } from '@/components/game/LiveRegion'
import ResultModal, { StatsButton, useResultModal } from '@/components/game/ResultModal'
import { recordResult, useGameStats } from '@/lib/stats'
import { useDailySeed } from '@/lib/game/useDailySeed'
import { isAllowedGuess } from '@/lib/wordle/allowed'
import { isStringArray, loadDailyProgress, saveDailyProgress } from '@/lib/game/dailyProgress'
import {
  MAX_GUESSES,
  WORD_LENGTH,
  dailyAnswer,
  evaluateGuess,
  hardModeError,
  randomAnswer,
  type LetterStatus,
} from '@/lib/wordle/rules'

const HARD_MODE_KEY = 'bombands_wordle_hard'

type Status = 'playing' | 'won' | 'lost'

function statusOf(guesses: readonly string[], target: string): Status {
  if (guesses.includes(target)) return 'won'
  return guesses.length >= MAX_GUESSES ? 'lost' : 'playing'
}

/** Today's daily guesses so far, so a refresh resumes the game. */
function savedDailyGuesses(day: number): string[] {
  return loadDailyProgress('wordle', day, isStringArray) ?? []
}

function loadHardMode(): boolean {
  try {
    return localStorage.getItem(HARD_MODE_KEY) === '1'
  } catch {
    return false
  }
}

const KEYBOARD_ROWS = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['enter', 'z', 'x', 'c', 'v', 'b', 'n', 'm', 'backspace'],
]

const COLORBLIND_KEY = 'bombands_wordle_colorblind'

type Palette = 'standard' | 'colorblind'

// Text colours chosen for contrast: dark letters on the light tiles, white on the dark ones.
// The colour-blind palette swaps green/yellow for orange/blue, which most colour-blind players can tell apart.
const TILE_COLORS: Record<Palette, Record<LetterStatus, string>> = {
  standard: {
    correct: 'bg-green-700 text-white border-green-700',
    present: 'bg-yellow-400 text-gray-900 border-yellow-400',
    absent: 'bg-gray-600 text-white border-gray-600',
    empty: 'bg-transparent border-gray-300',
  },
  colorblind: {
    correct: 'bg-orange-500 text-gray-900 border-orange-500',
    present: 'bg-sky-400 text-gray-900 border-sky-400',
    absent: 'bg-gray-600 text-white border-gray-600',
    empty: 'bg-transparent border-gray-300',
  },
}

const SHARE_EMOJI: Record<Palette, Record<LetterStatus, string>> = {
  standard: { correct: '🟩', present: '🟨', absent: '⬛', empty: '⬜' },
  colorblind: { correct: '🟧', present: '🟦', absent: '⬛', empty: '⬜' },
}

const SPOKEN: Record<LetterStatus, string> = {
  correct: 'correct',
  present: 'in the word, wrong spot',
  absent: 'not in the word',
  empty: 'empty',
}

/** "CRANE: C correct, R not in the word, …" for screen readers. */
function describeGuess(guess: string, target: string): string {
  const result = evaluateGuess(guess, target)
  return `${guess.toUpperCase()}: ${guess
    .split('')
    .map((letter, i) => `${letter.toUpperCase()} ${SPOKEN[result[i]]}`)
    .join(', ')}`
}

function loadColorblind(): boolean {
  try {
    return localStorage.getItem(COLORBLIND_KEY) === '1'
  } catch {
    return false
  }
}

function buildShareText(guesses: string[], target: string, mode: GameMode, hard: boolean, palette: Palette): string {
  const emojiMap = SHARE_EMOJI[palette]
  const grid = guesses
    .map((guess) =>
      evaluateGuess(guess, target)
        .map((s) => emojiMap[s])
        .join('')
    )
    .join('\n')

  const label = mode === 'daily' ? 'Daily' : 'Practice'
  return `BOMBANDS Wordle (${label}) ${guesses.length}/${MAX_GUESSES}${hard ? '*' : ''}\nPlay NOW: ${siteUrl('/games/wordle')}\n\n${grid}`
}

export default function WordlePage() {
  return (
    <ClientOnly label="Wordle" fallback={<WordleSkeleton />}>
      <Wordle />
    </ClientOnly>
  )
}

/** The empty board and keyboard, in the static page until the game loads. Same sizes as the game. */
function WordleSkeleton() {
  return (
    <main className="flex justify-center p-4 sm:p-6">
      <div className="w-full max-w-md flex flex-col items-center gap-4 sm:gap-6 border-2 border-gray-900/10 dark:border-white/10 rounded-3xl bg-white/90 dark:bg-gray-900/90 p-4 sm:p-8 piece">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Wordle</h1>
          <StatsButton onClick={noop} />
        </div>
        <div className="flex gap-2">
          <ModeToggle mode="daily" onChange={noop} />
        </div>
        <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
          <input type="checkbox" readOnly checked={false} className="accent-green-600 w-4 h-4" />
          Hard mode
        </label>
        <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 -mt-2 sm:-mt-4">
          <input type="checkbox" readOnly checked={false} className="accent-orange-500 w-4 h-4" />
          Colour-blind colours (orange and blue)
        </label>
        <div className="flex flex-col items-center gap-1 text-sm text-gray-600 dark:text-gray-400">
          <p>🔥 Streak: …</p>
          <p>Guess … of {MAX_GUESSES}</p>
        </div>
        <div className="flex flex-col gap-1">
          {Array.from({ length: MAX_GUESSES }, (_, row) => (
            <div key={row} className="flex gap-1">
              {Array.from({ length: WORD_LENGTH }, (_, col) => (
                <div key={col} className="w-10 h-10 sm:w-12 sm:h-12 border-2 border-gray-400 dark:border-gray-600" />
              ))}
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-1 mt-2 w-full">
          {KEYBOARD_ROWS.map((row, i) => (
            <div key={i} className="flex gap-1 justify-center">
              {row.map((key) => (
                <div
                  key={key}
                  className={`min-w-0 py-3 rounded text-xs sm:text-sm font-semibold uppercase text-center border border-gray-400 dark:border-gray-600 ${
                    key === 'enter' || key === 'backspace'
                      ? 'flex-[1.5] max-w-[4.25rem] text-[10px] sm:text-xs bg-gray-300 text-gray-900 dark:bg-gray-700 dark:text-white'
                      : 'flex-1 max-w-[2.75rem] bg-gray-200 text-gray-900 dark:bg-gray-800 dark:text-white'
                  }`}
                >
                  {key === 'backspace' ? '⌫' : key}
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </main>
  )
}

function Wordle() {
  const day = useDailySeed()

  // ── State ──────────────────────────────────────────────
  const [mode, setMode] = useState<GameMode>('daily')
  const [target, setTarget] = useState(() => dailyAnswer(day))
  const [guesses, setGuesses] = useState<string[]>(() => savedDailyGuesses(day))
  const [currentGuess, setCurrentGuess] = useState('')
  const [status, setStatus] = useState<Status>(() => statusOf(guesses, target))
  const [message, setMessage] = useState('')
  const [hardMode, setHardMode] = useState(loadHardMode)
  const [colorblind, setColorblind] = useState(loadColorblind)
  const palette: Palette = colorblind ? 'colorblind' : 'standard'
  const { message: spoken, announce } = useAnnouncer()
  const [shakeRow, setShakeRow] = useState(false)
  const stats = useGameStats('wordle')
  const { open: statsOpen, show: showStats, close: closeStats } = useResultModal()
  const [confettiId, setConfettiId] = useState<number | null>(null)

  const hiddenInputRef = useRef<HTMLInputElement>(null)
  // Hard mode can only change before the first guess of a game.
  const canToggleHard = guesses.length === 0 || status !== 'playing'

  // ── Effects ────────────────────────────────────────────
  useEffect(() => {
    if (mode === 'daily') saveDailyProgress('wordle', day, guesses)
  }, [mode, day, guesses])

  useEffect(() => {
    hiddenInputRef.current?.focus()
  }, [])

  // ── Game flow ──────────────────────────────────────────
  function resetBoard() {
    closeStats()
    setGuesses([])
    setCurrentGuess('')
    setStatus('playing')
    setMessage('')
  }

  function newPracticeWord(exclude?: string) {
    setTarget(randomAnswer(exclude))
    resetBoard()
  }

  function toggleColorblind() {
    const next = !colorblind
    setColorblind(next)
    try {
      localStorage.setItem(COLORBLIND_KEY, next ? '1' : '0')
    } catch {
      // Not remembered: private browsing.
    }
  }

  function toggleHardMode() {
    if (!canToggleHard) return
    const next = !hardMode
    setHardMode(next)
    try {
      localStorage.setItem(HARD_MODE_KEY, next ? '1' : '0')
    } catch {
      // Private browsing: the setting just won't be remembered.
    }
  }

  function switchMode(next: GameMode) {
    if (next === mode) return
    setMode(next)
    resetBoard()
    if (next === 'daily') {
      // Back to today's daily, exactly as it was left.
      const saved = savedDailyGuesses(day)
      setTarget(dailyAnswer(day))
      setGuesses(saved)
      setStatus(statusOf(saved, dailyAnswer(day)))
    } else {
      setTarget(randomAnswer())
    }
  }

  function finishGame(won: boolean, guessCount: number) {
    setStatus(won ? 'won' : 'lost')
    recordResult({ game: 'wordle', mode, won, guesses: guessCount, details: { hard: hardMode } })
    if (won) setConfettiId(Date.now())
    showStats(won ? 2000 : 1200)
  }

  // ── Helpers ────────────────────────────────────────────
  const submitGuess = useCallback(() => {
    if (status !== 'playing') return
    const reject = (reason: string) => {
      setMessage(reason)
      setShakeRow(true)
      setTimeout(() => setShakeRow(false), 500)
    }
    if (currentGuess.length !== WORD_LENGTH) return reject('Not enough letters')
    if (!isAllowedGuess(currentGuess)) return reject('Not in word list')
    const hardError = hardMode ? hardModeError(currentGuess, guesses, target) : null
    if (hardError) return reject(hardError)

    const newGuesses = [...guesses, currentGuess]
    setGuesses(newGuesses)
    setCurrentGuess('')
    setMessage('')
    const outcome =
      currentGuess === target
        ? ` You got it in ${newGuesses.length}!`
        : newGuesses.length === MAX_GUESSES
          ? ` Out of guesses. The word was ${target.toUpperCase()}.`
          : ` ${MAX_GUESSES - newGuesses.length} guesses left.`
    announce(describeGuess(currentGuess, target) + '.' + outcome)

    if (currentGuess === target) {
      finishGame(true, newGuesses.length)
    } else if (newGuesses.length === MAX_GUESSES) {
      finishGame(false, newGuesses.length)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- finishGame only reads `mode` and `hardMode`, listed here
  }, [currentGuess, guesses, target, status, hardMode, mode, announce])

  const handleKey = useCallback(
    (key: string) => {
      if (status !== 'playing') return
      if (key === 'enter') {
        submitGuess()
      } else if (key === 'backspace') {
        setCurrentGuess((g) => g.slice(0, -1))
      } else if (/^[a-z]$/.test(key) && currentGuess.length < WORD_LENGTH) {
        setCurrentGuess((g) => g + key)
        setMessage('')
      }
    },
    [currentGuess, status, submitGuess]
  )

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase()
      if (key === 'enter' || key === 'backspace' || /^[a-z]$/.test(key)) {
        handleKey(key)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleKey])

  const keyStatuses: Record<string, LetterStatus> = {}
  guesses.forEach((guess) => {
    const evalResult = evaluateGuess(guess, target)
    guess.split('').forEach((letter, i) => {
      const current = keyStatuses[letter]
      const next = evalResult[i]
      if (
        !current ||
        (current === 'absent' && next !== 'absent') ||
        (current === 'present' && next === 'correct')
      ) {
        keyStatuses[letter] = next
      }
    })
  })

  const statusColor = TILE_COLORS[palette]

  // ── Render ─────────────────────────────────────────────
  return (
    <main className="flex justify-center p-4 sm:p-6">
      <div className="w-full max-w-md flex flex-col items-center gap-4 sm:gap-6 border-2 border-gray-900/10 dark:border-white/10 rounded-3xl bg-white/90 dark:bg-gray-900/90 p-4 sm:p-8 piece">
        <input
          ref={hiddenInputRef}
          type="text"
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          aria-label="Type your guess"
          className="absolute opacity-0 w-0 h-0"
          onKeyDown={(e) => {
            e.preventDefault()
            e.stopPropagation()
            const key = e.key.toLowerCase()
            if (key === 'enter' || key === 'backspace' || /^[a-z]$/.test(key)) {
              handleKey(key)
            }
          }}
        />
        {confettiId !== null && <Confetti key={confettiId} />}

        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Wordle</h1>
          <StatsButton onClick={() => showStats()} />
        </div>

        <div className="flex gap-2">
          <ModeToggle mode={mode} onChange={switchMode} />
          {mode === 'practice' && status !== 'playing' && (
            <button
              onClick={() => newPracticeWord(target)}
              className="px-4 py-2 rounded-xl font-semibold bg-blue-600 text-white transition hover:brightness-110 btn-piece"
            >
              New word
            </button>
          )}
        </div>

        <label
          className={`flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 ${canToggleHard ? 'cursor-pointer' : 'opacity-60'}`}
          title={canToggleHard ? 'Revealed hints must be used in later guesses' : 'Hard mode can only change before your first guess'}
        >
          <input
            type="checkbox"
            checked={hardMode}
            disabled={!canToggleHard}
            onChange={toggleHardMode}
            className="accent-green-600 w-4 h-4"
          />
          Hard mode
          {!canToggleHard && <span className="text-xs">(locked until this game ends)</span>}
        </label>

        <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 cursor-pointer -mt-2 sm:-mt-4">
          <input
            type="checkbox"
            checked={colorblind}
            onChange={toggleColorblind}
            className="accent-orange-500 w-4 h-4"
          />
          Colour-blind colours (orange and blue)
        </label>

        <div className="flex flex-col items-center gap-1 text-sm text-gray-600 dark:text-gray-400">
          {mode === 'daily' && <p>🔥 Streak: {stats.currentStreak}</p>}
          <p>
            Guess {guesses.length + (status === 'playing' ? 1 : 0)} of {MAX_GUESSES}
          </p>
        </div>

        <div onClick={() => hiddenInputRef.current?.focus()} className="flex flex-col gap-1" role="group" aria-label="Guesses">
          {Array.from({ length: MAX_GUESSES }).map((_, row) => {
            const guess = guesses[row]
            const isCurrentRow = row === guesses.length
            const letters = guess
              ? guess.split('')
              : isCurrentRow
              ? currentGuess.padEnd(WORD_LENGTH).split('')
              : Array(WORD_LENGTH).fill('')
            const evalResult = guess ? evaluateGuess(guess, target) : null

            return (
              <div
                key={row}
                role="img"
                aria-label={
                  guess
                    ? `Guess ${row + 1}, ${describeGuess(guess, target)}`
                    : isCurrentRow && status === 'playing'
                      ? `Guess ${row + 1}, typing: ${currentGuess.toUpperCase() || 'empty'}`
                      : `Guess ${row + 1}, empty`
                }
                className={`flex gap-1 ${isCurrentRow && shakeRow ? 'shake' : ''}`}
              >
                {letters.map((letter, col) => (
                  <div
                    key={col}
                    style={evalResult ? { animationDelay: `${col * 150}ms` } : undefined}
                    className={`w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center border-2 text-lg sm:text-xl font-bold uppercase ${
                      evalResult
                        ? `${statusColor[evalResult[col]]} tile-flip`
                        : 'border-gray-400 dark:border-gray-600 text-gray-900 dark:text-white'
                    }`}
                  >
                    {letter.trim()}
                  </div>
                ))}
              </div>
            )
          })}
        </div>

        {message && <p role="alert" className="text-red-600 dark:text-red-400 text-sm">{message}</p>}
        {status === 'won' && (
          <p className="win-pop text-green-600 dark:text-green-400 font-bold text-lg">You got it! 🎉</p>
        )}
        {status === 'lost' && (
          <p className="win-pop text-red-600 dark:text-red-400 font-bold">
            Out of guesses — the word was {target.toUpperCase()}
          </p>
        )}

        {(status === 'won' || status === 'lost') && (
          <ShareButton getText={() => buildShareText(guesses, target, mode, hardMode, palette)} />
        )}

        <div className="flex flex-col gap-1 mt-2 w-full">
          {KEYBOARD_ROWS.map((row, i) => (
            <div key={i} className="flex gap-1 justify-center">
              {row.map((key) => (
                <button
                  key={key}
                  onClick={() => handleKey(key)}
                  aria-label={
                    key === 'backspace'
                      ? 'Delete letter'
                      : key === 'enter'
                        ? 'Enter guess'
                        : keyStatuses[key]
                          ? `${key.toUpperCase()}, ${SPOKEN[keyStatuses[key]]}`
                          : key.toUpperCase()
                  }
                  className={`min-w-0 py-3 rounded text-xs sm:text-sm font-semibold uppercase border border-gray-400 dark:border-gray-600 transition active:scale-90 hover:brightness-125 ${
                    key === 'enter' || key === 'backspace'
                      ? 'flex-[1.5] max-w-[4.25rem] text-[10px] sm:text-xs bg-gray-300 text-gray-900 dark:bg-gray-700 dark:text-white'
                      : `flex-1 max-w-[2.75rem] ${
                          keyStatuses[key] ? statusColor[keyStatuses[key]] : 'bg-gray-200 text-gray-900 dark:bg-gray-800 dark:text-white'
                        }`
                  }`}
                >
                  {key === 'backspace' ? '⌫' : key}
                </button>
              ))}
            </div>
          ))}
        </div>
        <LiveRegion message={spoken} />
        <ResultModal
          game="wordle"
          open={statsOpen}
          onClose={closeStats}
          outcome={
            status === 'won'
              ? { tone: 'win', title: 'You got it! 🎉', message: `Solved in ${guesses.length}/${MAX_GUESSES}.` }
              : status === 'lost'
                ? { tone: 'loss', title: 'Out of guesses', message: `The word was ${target.toUpperCase()}.` }
                : null
          }
          highlightGuess={status === 'won' ? guesses.length : null}
          shareText={status !== 'playing' ? () => buildShareText(guesses, target, mode, hardMode, palette) : undefined}
          playAgain={
            status === 'playing'
              ? null
              : mode === 'practice'
                ? { label: 'New word', onClick: () => newPracticeWord(target) }
                : { label: 'Play practice', onClick: () => switchMode('practice') }
          }
        />
      </div>
    </main>
  )
}