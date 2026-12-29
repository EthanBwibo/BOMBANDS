'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { siteUrl } from '@/lib/basePath'
import ClientOnly from '@/components/game/ClientOnly'
import Confetti from '@/components/game/Confetti'
import ModeToggle, { type GameMode } from '@/components/game/ModeToggle'
import ShareButton from '@/components/game/ShareButton'
import { isRealWord } from '@/lib/game/dictionary'
import ResultModal, { StatsButton, useResultModal } from '@/components/game/ResultModal'
import { recordResult, useGameStats } from '@/lib/stats'
import { useDailySeed } from '@/lib/game/useDailySeed'

const WORD_LENGTH = 5
const MAX_GUESSES = 6

// Used for the Daily word (deterministic by date) and as an offline fallback for Practice
const WORDS = [
  'apple', 'brave', 'crane', 'delta', 'eagle', 'flame', 'grape', 'house',
  'input', 'joker', 'knock', 'lemon', 'mango', 'noise', 'ocean', 'piano',
  'query', 'river', 'stone', 'table', 'unite', 'vivid', 'water', 'xenon',
  'youth', 'zebra', 'chair', 'dance', 'earth', 'fruit',
]

type LetterStatus = 'correct' | 'present' | 'absent' | 'empty'

function evaluateGuess(guess: string, target: string): LetterStatus[] {
  const result: LetterStatus[] = Array(WORD_LENGTH).fill('absent')
  const targetLetters = target.split('')
  const guessLetters = guess.split('')
  const letterCounts: Record<string, number> = {}

  targetLetters.forEach((l) => {
    letterCounts[l] = (letterCounts[l] || 0) + 1
  })

  guessLetters.forEach((letter, i) => {
    if (letter === targetLetters[i]) {
      result[i] = 'correct'
      letterCounts[letter]--
    }
  })

  guessLetters.forEach((letter, i) => {
    if (result[i] === 'correct') return
    if (letterCounts[letter] > 0) {
      result[i] = 'present'
      letterCounts[letter]--
    }
  })

  return result
}

function getDailyWord(day: number): string {
  return WORDS[day % WORDS.length]
}

function getRandomWord(exclude?: string): string {
  let word = WORDS[Math.floor(Math.random() * WORDS.length)]
  while (word === exclude) {
    word = WORDS[Math.floor(Math.random() * WORDS.length)]
  }
  return word
}

async function fetchRandomPracticeWord(exclude?: string): Promise<string> {
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      const res = await fetch('https://random-word-api.herokuapp.com/word?length=5')
      const data = await res.json()
      const word = (data[0] || '').toLowerCase()

      if (word.length === 5 && /^[a-z]+$/.test(word) && word !== exclude) {
        const check = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${word}`)
        if (check.status === 200) return word
      }
    } catch {
      // network hiccup — just retry
    }
  }
  return getRandomWord(exclude)
}

const KEYBOARD_ROWS = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['enter', 'z', 'x', 'c', 'v', 'b', 'n', 'm', 'backspace'],
]

function buildShareText(guesses: string[], target: string, mode: GameMode): string {
  const emojiMap: Record<LetterStatus, string> = {
    correct: '🟩',
    present: '🟨',
    absent: '⬛',
    empty: '⬜',
  }
  const grid = guesses
    .map((guess) =>
      evaluateGuess(guess, target)
        .map((s) => emojiMap[s])
        .join('')
    )
    .join('\n')

  const label = mode === 'daily' ? 'Daily' : 'Practice'
  return `BOMBANDS Wordle (${label}) ${guesses.length}/${MAX_GUESSES}\nPlay NOW: ${siteUrl('/games/wordle')}\n\n${grid}`
}

export default function WordlePage() {
  return (
    <ClientOnly>
      <Wordle />
    </ClientOnly>
  )
}

function Wordle() {
  const day = useDailySeed()

  // ── State ──────────────────────────────────────────────
  const [mode, setMode] = useState<GameMode>('daily')
  const [target, setTarget] = useState(() => getDailyWord(day))
  const [guesses, setGuesses] = useState<string[]>([])
  const [currentGuess, setCurrentGuess] = useState('')
  const [status, setStatus] = useState<'playing' | 'won' | 'lost'>('playing')
  const [message, setMessage] = useState('')
  const [isValidating, setIsValidating] = useState(false)
  const [isLoadingWord, setIsLoadingWord] = useState(false)
  const [shakeRow, setShakeRow] = useState(false)
  const stats = useGameStats('wordle')
  const { open: statsOpen, show: showStats, close: closeStats } = useResultModal()
  const [confettiId, setConfettiId] = useState<number | null>(null)

  const hiddenInputRef = useRef<HTMLInputElement>(null)
  // Ignores a practice word that arrives after the player has moved on.
  const wordRequest = useRef(0)

  // ── Effects ────────────────────────────────────────────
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

  async function loadPracticeWord(exclude?: string) {
    const request = ++wordRequest.current
    setIsLoadingWord(true)
    const word = await fetchRandomPracticeWord(exclude)
    if (request !== wordRequest.current) return
    setTarget(word)
    resetBoard()
    setIsLoadingWord(false)
  }

  function switchMode(next: GameMode) {
    if (next === mode) return
    setMode(next)
    resetBoard()
    if (next === 'daily') {
      wordRequest.current++
      setIsLoadingWord(false)
      setTarget(getDailyWord(day))
    } else {
      loadPracticeWord()
    }
  }

  function finishGame(won: boolean, guessCount: number) {
    setStatus(won ? 'won' : 'lost')
    recordResult({ game: 'wordle', mode, won, guesses: guessCount })
    if (won) setConfettiId(Date.now())
    showStats(won ? 2000 : 1200)
  }

  // ── Helpers ────────────────────────────────────────────
  const submitGuess = useCallback(async () => {
    if (status !== 'playing' || isValidating || isLoadingWord) return
    if (currentGuess.length !== WORD_LENGTH) {
      setMessage('Not enough letters')
      setShakeRow(true)
      setTimeout(() => setShakeRow(false), 500)
      return
    }

    setIsValidating(true)
    const valid = await isRealWord(currentGuess)
    setIsValidating(false)

    if (!valid) {
      setMessage('Not a real word')
      setShakeRow(true)
      setTimeout(() => setShakeRow(false), 500)
      return
    }

    const newGuesses = [...guesses, currentGuess]
    setGuesses(newGuesses)
    setCurrentGuess('')
    setMessage('')

    if (currentGuess === target) {
      finishGame(true, newGuesses.length)
    } else if (newGuesses.length === MAX_GUESSES) {
      finishGame(false, newGuesses.length)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- finishGame only reads `mode`, listed here
  }, [currentGuess, guesses, target, status, isValidating, isLoadingWord, mode])

  const handleKey = useCallback(
    (key: string) => {
      if (status !== 'playing' || isValidating || isLoadingWord) return
      if (key === 'enter') {
        submitGuess()
      } else if (key === 'backspace') {
        setCurrentGuess((g) => g.slice(0, -1))
      } else if (/^[a-z]$/.test(key) && currentGuess.length < WORD_LENGTH) {
        setCurrentGuess((g) => g + key)
        setMessage('')
      }
    },
    [currentGuess, status, submitGuess, isValidating, isLoadingWord]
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

  const statusColor: Record<LetterStatus, string> = {
    correct: 'bg-green-500 text-white border-green-500',
    present: 'bg-yellow-500 text-white border-yellow-500',
    absent: 'bg-gray-600 text-white border-gray-600',
    empty: 'bg-transparent border-gray-300',
  }

  // ── Render ─────────────────────────────────────────────
  return (
    <main className="flex justify-center p-4 sm:p-6">
      <div className="w-full max-w-md flex flex-col items-center gap-4 sm:gap-6 border border-gray-200 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-black/40 p-4 sm:p-8 shadow-lg">
        <input
          ref={hiddenInputRef}
          type="text"
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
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
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Wordle</h1>
          <StatsButton onClick={() => showStats()} />
        </div>

        <div className="flex gap-2">
          <ModeToggle mode={mode} onChange={switchMode} />
          {mode === 'practice' && status !== 'playing' && (
            <button
              onClick={() => loadPracticeWord(target)}
              className="px-4 py-2 rounded bg-blue-500 text-white transition active:scale-95 hover:brightness-110"
              disabled={isLoadingWord}
            >
              New word
            </button>
          )}
        </div>

        <div className="flex flex-col items-center gap-1 text-sm text-gray-600 dark:text-gray-400">
          {mode === 'daily' && <p>🔥 Streak: {stats.currentStreak}</p>}
          <p>
            Guess {guesses.length + (status === 'playing' ? 1 : 0)} of {MAX_GUESSES}
          </p>
        </div>

        <div onClick={() => hiddenInputRef.current?.focus()} className="flex flex-col gap-1">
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
                className={`flex gap-1 ${isCurrentRow && shakeRow ? 'shake' : ''}`}
              >
                {letters.map((letter, col) => (
                  <div
                    key={col}
                    style={evalResult ? { animationDelay: `${col * 150}ms` } : undefined}
                    className={`w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center border-2 text-lg sm:text-xl font-bold uppercase text-gray-900 dark:text-white ${
                      evalResult ? `${statusColor[evalResult[col]]} tile-flip` : 'border-gray-400 dark:border-gray-600'
                    }`}
                  >
                    {letter.trim()}
                  </div>
                ))}
              </div>
            )
          })}
        </div>

        {isLoadingWord && <p className="text-gray-600 dark:text-gray-400 text-sm">Loading new word...</p>}
        {isValidating && <p className="text-gray-600 dark:text-gray-400 text-sm">Checking word...</p>}
        {message && <p className="text-red-500 text-sm">{message}</p>}
        {status === 'won' && (
          <p className="win-pop text-green-600 dark:text-green-400 font-bold text-lg">You got it! 🎉</p>
        )}
        {status === 'lost' && (
          <p className="win-pop text-red-600 dark:text-red-400 font-bold">
            Out of guesses — the word was {target.toUpperCase()}
          </p>
        )}

        {(status === 'won' || status === 'lost') && (
          <ShareButton getText={() => buildShareText(guesses, target, mode)} />
        )}

        <div className="flex flex-col gap-1 mt-2 w-full">
          {KEYBOARD_ROWS.map((row, i) => (
            <div key={i} className="flex gap-1 justify-center">
              {row.map((key) => (
                <button
                  key={key}
                  onClick={() => handleKey(key)}
                  className={`px-1.5 sm:px-2 py-2.5 sm:py-3 rounded text-[10px] sm:text-xs font-semibold uppercase border border-gray-400 dark:border-gray-600 transition active:scale-90 hover:brightness-125 ${
                    key === 'enter' || key === 'backspace'
                      ? 'px-2.5 sm:px-3 bg-gray-300 text-gray-900 dark:bg-gray-700 dark:text-white'
                      : keyStatuses[key]
                      ? statusColor[keyStatuses[key]]
                      : 'bg-gray-200 text-gray-900 dark:bg-gray-800 dark:text-white'
                  }`}
                >
                  {key === 'backspace' ? '⌫' : key}
                </button>
              ))}
            </div>
          ))}
        </div>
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
          shareText={status !== 'playing' ? () => buildShareText(guesses, target, mode) : undefined}
          playAgain={
            status === 'playing'
              ? null
              : mode === 'practice'
                ? { label: 'New word', onClick: () => loadPracticeWord(target) }
                : { label: 'Play practice', onClick: () => switchMode('practice') }
          }
        />
      </div>
    </main>
  )
}