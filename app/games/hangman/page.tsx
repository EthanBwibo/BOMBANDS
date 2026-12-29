'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import { siteUrl } from '@/lib/basePath'
import ClientOnly, { noop } from '@/components/game/ClientOnly'
import Confetti from '@/components/game/Confetti'
import ModeToggle, { type GameMode } from '@/components/game/ModeToggle'
import ShareButton from '@/components/game/ShareButton'
import LiveRegion, { useAnnouncer } from '@/components/game/LiveRegion'
import PackToggle from '@/components/game/PackToggle'
import { PACKS, loadPack, savePack, type PackId } from '@/lib/wordpacks'
import ResultModal, { StatsButton, useResultModal } from '@/components/game/ResultModal'
import { recordResult, useGameStats } from '@/lib/stats'
import { useDailySeed } from '@/lib/game/useDailySeed'
import { isStringArray, loadDailyProgress, saveDailyProgress } from '@/lib/game/dailyProgress'

const MAX_WRONG = 6

type Entry = { word: string; category: string; clue?: string }

const WORDS: Entry[] = [
  { word: 'react', category: 'Tech' },
  { word: 'server', category: 'Tech' },
  { word: 'client', category: 'Tech' },
  { word: 'javascript', category: 'Tech' },
  { word: 'component', category: 'Tech' },
  { word: 'render', category: 'Tech' },
  { word: 'hooks', category: 'Tech' },
  { word: 'keyboard', category: 'Tech' },
  { word: 'network', category: 'Tech' },
  { word: 'deploy', category: 'Tech' },
  { word: 'branch', category: 'BOMBANDS' },
  { word: 'commit', category: 'BOMBANDS' },
  { word: 'github', category: 'BOMBANDS' },
  { word: 'puzzle', category: 'BOMBANDS' },
  { word: 'wordle', category: 'BOMBANDS' },
  { word: 'sudoku', category: 'BOMBANDS' },
  { word: 'crossword', category: 'BOMBANDS' },
  { word: 'scrabble', category: 'BOMBANDS' },
  { word: 'stateful', category: 'Tech' },
  { word: 'streak', category: 'BOMBANDS' },
]

const KEYBOARD_ROWS = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm'],
]

type Status = 'playing' | 'won' | 'lost'
type DailySave = { letters: string[]; hints: number }

const isDailySave = (v: unknown): v is DailySave =>
  typeof v === 'object' && v !== null &&
  isStringArray((v as DailySave).letters) && typeof (v as DailySave).hints === 'number'

function statusOf(target: string, letters: Set<string>, hints: number): Status {
  if (target.split('').every((l) => letters.has(l))) return 'won'
  const wrong = [...letters].filter((l) => !target.includes(l)).length
  return wrong + hints >= MAX_WRONG ? 'lost' : 'playing'
}

/** Today's daily progress, so a refresh resumes the game. */
function savedDaily(day: number): { letters: Set<string>; hints: number } {
  const saved = loadDailyProgress('hangman', day, isDailySave)
  return { letters: new Set(saved?.letters ?? []), hints: saved?.hints ?? 0 }
}

function getDailyEntry(day: number) {
  return WORDS[day % WORDS.length]
}

/** Practice words for a pack (Classic is this game's own list). */
function packEntries(pack: PackId): Entry[] {
  if (pack === 'classic') return WORDS
  return PACKS[pack].categories.flatMap((c) =>
    c.words.map((w) => ({ word: w.word.toLowerCase(), category: c.name, clue: w.clue }))
  )
}

function getRandomEntry(pack: PackId, exclude?: string): Entry {
  const pool = packEntries(pack).filter((e) => e.word !== exclude)
  return pool[Math.floor(Math.random() * pool.length)]
}

const LOSS_EMOJIS = ['💀', '⚰️', '🪦']

function Gallows({ wrongCount, dead }: { wrongCount: number; dead: boolean }) {
  return (
    <svg width="160" height="180" viewBox="0 0 200 220" aria-hidden="true">
      <line x1="20" y1="210" x2="120" y2="210" stroke="#6b7280" strokeWidth="4" />
      <line x1="50" y1="210" x2="50" y2="20" stroke="#6b7280" strokeWidth="4" />
      <line x1="50" y1="20" x2="140" y2="20" stroke="#6b7280" strokeWidth="4" />
      <line x1="140" y1="20" x2="140" y2="45" stroke="#6b7280" strokeWidth="4" />

      {wrongCount >= 1 && <circle cx="140" cy="65" r="20" fill="none" stroke="#ef4444" strokeWidth="4" />}
      {wrongCount >= 1 && dead && (
        <>
          <line x1="130" y1="58" x2="138" y2="66" stroke="#ef4444" strokeWidth="2.5" />
          <line x1="138" y1="58" x2="130" y2="66" stroke="#ef4444" strokeWidth="2.5" />
          <line x1="142" y1="58" x2="150" y2="66" stroke="#ef4444" strokeWidth="2.5" />
          <line x1="150" y1="58" x2="142" y2="66" stroke="#ef4444" strokeWidth="2.5" />
        </>
      )}
      {wrongCount >= 2 && <line x1="140" y1="85" x2="140" y2="140" stroke="#ef4444" strokeWidth="4" />}
      {wrongCount >= 3 && <line x1="140" y1="100" x2="115" y2="125" stroke="#ef4444" strokeWidth="4" />}
      {wrongCount >= 4 && <line x1="140" y1="100" x2="165" y2="125" stroke="#ef4444" strokeWidth="4" />}
      {wrongCount >= 5 && <line x1="140" y1="140" x2="118" y2="175" stroke="#ef4444" strokeWidth="4" />}
      {wrongCount >= 6 && <line x1="140" y1="140" x2="162" y2="175" stroke="#ef4444" strokeWidth="4" />}
    </svg>
  )
}

export default function HangmanPage() {
  return (
    <ClientOnly label="Hangman" fallback={<HangmanSkeleton />}>
      <Hangman />
    </ClientOnly>
  )
}

/** The empty gallows and keyboard, in the static page until the game loads. Same sizes as the game. */
function HangmanSkeleton() {
  return (
    <main className="flex justify-center p-4 sm:p-6">
      <div className="w-full max-w-lg flex flex-col items-center gap-4 sm:gap-6 border-2 border-gray-900/10 dark:border-white/10 rounded-3xl bg-white/90 dark:bg-gray-900/90 p-4 sm:p-8 piece">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Hangman</h1>
          <StatsButton onClick={noop} />
        </div>
        <div className="flex gap-2 flex-wrap justify-center">
          <ModeToggle mode="daily" onChange={noop} />
          <button className="px-4 py-2 rounded-xl font-semibold bg-amber-400 text-gray-900 btn-piece">💡 Hint</button>
        </div>
        <div className="flex flex-col items-center gap-1 text-sm text-gray-600 dark:text-gray-400">
          <p>🔥 Streak: …</p>
          <p>Category: …</p>
          <p>{MAX_WRONG} lives left</p>
        </div>
        <Gallows wrongCount={0} dead={false} />
        <div className="h-10 sm:h-11" />
        <div className="relative w-full mt-2">
          <div className="relative flex flex-col gap-1.5">
            {KEYBOARD_ROWS.map((row, i) => (
              <div key={i} className="flex gap-1.5 justify-center">
                {row.map((key) => (
                  <div
                    key={key}
                    className="min-w-[2.25rem] sm:min-w-[2.5rem] px-2 py-3 sm:py-3.5 rounded text-sm font-semibold uppercase text-center border bg-gray-200 dark:bg-gray-800 text-gray-900 dark:text-white border-gray-400 dark:border-gray-600"
                  >
                    {key}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </main>
  )
}

type Burst = { id: number; emojis?: string[] }

function Hangman() {
  const day = useDailySeed()
  const [mode, setMode] = useState<GameMode>('daily')
  const [entry, setEntry] = useState<Entry>(() => getDailyEntry(day))
  const [pack, setPack] = useState<PackId>(loadPack)
  const { message: spoken, announce } = useAnnouncer()
  const [guessedLetters, setGuessedLetters] = useState<Set<string>>(() => savedDaily(day).letters)
  const [hintsUsed, setHintsUsed] = useState(() => savedDaily(day).hints)
  const [status, setStatus] = useState<Status>(() => statusOf(entry.word, guessedLetters, hintsUsed))
  const [shake, setShake] = useState(false)
  const stats = useGameStats('hangman')
  const { open: statsOpen, show: showStats, close: closeStats } = useResultModal()
  const [burst, setBurst] = useState<Burst | null>(null)
  const hiddenInputRef = useRef<HTMLInputElement>(null)

  const target = entry.word
  const category = entry.category

  useEffect(() => {
    hiddenInputRef.current?.focus()
  }, [])

  useEffect(() => {
    if (mode === 'daily') saveDailyProgress('hangman', day, { letters: [...guessedLetters], hints: hintsUsed })
  }, [mode, day, guessedLetters, hintsUsed])

  const wrongCount = [...guessedLetters].filter((l) => !target.includes(l)).length
  const livesUsed = wrongCount + hintsUsed
  const livesLeft = MAX_WRONG - livesUsed

  function startRound(next: Entry, progress = { letters: new Set<string>(), hints: 0 }) {
    closeStats()
    setEntry(next)
    setGuessedLetters(progress.letters)
    setHintsUsed(progress.hints)
    setStatus(statusOf(next.word, progress.letters, progress.hints))
  }

  function switchMode(next: GameMode) {
    if (next === mode) return
    setMode(next)
    // Daily comes back exactly as it was left.
    if (next === 'daily') startRound(getDailyEntry(day), savedDaily(day))
    else startRound(getRandomEntry(pack))
  }

  function choosePack(next: PackId) {
    if (next === pack) return
    setPack(next)
    savePack(next)
    startRound(getRandomEntry(next))
  }

  /** Apply a new set of revealed letters and hint count, ending the game if decided. */
  const applyProgress = useCallback(
    (letters: Set<string>, hints: number) => {
      setGuessedLetters(letters)
      setHintsUsed(hints)
      const wrong = [...letters].filter((l) => !target.includes(l)).length
      const next = statusOf(target, letters, hints)
      if (next === 'playing') return
      const won = next === 'won'
      setStatus(next)
      recordResult({
        game: 'hangman',
        mode,
        won,
        score: won ? MAX_WRONG - (wrong + hints) : 0,
        details: { category: entry.category, hints, pack: mode === 'daily' ? 'classic' : pack },
      })
      setBurst({ id: Date.now(), emojis: won ? undefined : LOSS_EMOJIS })
      showStats(won ? 2000 : 1200)
    },
    [target, mode, entry.category, showStats, pack]
  )

  /** Tells screen-reader users what a guess or hint did. */
  const announceProgress = useCallback(
    (what: string, letters: Set<string>, hints: number) => {
      const next = statusOf(target, letters, hints)
      const lives = MAX_WRONG - [...letters].filter((l) => !target.includes(l)).length - hints
      const word = target.toUpperCase()
      announce(
        `${what} ${
          next === 'won'
            ? `You saved them! The word was ${word}.`
            : next === 'lost'
              ? `Out of lives. The word was ${word}.`
              : `${lives} ${lives === 1 ? 'life' : 'lives'} left.`
        }`
      )
    },
    [target, announce]
  )

  const guessLetter = useCallback(
    (letter: string) => {
      if (status !== 'playing' || guessedLetters.has(letter)) return
      const letters = new Set(guessedLetters).add(letter)
      announceProgress(
        `${letter.toUpperCase()} is ${target.includes(letter) ? '' : 'not '}in the word.`,
        letters,
        hintsUsed
      )
      applyProgress(letters, hintsUsed)
      if (!target.includes(letter)) {
        setShake(true)
        setTimeout(() => setShake(false), 500)
      }
    },
    [guessedLetters, hintsUsed, target, status, applyProgress, announceProgress]
  )

  function giveHint() {
    if (status !== 'playing' || livesLeft <= 1) return
    const remaining = target.split('').filter((l) => !guessedLetters.has(l))
    if (remaining.length === 0) return
    const letter = remaining[Math.floor(Math.random() * remaining.length)]
    const letters = new Set(guessedLetters).add(letter)
    announceProgress(`Hint: ${letter.toUpperCase()} revealed, for one life.`, letters, hintsUsed + 1)
    applyProgress(letters, hintsUsed + 1)
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase()
      if (/^[a-z]$/.test(key)) guessLetter(key)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [guessLetter])

  function shareText() {
    const label = mode === 'daily' ? 'Daily' : 'Practice'
    return `BOMBANDS Hangman (${label}) — ${status === 'won' ? `Won with ${livesLeft} lives left! 🎉` : 'Lost this one 💀'}\nPlay: ${siteUrl('/games/hangman')}`
  }

  const dangerRatio = livesUsed / MAX_WRONG
  const isLong = target.length > 7

  return (
    <main className="flex justify-center p-4 sm:p-6">
      <div className="w-full max-w-lg flex flex-col items-center gap-4 sm:gap-6 border-2 border-gray-900/10 dark:border-white/10 rounded-3xl bg-white/90 dark:bg-gray-900/90 p-4 sm:p-8 piece">
        <input
          ref={hiddenInputRef}
          type="text"
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
          aria-label="Type a letter to guess"
          className="absolute opacity-0 w-0 h-0"
          onKeyDown={(e) => {
            e.preventDefault()
            e.stopPropagation()
            const key = e.key.toLowerCase()
            if (/^[a-z]$/.test(key)) guessLetter(key)
          }}
        />
        {burst && <Confetti key={burst.id} emojis={burst.emojis} />}

        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Hangman</h1>
          <StatsButton onClick={() => showStats()} />
        </div>

        <div className="flex gap-2 flex-wrap justify-center">
          <ModeToggle mode={mode} onChange={switchMode} />
          {mode === 'practice' && status !== 'playing' && (
            <button
              onClick={() => startRound(getRandomEntry(pack, target))}
              className="px-4 py-2 rounded-xl font-semibold bg-blue-600 text-white transition hover:brightness-110 btn-piece"
            >
              New word
            </button>
          )}
          {status === 'playing' && (
            <button
              onClick={giveHint}
              disabled={livesLeft <= 1}
              className="px-4 py-2 rounded-xl font-semibold bg-amber-400 text-gray-900 transition hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed btn-piece"
            >
              💡 Hint
            </button>
          )}
        </div>

        {mode === 'practice' && <PackToggle pack={pack} onChange={choosePack} />}

        <div className="flex flex-col items-center gap-1 text-sm text-gray-600 dark:text-gray-400">
          {mode === 'daily' && <p>🔥 Streak: {stats.currentStreak}</p>}
          <p>Category: {category}</p>
          {entry.clue && <p>Means: <span className="font-semibold">“{entry.clue}”</span></p>}
          <p className={dangerRatio >= 0.8 ? 'text-red-600 dark:text-red-400 font-semibold' : ''}>{livesLeft} lives left</p>
        </div>

        <div onClick={() => hiddenInputRef.current?.focus()} className={shake ? 'shake' : ''}>
          <Gallows wrongCount={livesUsed} dead={status === 'lost'} />
        </div>

        <div
          className="flex gap-1 sm:gap-1.5 flex-wrap justify-center max-w-full"
          role="img"
          aria-label={`Word, ${target.length} letters: ${target
            .split('')
            .map((l) => (guessedLetters.has(l) || status === 'lost' ? l.toUpperCase() : 'blank'))
            .join(', ')}`}
        >
          {target.split('').map((letter, i) => (
            <div
              key={i}
              className={`flex items-center justify-center border-b-2 border-gray-500 dark:border-gray-400 font-bold uppercase text-gray-900 dark:text-white ${
                isLong ? 'w-6 h-8 text-base' : 'w-8 h-10 sm:w-9 sm:h-11 text-lg sm:text-xl'
              }`}
            >
              {guessedLetters.has(letter) || status === 'lost' ? letter : '\u00A0'}
            </div>
          ))}
        </div>

        {status === 'won' && <p className="win-pop text-green-600 dark:text-green-400 font-bold text-lg">You saved them! 🎉</p>}
        {status === 'lost' && (
          <p className="win-pop text-red-600 dark:text-red-400 font-bold">
            Out of lives — the word was {target.toUpperCase()} 💀
          </p>
        )}

        {(status === 'won' || status === 'lost') && (
          <ShareButton getText={shareText} />
        )}

        <div className="relative w-full mt-2">
          {status === 'playing' && dangerRatio >= 0.5 && (
            <div
              className="pointer-events-none absolute inset-0 rounded-lg bg-red-500 transition-opacity"
              style={{ opacity: (dangerRatio - 0.5) * 0.4 }}
            />
          )}
          <div className="relative flex flex-col gap-1.5">
            {KEYBOARD_ROWS.map((row, i) => (
              <div key={i} className="flex gap-1.5 justify-center">
                {row.map((key) => {
                  const guessed = guessedLetters.has(key)
                  const correct = guessed && target.includes(key)
                  return (
                    <button
                      key={key}
                      onClick={() => guessLetter(key)}
                      disabled={guessed || status !== 'playing'}
                      aria-label={`${key.toUpperCase()}${guessed ? (correct ? ', in the word' : ', not in the word') : ''}`}
                      className={`min-w-[2.25rem] sm:min-w-[2.5rem] px-2 py-3 sm:py-3.5 rounded text-sm font-semibold uppercase border transition active:scale-90 hover:brightness-125 disabled:cursor-not-allowed ${
                        guessed
                          ? correct
                            ? 'bg-green-700 text-white border-green-700'
                            : 'bg-red-600 text-white border-red-600'
                          : 'bg-gray-200 dark:bg-gray-800 text-gray-900 dark:text-white border-gray-400 dark:border-gray-600'
                      }`}
                    >
                      {key}
                    </button>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
        <LiveRegion message={spoken} />
        <ResultModal
          game="hangman"
          open={statsOpen}
          onClose={closeStats}
          outcome={
            status === 'won'
              ? { tone: 'win', title: 'You saved them! 🎉', message: `${livesLeft} ${livesLeft === 1 ? 'life' : 'lives'} left.` }
              : status === 'lost'
                ? { tone: 'loss', title: 'Out of lives 💀', message: `The word was ${target.toUpperCase()}.` }
                : null
          }
          shareText={status !== 'playing' ? shareText : undefined}
          playAgain={
            status === 'playing'
              ? null
              : mode === 'practice'
                ? { label: 'New word', onClick: () => startRound(getRandomEntry(pack, target)) }
                : { label: 'Play practice', onClick: () => switchMode('practice') }
          }
        />
      </div>
    </main>
  )
}