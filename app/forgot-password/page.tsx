'use client'

import { useState } from 'react'
import Link from 'next/link'
import { supabase, AUTH_UNAVAILABLE_MESSAGE } from '@/lib/supabaseClient'
import { siteUrl } from '@/lib/basePath'
import { authErrorMessage } from '@/lib/authErrors'

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [error, setError] = useState('')
  const [sent, setSent] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Enter a valid email address')
      return
    }
    if (!supabase) {
      setError(AUTH_UNAVAILABLE_MESSAGE)
      return
    }

    setLoading(true)
    setError('')
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: siteUrl('/update-password'),
    })
    setLoading(false)

    if (resetError) {
      setError(authErrorMessage(resetError))
      return
    }
    setSent(true)
  }

  return (
    <main className="flex justify-center p-6">
      <div className="w-full max-w-sm flex flex-col gap-4 border border-gray-300 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-black/40 p-6 sm:p-8 shadow-lg">
        <h1 className="text-xl font-bold text-gray-900 dark:text-white text-center">Reset your password</h1>

        {sent ? (
          <div role="status" className="flex flex-col gap-2 text-sm text-gray-700 dark:text-gray-300">
            {/* Same message whether or not the email has an account, so the
                page can't be used to find out who has signed up. */}
            <p>
              If an account exists for <strong>{email.trim()}</strong>, we&apos;ve sent it a link to set a new password.
            </p>
            <p>It can take a few minutes. Check your spam folder too.</p>
            <button
              type="button"
              onClick={() => setSent(false)}
              className="self-start text-blue-600 dark:text-blue-400 underline underline-offset-2 hover:no-underline"
            >
              Use a different email
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-3">
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Enter the email you signed up with and we&apos;ll send you a link to set a new password.
            </p>
            <input
              type="email"
              placeholder="Email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="px-3 py-2 rounded border border-gray-400 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
            />

            {error && <p role="alert" className="text-red-600 dark:text-red-400 text-sm">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded bg-gray-900 text-white dark:bg-white dark:text-black font-semibold transition active:scale-95 hover:brightness-110 disabled:opacity-50"
            >
              {loading ? 'Sending...' : 'Send reset link'}
            </button>
          </form>
        )}

        <p className="text-sm text-center text-gray-600 dark:text-gray-400">
          Remembered it?{' '}
          <Link href="/login" className="text-blue-600 dark:text-blue-400 underline underline-offset-2 hover:no-underline">
            Log in
          </Link>
        </p>
      </div>
    </main>
  )
}
