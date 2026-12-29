import type { Metadata } from 'next'
import type { GameSlug } from '@/lib/games'

export const SITE_NAME = 'BOMBANDS'
export const SITE_TAGLINE = 'Six puzzles, one destination'
export const SITE_DESCRIPTION =
  'Free daily word and number puzzles: Crossword, Word Search, Sudoku, Wordle, Scrabble and Hangman. New daily puzzles every midnight, with streaks and stats.'

/** Brand red, from the B tile in the logo. */
export const THEME_COLOR = '#ed352c'

/**
 * The address links in shared previews point to. Set NEXT_PUBLIC_SITE_URL to
 * override; on Vercel the production domain is used, so previews of pull
 * requests also show the live site's images.
 */
export const SITE_ORIGIN =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : 'http://localhost:3000')

const GAME_PAGES: Record<GameSlug, { title: string; description: string }> = {
  crossword: { title: 'Crossword', description: 'A new themed mini crossword every day, plus endless practice puzzles.' },
  wordsearch: { title: 'Word Search', description: 'Find the hidden words: a daily themed grid, or Easy, Medium and Hard practice.' },
  sudoku: { title: 'Sudoku', description: 'Classic 9×9 Sudoku in four difficulties, with notes and hints.' },
  wordle: { title: 'Wordle', description: 'Guess the five-letter word in six tries. A new word every day, with hard mode.' },
  scrabble: { title: 'Scrabble', description: 'Build words on a 15×15 board with bonus squares and chase a high score.' },
  hangman: { title: 'Hangman', description: 'Guess the word letter by letter before you run out of lives. Daily and practice.' },
}

/** Title and description for a game page; the root layout adds " · BOMBANDS". */
export function gameMetadata(slug: GameSlug): Metadata {
  return GAME_PAGES[slug]
}
