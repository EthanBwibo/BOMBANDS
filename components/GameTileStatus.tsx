'use client'

import { useEffect, useMemo, useState } from 'react'
import { computeStats, useResults } from '@/lib/stats'
import { DAILY_GAMES, type GameSlug } from '@/lib/games'
import { secondsUntilNextDaily } from '@/lib/game/daily'

/** "5h 12m" or "12m" until the next daily puzzle; refreshes every 30 seconds. */
function useNextDailyCountdown(): string {
  const [seconds, setSeconds] = useState(() => secondsUntilNextDaily())
  useEffect(() => {
    const timer = setInterval(() => setSeconds(secondsUntilNextDaily()), 30_000)
    return () => clearInterval(timer)
  }, [])
  const minutes = Math.max(1, Math.ceil(seconds / 60))
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return h > 0 ? `${h}h ${m}m` : `${m}m`
}

function Countdown() {
  const left = useNextDailyCountdown()
  return <span className="text-gray-600 dark:text-gray-400">Next daily in {left}</span>
}

/**
 * Today's progress under a home-page tile. Nothing is shown while the page is
 * pre-rendered, because results live in this browser (and the player's account).
 */
export default function GameTileStatus({ game }: { game: GameSlug }) {
  const results = useResults()
  const stats = useMemo(() => computeStats(results, game), [results, game])
  const hasDaily = DAILY_GAMES.includes(game)

  if (!stats.playedToday && stats.currentStreak === 0) return null

  return (
    <div className="mt-2 flex flex-col items-center gap-1 text-xs">
      <div className="flex flex-wrap justify-center gap-1">
        {hasDaily && stats.playedToday && (
          <span className="px-2 py-0.5 rounded-full bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-200 font-semibold">
            ✓ Played today
          </span>
        )}
        {stats.currentStreak > 0 && (
          <span className="px-2 py-0.5 rounded-full bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-200 font-semibold">
            <span aria-hidden="true">🔥 </span>
            {stats.currentStreak}
            <span className="sr-only"> day streak</span>
          </span>
        )}
      </div>
      {hasDaily && stats.playedToday && <Countdown />}
    </div>
  )
}
