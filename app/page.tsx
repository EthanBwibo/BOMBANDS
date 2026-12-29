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

/** "PLAY" spelt in letter tiles, one per game colour, each slightly tilted. */
const TITLE_TILES = [
  { letter: 'P', color: '#facc15', tilt: -6 },
  { letter: 'L', color: '#fb923c', tilt: 4 },
  { letter: 'A', color: '#4ade80', tilt: -3 },
  { letter: 'Y', color: '#38bdf8', tilt: 5 },
]

export default function Home() {
  return (
    <main className="p-6 sm:p-8 max-w-5xl mx-auto w-full">
      <div className="mb-8 max-w-2xl mx-auto">
        <Image
          src={`${basePath}/banner.webp`}
          alt="BOMBANDS — six puzzles, one destination"
          width={1344}
          height={733}
          className="w-full h-auto rounded-3xl piece -rotate-1"
          priority
        />
      </div>

      <h1 className="mb-2 flex justify-center">
        <span className="sr-only">Play a game</span>
        <span aria-hidden="true" className="flex gap-1.5 sm:gap-2">
          {TITLE_TILES.map(({ letter, color, tilt }, i) => (
            <span
              key={i}
              className="tile-drop w-11 h-11 sm:w-14 sm:h-14 flex items-center justify-center rounded-xl text-2xl sm:text-3xl font-bold text-gray-900 piece [--piece-depth:4px] [--piece-edge:rgb(0_0_0/0.25)]"
              style={{ backgroundColor: color, '--tilt': `${tilt}deg`, animationDelay: `${i * 90}ms` } as React.CSSProperties}
            >
              {letter}
            </span>
          ))}
        </span>
      </h1>
      <p className="text-gray-600 dark:text-gray-400 mb-10 text-center font-display text-lg">Pick your puzzle to get started.</p>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 sm:gap-6">
        {GAMES.map((game) => (
          <Link
            key={game.href}
            href={game.href}
            style={{ '--piece-edge': game.accent, '--accent': game.accent } as React.CSSProperties}
            className="group relative overflow-hidden border-2 border-gray-900/10 dark:border-white/10 bg-white dark:bg-gray-900 rounded-3xl p-6 text-center piece transition-[transform,box-shadow] duration-150 hover:-translate-y-1 hover:[--piece-depth:10px] active:translate-y-1 active:[--piece-depth:2px]"
          >
            <div
              className={`relative w-16 h-16 mx-auto mb-3 rounded-2xl overflow-hidden shadow-inner transition duration-300 group-hover:scale-110 group-hover:-rotate-6 ${game.tileColor}`}
            >
              <Image
                src={`${basePath}${game.tileImage}`}
                alt=""
                fill
                className="object-contain p-1"
              />
            </div>
            <div className="font-display font-semibold text-lg">{game.name}</div>
            <GameTileStatus game={game.slug} />

            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 flex items-end justify-end p-2.5 bg-[color-mix(in_oklab,var(--accent)_22%,transparent)] opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity rounded-3xl"
            >
              {/* A small tilted peek card in the corner, so the tilting tile above stays in view. */}
              <div className="origin-bottom-right scale-[0.55] rotate-6 rounded-xl bg-gray-950/85 px-2 py-1.5 shadow-lg translate-y-3 group-hover:translate-y-0 group-focus-visible:translate-y-0 transition-transform duration-200">
                {HOVER_PREVIEWS[game.slug]}
              </div>
            </div>
          </Link>
        ))}
      </div>
    </main>
  )
}