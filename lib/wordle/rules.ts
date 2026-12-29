import { ANSWERS } from './answers'

export const WORD_LENGTH = 5
export const MAX_GUESSES = 6

export type LetterStatus = 'correct' | 'present' | 'absent' | 'empty'

/** Colours each letter of `guess`, handling repeated letters the standard way. */
export function evaluateGuess(guess: string, target: string): LetterStatus[] {
  const result: LetterStatus[] = Array(WORD_LENGTH).fill('absent')
  const remaining: Record<string, number> = {}
  for (const letter of target) remaining[letter] = (remaining[letter] ?? 0) + 1

  for (let i = 0; i < WORD_LENGTH; i++) {
    if (guess[i] === target[i]) {
      result[i] = 'correct'
      remaining[guess[i]]--
    }
  }
  for (let i = 0; i < WORD_LENGTH; i++) {
    if (result[i] === 'correct') continue
    if ((remaining[guess[i]] ?? 0) > 0) {
      result[i] = 'present'
      remaining[guess[i]]--
    }
  }
  return result
}

const ORDINALS = ['1st', '2nd', '3rd', '4th', '5th']

/**
 * Hard mode: every revealed hint must be used. Green letters stay in place,
 * and yellow letters must appear (as many times as they were revealed).
 * Returns the rule a guess breaks, or null if it is allowed.
 */
export function hardModeError(guess: string, previous: readonly string[], target: string): string | null {
  for (const earlier of previous) {
    const result = evaluateGuess(earlier, target)
    for (let i = 0; i < WORD_LENGTH; i++) {
      if (result[i] === 'correct' && guess[i] !== earlier[i]) {
        return `${ORDINALS[i]} letter must be ${earlier[i].toUpperCase()}`
      }
    }
    const needed: Record<string, number> = {}
    for (let i = 0; i < WORD_LENGTH; i++) {
      if (result[i] !== 'absent') needed[earlier[i]] = (needed[earlier[i]] ?? 0) + 1
    }
    for (const [letter, count] of Object.entries(needed)) {
      const have = guess.split('').filter((l) => l === letter).length
      if (have < count) {
        return count > 1
          ? `Guess must contain ${count} ${letter.toUpperCase()}s`
          : `Guess must contain ${letter.toUpperCase()}`
      }
    }
  }
  return null
}

/** The daily answer for a local day number (see lib/game/daily.ts). */
export function dailyAnswer(day: number): string {
  const n = ANSWERS.length
  return ANSWERS[((day % n) + n) % n]
}

/** A random answer for Practice, never the same as `exclude`. */
export function randomAnswer(exclude?: string): string {
  let word: string
  do {
    word = ANSWERS[Math.floor(Math.random() * ANSWERS.length)]
  } while (word === exclude)
  return word
}
