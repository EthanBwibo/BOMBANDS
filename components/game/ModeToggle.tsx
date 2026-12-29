'use client'

import type { GameMode } from '@/lib/games'

export type { GameMode }

const MODES: { value: GameMode; label: string }[] = [
  { value: 'daily', label: 'Daily' },
  { value: 'practice', label: 'Practice' },
]

/** The Daily / Practice buttons. Renders the two buttons only, so callers can add more beside them. */
export default function ModeToggle({ mode, onChange }: { mode: GameMode; onChange: (mode: GameMode) => void }) {
  return (
    <>
      {MODES.map(({ value, label }) => (
        <button
          key={value}
          onClick={() => onChange(value)}
          aria-pressed={mode === value}
          className={`px-4 py-2 rounded-full border-2 font-semibold transition active:scale-95 hover:brightness-110 ${
            mode === value
              ? 'bg-gray-900 text-white border-gray-900 dark:bg-white dark:text-black dark:border-white'
              : 'bg-transparent text-gray-600 dark:text-gray-300 border-gray-400 dark:border-gray-600'
          }`}
        >
          {label}
        </button>
      ))}
    </>
  )
}
