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
 */
export default function ClientOnly({ children }: { children: React.ReactNode }) {
  const isClient = useIsClient()
  if (!isClient) {
    return (
      <main className="flex justify-center p-6">
        <p className="text-sm text-gray-500 dark:text-gray-400">Loading…</p>
      </main>
    )
  }
  return <>{children}</>
}
