'use client'

import { useCallback, useState } from 'react'

/**
 * Screen-reader announcements for a game: call `announce` with what just
 * happened ("Letter E is in the word") and render <LiveRegion> once.
 */
export function useAnnouncer() {
  const [message, setMessage] = useState('')
  const announce = useCallback((text: string) => {
    // A trailing non-breaking space alternates so the same message is read again.
    setMessage((prev) => (prev === text ? `${text}\u00A0` : text))
  }, [])
  return { message, announce }
}

export default function LiveRegion({ message }: { message: string }) {
  return (
    <p className="sr-only" aria-live="polite" aria-atomic="true">
      {message}
    </p>
  )
}
