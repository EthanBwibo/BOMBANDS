'use client'

import { useEffect, useRef, useState } from 'react'

/** Copies `text` to the clipboard. Returns false if the browser refused. */
export async function shareResult(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

/** Button that copies a result to the clipboard and briefly shows "Copied!". */
export default function ShareButton({ getText, label = 'Share Results' }: { getText: () => string; label?: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
  }, [])

  async function handleClick() {
    const ok = await shareResult(getText())
    setState(ok ? 'copied' : 'failed')
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => setState('idle'), 2000)
  }

  return (
    <button
      onClick={handleClick}
      className="px-4 py-2 rounded-xl bg-brand text-white font-semibold transition hover:brightness-110 btn-piece"
    >
      {state === 'copied' ? 'Copied!' : state === 'failed' ? 'Copy failed' : label}
    </button>
  )
}
