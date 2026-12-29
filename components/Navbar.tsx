'use client'

import { useState } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import { usePathname } from 'next/navigation'
import ThemeToggle from './ThemeToggle'
import { basePath } from '@/lib/basePath'
import { useAuth } from './AuthProvider'
import { supabase } from '@/lib/supabaseClient'
import { GAMES } from '@/lib/games'

const PILL = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm font-medium transition-colors'
const PILL_IDLE = 'text-gray-700 dark:text-gray-300 hover:bg-gray-900/5 dark:hover:bg-white/10 hover:text-gray-900 dark:hover:text-white'
/** Game links tint to their puzzle's colour on hover (the colour comes from --accent on the link). */
const PILL_GAME = 'text-gray-700 dark:text-gray-300 hover:text-gray-900 dark:hover:text-white hover:bg-[color-mix(in_oklab,var(--accent)_28%,transparent)] dark:hover:bg-[color-mix(in_oklab,var(--accent)_32%,transparent)]'
const PILL_ACTIVE = 'bg-gray-900 text-white dark:bg-white dark:text-gray-900'
const SIGN_UP = 'px-4 py-1.5 rounded-full text-sm font-semibold bg-brand text-white btn-piece hover:brightness-110'

export default function Navbar() {
  const pathname = usePathname()
  const [menuOpen, setMenuOpen] = useState(false)
  const { user } = useAuth()

  async function handleLogout() {
    await supabase?.auth.signOut()
  }

  return (
    <nav className="sticky top-0 z-40 border-b-2 border-gray-900/5 dark:border-white/5 bg-background/95">
      <div className="flex items-center justify-between px-4 sm:px-6 py-3">
        <Link href="/" className="relative h-10 w-32 sm:h-12 sm:w-40 shrink-0" onClick={() => setMenuOpen(false)}>
          <Image src={`${basePath}/logo.webp`} alt="BOMBANDS" fill className="object-contain" priority />
        </Link>

        {/* Desktop nav */}
        <div className="hidden md:flex gap-1">
          {GAMES.map((game) => (
            <Link
              key={game.href}
              href={game.href}
              aria-current={pathname === game.href ? 'page' : undefined}
              style={{ '--accent': game.accent } as React.CSSProperties}
              className={`${PILL} ${pathname === game.href ? PILL_ACTIVE : PILL_GAME}`}
            >
              <span aria-hidden="true" className="w-2 h-2 rounded-full" style={{ backgroundColor: game.accent }} />
              {game.name}
            </Link>
          ))}
        </div>

        <div className="hidden md:flex items-center gap-3">
          {user ? (
            <>
              <Link
                href="/profile"
                title={user.email}
                aria-current={pathname === '/profile' ? 'page' : undefined}
                className={`${PILL} ${pathname === '/profile' ? PILL_ACTIVE : PILL_IDLE}`}
              >
                📊 My stats
              </Link>
              <button onClick={handleLogout} className={`${PILL} ${PILL_IDLE}`}>Log out</button>
            </>
          ) : (
            <>
              <Link href="/login" className={`${PILL} ${PILL_IDLE}`}>Log in</Link>
              <Link href="/signup" className={SIGN_UP}>Sign up</Link>
            </>
          )}
          <ThemeToggle />
        </div>

        {/* Mobile controls */}
        <div className="flex items-center gap-2 md:hidden">
          <ThemeToggle />
          <button
            onClick={() => setMenuOpen((open) => !open)}
            aria-label="Toggle menu"
            aria-expanded={menuOpen}
            className="p-2 rounded-xl hover:bg-gray-900/5 dark:hover:bg-white/10"
          >
            <div className="w-6 h-0.5 bg-gray-900 dark:bg-white mb-1.5" />
            <div className="w-6 h-0.5 bg-gray-900 dark:bg-white mb-1.5" />
            <div className="w-6 h-0.5 bg-gray-900 dark:bg-white" />
          </button>
        </div>
      </div>

      {/* Mobile dropdown */}
      {menuOpen && (
        <div className="md:hidden flex flex-col px-4 pb-4 gap-1 border-t-2 border-gray-900/5 dark:border-white/5 pt-3">
          {GAMES.map((game) => (
            <Link
              key={game.href}
              href={game.href}
              onClick={() => setMenuOpen(false)}
              aria-current={pathname === game.href ? 'page' : undefined}
              style={{ '--accent': game.accent } as React.CSSProperties}
              className={`${PILL} py-2 ${pathname === game.href ? PILL_ACTIVE : PILL_GAME}`}
            >
              <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: game.accent }} />
              {game.name}
            </Link>
          ))}
          <div className="flex flex-col gap-1 mt-2 pt-2 border-t-2 border-gray-900/5 dark:border-white/5">
            {user ? (
              <>
                <Link href="/profile" className={`${PILL} py-2 ${PILL_IDLE}`} onClick={() => setMenuOpen(false)}>
                  📊 My stats <span className="text-gray-500 dark:text-gray-400">({user.email})</span>
                </Link>
                <button
                  onClick={() => {
                    handleLogout()
                    setMenuOpen(false)
                  }}
                  className={`${PILL} py-2 ${PILL_IDLE}`}
                >
                  Log out
                </button>
              </>
            ) : (
              <div className="flex gap-2">
                <Link href="/login" className={`${PILL} ${PILL_IDLE}`} onClick={() => setMenuOpen(false)}>Log in</Link>
                <Link href="/signup" className={SIGN_UP} onClick={() => setMenuOpen(false)}>Sign up</Link>
              </div>
            )}
          </div>
        </div>
      )}
    </nav>
  )
}