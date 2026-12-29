import { GAMES } from '@/lib/games'

/** Site-wide footer: the tagline over a row of tiles, one per game colour. */
export default function SiteFooter() {
  return (
    <footer className="mt-12 pb-10 pt-6 flex flex-col items-center gap-3">
      <div aria-hidden="true" className="flex gap-1.5">
        {GAMES.map((game, i) => (
          <span
            key={game.slug}
            className="w-3 h-3 rounded-[4px]"
            style={{ backgroundColor: game.accent, transform: `rotate(${i % 2 ? 8 : -8}deg)` }}
          />
        ))}
      </div>
      <p className="font-display font-semibold text-sm tracking-[0.25em] uppercase text-gray-600 dark:text-gray-400">
        Six Puzzles • One Destination
      </p>
    </footer>
  )
}
