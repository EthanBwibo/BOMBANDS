'use client'

import { useSyncExternalStore } from 'react'

const subscribe = () => () => {}

/** True in the browser, false while the page is pre-rendered at build time. */
export function useIsClient(): boolean {
  return useSyncExternalStore(subscribe, () => true, () => false)
}

/**
 * Renders its children only in the browser. Games depend on today's date,
 * randomness and saved progress, none of which exist when the static page is
 * built, so they are mounted on the client with that state ready from the
 * first render.
 *
 * `fallback` is what the static page shows until then: a game passes an empty
 * copy of its own layout, so the page paints at once and the game takes over in
 * the same place. It is hidden from screen readers and can't be used; a
 * "Loading" status is announced instead.
 */
export default function ClientOnly({
  children,
  fallback,
  label = 'game',
}: {
  children: React.ReactNode
  fallback?: React.ReactNode
  /** Named in the loading status, e.g. "Loading Wordle…". */
  label?: string
}) {
  const isClient = useIsClient()
  if (isClient) return <>{children}</>
  if (!fallback) {
    return (
      <main className="flex justify-center p-6">
        <p className="text-sm text-gray-500 dark:text-gray-400">Loading…</p>
      </main>
    )
  }
  return (
    <>
      <p role="status" className="sr-only">
        Loading {label}…
      </p>
      <div aria-hidden="true" inert>
        {fallback}
      </div>
    </>
  )
}

/** Does nothing: for the buttons in a loading skeleton, which can't be used. */
export const noop = () => {}
