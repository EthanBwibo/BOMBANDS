'use client'

import { useEffect, useState } from 'react'

export const CONFETTI_EMOJIS = ['🎉', '🎊', '✨', '⭐', '🎈']

type Piece = { emoji: string; left: number; delay: number; duration: number }

function makePieces(emojis: string[], count: number): Piece[] {
  return Array.from({ length: count }, (_, i) => ({
    emoji: emojis[i % emojis.length],
    left: Math.random() * 100,
    delay: Math.random() * 0.8,
    duration: 3 + Math.random() * 3,
  }))
}

/**
 * A one-off burst of falling emoji that removes itself after `durationMs`.
 * Give it a new `key` to fire another burst.
 */
export default function Confetti({
  emojis = CONFETTI_EMOJIS,
  durationMs = 8000,
  count = 250,
}: {
  emojis?: string[]
  durationMs?: number
  count?: number
}) {
  // Positions are chosen once per burst, so re-renders don't move the pieces.
  const [pieces] = useState(() => makePieces(emojis, count))
  const [done, setDone] = useState(false)

  useEffect(() => {
    const timer = setTimeout(() => setDone(true), durationMs)
    return () => clearTimeout(timer)
  }, [durationMs])

  if (done) return null

  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden z-50" aria-hidden="true">
      {pieces.map((p, i) => (
        <span
          key={i}
          className="absolute top-0 text-2xl confetti-piece"
          style={{ left: `${p.left}%`, animationDelay: `${p.delay}s`, animationDuration: `${p.duration}s` }}
        >
          {p.emoji}
        </span>
      ))}
    </div>
  )
}
