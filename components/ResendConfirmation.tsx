'use client'

import { useState } from 'react'
import { supabase } from '@/lib/supabaseClient'
import { siteUrl } from '@/lib/basePath'
import { authErrorMessage } from '@/lib/authErrors'

/** Sends the sign-up confirmation email again. */
export default function ResendConfirmation({ email }: { email: string }) {
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [error, setError] = useState('')

  async function resend() {
    if (!supabase) return
    setState('sending')
    setError('')
    const { error: resendError } = await supabase.auth.resend({
      type: 'signup',
      email: email.trim(),
      options: { emailRedirectTo: siteUrl('/') },
    })
    if (resendError) {
      setState('idle')
      setError(authErrorMessage(resendError))
      return
    }
    setState('sent')
  }

  return (
    <div className="flex flex-col gap-1 text-sm">
      {state === 'sent' ? (
        <p role="status" className="text-green-700 dark:text-green-400">
          Sent! Check your inbox (and spam folder) for a new link.
        </p>
      ) : (
        <button
          type="button"
          onClick={resend}
          disabled={state === 'sending'}
          className="self-start text-blue-600 dark:text-blue-400 underline underline-offset-2 hover:no-underline disabled:opacity-50"
        >
          {state === 'sending' ? 'Sending...' : 'Resend confirmation email'}
        </button>
      )}
      {error && <p role="alert" className="text-red-600 dark:text-red-400">{error}</p>}
    </div>
  )
}
