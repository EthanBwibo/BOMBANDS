'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@/components/AuthProvider'
import { supabase } from '@/lib/supabaseClient'
import { gameName, type GameSlug } from '@/lib/games'
import { useGameStats } from '@/lib/stats'
import ShareButton from './ShareButton'
import StatsPanel from './StatsPanel'

export type GameOutcome = {
  tone: 'win' | 'loss' | 'neutral'
  title: string
  message?: string
}

/**
 * The end-of-game popup, also opened from the 📊 button: the result (when the
 * game is over), the game's stats, sharing and playing again.
 */
export default function ResultModal({
  game,
  open,
  onClose,
  outcome,
  shareText,
  playAgain,
  highlightGuess,
}: {
  game: GameSlug
  open: boolean
  onClose: () => void
  outcome?: GameOutcome | null
  shareText?: () => string
  playAgain?: { label: string; onClick: () => void } | null
  highlightGuess?: number | null
}) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const stats = useGameStats(game)
  const { user } = useAuth()

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    if (!open && dialog.open) dialog.close()
  }, [open])

  const toneClass =
    outcome?.tone === 'win'
      ? 'text-green-600 dark:text-green-400'
      : outcome?.tone === 'loss'
        ? 'text-red-600 dark:text-red-400'
        : 'text-gray-900 dark:text-white'

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => {
        // A click on the backdrop lands on the <dialog> itself.
        if (e.target === e.currentTarget) onClose()
      }}
      aria-labelledby="result-modal-title"
      className="result-dialog m-auto w-[min(92vw,24rem)] rounded-3xl border-2 border-gray-900/10 dark:border-white/10 bg-white dark:bg-gray-900 p-0 piece [--piece-depth:8px] backdrop:bg-gray-950/60 backdrop:backdrop-blur-sm"
    >
      <div className="flex flex-col gap-5 p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="result-modal-title" className={`text-2xl font-bold ${toneClass}`}>
              {outcome?.title ?? `${gameName(game)} stats`}
            </h2>
            {outcome?.message && <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">{outcome.message}</p>}
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="-mr-2 -mt-2 p-2 text-xl leading-none text-gray-500 hover:text-gray-900 dark:hover:text-white"
          >
            ×
          </button>
        </div>

        <StatsPanel game={game} stats={stats} highlightGuess={highlightGuess} />

        {(shareText || playAgain) && (
          <div className="flex flex-wrap justify-center gap-2">
            {shareText && <ShareButton getText={shareText} />}
            {playAgain && (
              <button
                onClick={() => {
                  onClose()
                  playAgain.onClick()
                }}
                className="px-4 py-2 rounded-xl bg-blue-600 text-white font-semibold transition hover:brightness-110 btn-piece"
              >
                {playAgain.label}
              </button>
            )}
          </div>
        )}

        {supabase && !user && (
          <p className="text-xs text-center text-gray-500 dark:text-gray-400">
            Stats are saved on this device.{' '}
            <Link href="/login" className="text-blue-600 dark:text-blue-400 underline underline-offset-2 hover:no-underline">
              Log in
            </Link>{' '}
            to keep them across devices.
          </p>
        )}
      </div>
    </dialog>
  )
}

/** Open/close state for the result modal, with a delayed open so the end-of-game animation is seen first. */
export function useResultModal() {
  const [open, setOpen] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  const show = useCallback((delayMs = 0) => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = delayMs === 0 ? null : setTimeout(() => setOpen(true), delayMs)
    if (delayMs === 0) setOpen(true)
  }, [])

  const close = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    setOpen(false)
  }, [])

  return { open, show, close }
}

/** The 📊 button that opens a game's stats. */
export function StatsButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-label="Show statistics"
      title="Statistics"
      className="px-2 py-1 rounded-xl border-2 border-gray-300 dark:border-gray-600 text-lg leading-none transition active:scale-95 hover:bg-gray-100 dark:hover:bg-gray-800"
    >
      📊
    </button>
  )
}
