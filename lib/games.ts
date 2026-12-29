export type GameMode = 'daily' | 'practice'

export type GameSlug = 'crossword' | 'wordsearch' | 'sudoku' | 'wordle' | 'scrabble' | 'hangman'

export type GameInfo = {
  slug: GameSlug
  name: string
  href: string
  tileColor: string
  tileImage: string
}

/** Every game on the site, in display order. Used by the navbar and the home page. */
export const GAMES: GameInfo[] = [
  { slug: 'crossword', name: 'Crossword', href: '/games/crossword', tileColor: 'bg-yellow-400', tileImage: '/tiles/crossword.webp' },
  { slug: 'wordsearch', name: 'Word Search', href: '/games/wordsearch', tileColor: 'bg-orange-400', tileImage: '/tiles/wordsearch.webp' },
  { slug: 'sudoku', name: 'Sudoku', href: '/games/sudoku', tileColor: 'bg-purple-400', tileImage: '/tiles/sudoku.webp' },
  { slug: 'wordle', name: 'Wordle', href: '/games/wordle', tileColor: 'bg-green-500', tileImage: '/tiles/wordle.webp' },
  { slug: 'scrabble', name: 'Scrabble', href: '/games/scrabble', tileColor: 'bg-red-500', tileImage: '/tiles/scrabble.webp' },
  { slug: 'hangman', name: 'Hangman', href: '/games/hangman', tileColor: 'bg-sky-400', tileImage: '/tiles/hangman.webp' },
]

/** Games with a Daily mode: their streaks count daily puzzles won on consecutive days. */
export const DAILY_GAMES: GameSlug[] = ['crossword', 'wordsearch', 'wordle', 'hangman']

export function gameName(slug: GameSlug): string {
  return GAMES.find((g) => g.slug === slug)?.name ?? slug
}
