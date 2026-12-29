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
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      className="px-3 py-1.5 rounded border border-gray-400 dark:border-gray-600 text-sm"
    >
      {isDark ? '☀️' : '🌙'}
    </button>
  )
}
