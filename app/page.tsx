import Link from 'next/link'
import Image from 'next/image'
import { basePath } from '@/lib/basePath'
import { GAMES, type GameSlug } from '@/lib/games'
import GameTileStatus from '@/components/GameTileStatus'

/** Mini preview shown over each tile on hover. */
const HOVER_PREVIEWS: Record<GameSlug, React.ReactNode> = {
  crossword: (
    <div className="grid grid-cols-4 gap-0.5">
      {[
        'B', 'O', 'M', 'B',
        '', '', '', 'A',
        '', '', '', 'N',
        '', 'G', 'O', 'D',
        '', '', '', 'S',
      ].map((c, i) => (
        <div
          key={i}
          className={`w-5 h-5 flex items-center justify-center text-[10px] font-bold rounded-sm ${
            c ? 'bg-white text-gray-900' : 'bg-transparent'
          }`}
        >
          {c}
        </div>
      ))}
    </div>
  ),
  wordsearch: (
    <div className="flex gap-1">
      {['T', 'Y', 'L', 'A'].map((c) => (
        <div
          key={c}
          className="w-5 h-5 flex items-center justify-center text-[10px] font-bold rounded-full bg-white text-gray-900"
        >
          {c}
        </div>
      ))}
    </div>
  ),
  sudoku: (
    <div className="grid grid-cols-3 gap-0.5">
      {[4, '', 9, '', 2, '', 7, '', 1].map((n, i) => (
        <div
          key={i}
          className="w-5 h-5 flex items-center justify-center text-[10px] font-bold rounded-sm bg-white text-purple-900"
        >
          {n}
        </div>
      ))}
    </div>
  ),
  wordle: (
    <div className="flex gap-0.5">
      {['bg-green-400', 'bg-yellow-400', 'bg-gray-300', 'bg-green-400', 'bg-yellow-400'].map((c, i) => (
        <div key={i} className={`w-5 h-5 rounded-sm ${c}`} />
      ))}
    </div>
  ),
  scrabble: (
    <div className="grid grid-cols-5 gap-1">
      {['S', 'C', 'O', 'R', 'E', 'P', 'O', 'I', 'N', 'T', 'F', 'U', 'N', '', ''].map((c, i) => (
        <div
          key={i}
          className={`w-5 h-5 flex items-center justify-center text-[10px] font-bold rounded-sm ${
            c ? 'bg-amber-100 text-amber-900' : 'bg-transparent'
          }`}
        >
          {c}
        </div>
      ))}
    </div>
  ),
  hangman: <div className="text-2xl leading-none">🅰️🅱️❓😵🪑</div>,
}

export default function Home() {
  return (
    <main className="p-6 sm:p-8 max-w-5xl mx-auto">
      <div className="mb-8 max-w-2xl mx-auto">
        <Image
          src={`${basePath}/banner.png`}
          alt="BOMBANDS — six puzzles, one destination"
          width={2816}
          height={1536}
          className="w-full h-auto rounded-2xl"
          priority
        />
      </div>

      <h1 className="text-2xl sm:text-3xl font-bold mb-1 text-center">Play a game</h1>
      <p className="text-gray-500 dark:text-gray-400 mb-8 text-center">Pick your puzzle to get started.</p>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        {GAMES.map((game) => (
          <Link
            key={game.href}
            href={game.href}
            className="group relative overflow-hidden border border-gray-300 dark:border-gray-800 rounded-2xl p-6 text-center transition hover:shadow-lg hover:-translate-y-1 hover:border-gray-400 dark:hover:border-gray-600"
          >
            <div
              className={`relative w-16 h-16 mx-auto mb-3 rounded-xl overflow-hidden shadow-inner transition group-hover:scale-110 ${game.tileColor}`}
            >
              <Image
                src={`${basePath}${game.tileImage}`}
                alt=""
                fill
                className="object-contain p-1"
              />
            </div>
            <div className="font-semibold">{game.name}</div>
            <GameTileStatus game={game.slug} />

            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/85 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity rounded-2xl"
            >
              {HOVER_PREVIEWS[game.slug]}
            </div>
          </Link>
        ))}
      </div>

      <footer className="mt-12 text-center">
        <p className="font-bold text-sm tracking-widest uppercase text-gray-600 dark:text-gray-400">
          Six Puzzles • One Destination
        </p>
      </footer>
    </main>
  )
}