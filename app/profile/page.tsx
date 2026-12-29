'use client'

import { useEffect, useMemo } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/AuthProvider'
import { StatTiles } from '@/components/game/StatsPanel'
import { basePath } from '@/lib/basePath'
import { GAMES } from '@/lib/games'
import { computeStats, useResults } from '@/lib/stats'
import { formatTime } from '@/lib/game/format'

export default function ProfilePage() {
  const router = useRouter()
  const { user, loading } = useAuth()
  const results = useResults()

  useEffect(() => {
    if (!loading && !user) router.replace('/login')
  }, [loading, user, router])

  const perGame = useMemo(() => GAMES.map((game) => ({ game, stats: computeStats(results, game.slug) })), [results])

  if (loading || !user) {
    return (
      <main className="flex justify-center p-6">
        <p className="text-sm text-gray-500 dark:text-gray-400">Loading…</p>
      </main>
    )
  }

  const totalPlayed = perGame.reduce((sum, { stats }) => sum + stats.played, 0)
  const activeStreaks = perGame.filter(({ stats }) => stats.currentStreak > 0).length

  return (
    <main className="p-6 sm:p-8 max-w-4xl mx-auto w-full flex flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl sm:text-3xl font-bold">Your stats</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {user.email} · {totalPlayed} {totalPlayed === 1 ? 'game' : 'games'} played · {activeStreaks}{' '}
          {activeStreaks === 1 ? 'streak' : 'streaks'} going
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2">
        {perGame.map(({ game, stats }) => (
          <section
            key={game.slug}
            aria-labelledby={`stats-${game.slug}`}
            className="flex flex-col gap-4 rounded-2xl border border-gray-300 dark:border-gray-800 p-5"
          >
            <div className="flex items-center gap-3">
              <div className={`relative w-10 h-10 rounded-lg overflow-hidden shrink-0 ${game.tileColor}`}>
                <Image src={`${basePath}${game.tileImage}`} alt="" fill className="object-contain p-0.5" />
              </div>
              <h2 id={`stats-${game.slug}`} className="font-semibold text-lg flex-1">
                {game.name}
              </h2>
              {stats.currentStreak > 0 && (
                <span className="text-sm font-semibold text-orange-600 dark:text-orange-400">🔥 {stats.currentStreak}</span>
              )}
            </div>

            {stats.played === 0 ? (
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Not played yet.{' '}
                <Link href={game.href} className="text-blue-600 dark:text-blue-400 underline underline-offset-2 hover:no-underline">
                  Play {game.name}
                </Link>
              </p>
            ) : (
              <>
                <StatTiles game={game.slug} stats={stats} />
                <div className="flex items-center justify-between text-sm text-gray-600 dark:text-gray-400">
                  <span>{stats.bestTime !== null ? `🏆 Fastest: ${formatTime(stats.bestTime)}` : '\u00A0'}</span>
                  <Link href={game.href} className="text-blue-600 dark:text-blue-400 underline underline-offset-2 hover:no-underline">
                    {stats.playedToday ? 'Play again' : 'Play today'} →
                  </Link>
                </div>
              </>
            )}
          </section>
        ))}
      </div>
    </main>
  )
}
