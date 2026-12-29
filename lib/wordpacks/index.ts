import { KENYA_PACK } from './kenya'

/** One word in a pack. `clue` is shown in Hangman (e.g. a Swahili word's English meaning). */
export type PackWord = { word: string; clue?: string }
export type PackCategory = { name: string; words: PackWord[] }
export type WordPack = { id: PackId; label: string; categories: PackCategory[] }

export type PackId = 'classic' | 'kenya'

/** Packs other than Classic; each game supplies its own Classic words. */
export const PACKS: Record<Exclude<PackId, 'classic'>, WordPack> = { kenya: KENYA_PACK }

export const PACK_LABELS: Record<PackId, string> = { classic: 'Classic', kenya: 'Kenya' }

const PACK_KEY = 'bombands_wordpack'

/** The pack the player last chose (shared by Hangman and Word Search). */
export function loadPack(): PackId {
  try {
    return localStorage.getItem(PACK_KEY) === 'kenya' ? 'kenya' : 'classic'
  } catch {
    return 'classic'
  }
}

export function savePack(pack: PackId): void {
  try {
    localStorage.setItem(PACK_KEY, pack)
  } catch {
    // Not remembered: private browsing.
  }
}
