import { useState } from 'react'
import { localDayNumber } from './daily'

/**
 * Today's day number in the player's local time zone, fixed for the life of
 * the component. Use it to pick the daily puzzle. Client-only: render games
 * inside <ClientOnly>.
 */
export function useDailySeed(): number {
  const [day] = useState(() => localDayNumber())
  return day
}
