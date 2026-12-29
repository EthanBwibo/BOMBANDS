'use client'

import { useSyncExternalStore } from 'react'

// The inline script in app/layout.tsx sets the `dark` class on <html> before
// the page paints, so that class is the source of truth for the theme.
function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  return () => observer.disconnect()
}

const isDarkNow = () => document.documentElement.classList.contains('dark')

export default function ThemeToggle() {
  const isDark = useSyncExternalStore(subscribe, isDarkNow, () => true)

  function toggleTheme() {
    const next = !isDark
    document.documentElement.classList.toggle('dark', next)
    localStorage.setItem('theme', next ? 'dark' : 'light')
  }

  return (
    <button
      onClick={toggleTheme}
      aria-label="Dark theme"
      aria-pressed={isDark}
      className="w-9 h-9 inline-flex items-center justify-center rounded-full border-2 border-gray-900/10 dark:border-white/15 bg-white/70 dark:bg-gray-800/70 text-sm transition hover:rotate-12 active:scale-90"
    >
      {/* CSS picks the icon from the class the inline script set, so the right one shows before React loads. */}
      <span aria-hidden="true" className="dark:hidden">🌙</span>
      <span aria-hidden="true" className="hidden dark:inline">☀️</span>
    </button>
  )
}
