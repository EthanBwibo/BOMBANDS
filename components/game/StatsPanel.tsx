'use client'

import type { GameSlug } from '@/lib/games'
import type { GameStats } from '@/lib/stats'
import { formatTime } from '@/lib/game/format'

type Tile = { label: string; value: string | number }

/** The headline numbers for a game. Scrabble has rounds and scores rather than wins. */
export function statTiles(game: GameSlug, stats: GameStats): Tile[] {
  if (game === 'scrabble') {
    return [
      { label: 'Rounds', value: stats.played },
      { label: 'Best score', value: stats.bestScore ?? '–' },
      { label: 'Average', value: stats.averageScore ?? '–' },
      { label: 'Day streak', value: stats.currentStreak },
    ]
  }
  return [
    { label: 'Played', value: stats.played },
    { label: 'Win %', value: stats.winRate },
    { label: 'Current streak', value: stats.currentStreak },
    { label: 'Max streak', value: stats.maxStreak },
  ]
}

export function StatTiles({ game, stats }: { game: GameSlug; stats: GameStats }) {
  return (
    <dl className="grid grid-cols-4 gap-2 text-center">
      {statTiles(game, stats).map((tile) => (
        <div key={tile.label} className="flex flex-col-reverse rounded-2xl bg-gray-100 dark:bg-gray-800 px-1 py-2">
          <dt className="text-[11px] leading-tight text-gray-500 dark:text-gray-400">{tile.label}</dt>
          <dd className="font-display text-2xl font-bold text-gray-900 dark:text-white">{tile.value}</dd>
        </div>
      ))}
    </dl>
  )
}

function GuessDistribution({ counts, highlight }: { counts: number[]; highlight?: number | null }) {
  const max = Math.max(1, ...counts)
  return (
    <div className="flex flex-col gap-1">
      <h3 className="text-sm font-semibold text-gray-900 dark:text-white">Guess distribution</h3>
      {counts.map((count, i) => (
        <div key={i} className="flex items-center gap-2 text-xs">
          <span className="w-3 text-gray-600 dark:text-gray-400">{i + 1}</span>
          <div
            className={`flex justify-end px-1.5 py-0.5 rounded-md font-semibold text-white ${
              highlight === i + 1 ? 'bg-green-600' : 'bg-gray-500 dark:bg-gray-600'
            }`}
            style={{ width: `${Math.max(8, (count / max) * 100)}%` }}
          >
            {count}
          </div>
        </div>
      ))}
    </div>
  )
}

/** All of a game's stats: headline tiles plus the game's own extras. */
export default function StatsPanel({
  game,
  stats,
  highlightGuess,
}: {
  game: GameSlug
  stats: GameStats
  /** Wordle: the guess count to highlight in the distribution. */
  highlightGuess?: number | null
}) {
  return (
    <div className="flex flex-col gap-4">
      <StatTiles game={game} stats={stats} />
      {stats.guessDistribution && <GuessDistribution counts={stats.guessDistribution} highlight={highlightGuess} />}
      {stats.bestTime !== null && (
        <p className="text-sm text-center text-gray-600 dark:text-gray-400">
          🏆 Fastest win: <span className="font-semibold text-gray-900 dark:text-white">{formatTime(stats.bestTime)}</span>
        </p>
      )}
    </div>
  )
}
