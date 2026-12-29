'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@/components/AuthProvider'
import ClientOnly from '@/components/game/ClientOnly'
import { supabase, AUTH_UNAVAILABLE_MESSAGE } from '@/lib/supabaseClient'
import { authErrorMessage } from '@/lib/authErrors'

const CARD =
  'w-full max-w-sm flex flex-col gap-4 border border-gray-300 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-black/40 p-6 sm:p-8 shadow-lg'
const INPUT =
  'px-3 py-2 rounded border border-gray-400 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white'
const BUTTON =
  'px-4 py-2 rounded bg-gray-900 text-white dark:bg-white dark:text-black font-semibold text-center transition active:scale-95 hover:brightness-110 disabled:opacity-50'

/**
 * Supabase leaves an error in the address when a reset link is expired or
 * already used (and clears the address when the link works).
 */
function linkErrorFromUrl(): string | null {
  const params = new URLSearchParams(window.location.hash.slice(1))
  new URLSearchParams(window.location.search).forEach((value, key) => params.set(key, value))
  if (!params.get('error') && !params.get('error_code') && !params.get('error_description')) return null
  if (params.get('error_code') === 'otp_expired') return 'This reset link has expired or has already been used.'
  return params.get('error_description')?.replace(/\+/g, ' ') ?? 'This reset link is not valid.'
}

function UpdatePasswordForm() {
  const { user, loading } = useAuth()
  const [linkError] = useState(linkErrorFromUrl)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (password.length < 6) return setError('Password must be at least 6 characters')
    if (password !== confirmPassword) return setError('Passwords do not match')
    if (!supabase) return setError(AUTH_UNAVAILABLE_MESSAGE)

    setSaving(true)
    setError('')
    const { error: updateError } = await supabase.auth.updateUser({ password })
    setSaving(false)
    if (updateError) return setError(authErrorMessage(updateError))
    setDone(true)
  }

  if (done) {
    return (
      <div className={CARD}>
        <h1 className="text-xl font-bold text-gray-900 dark:text-white text-center">Password updated</h1>
        <p role="status" className="text-sm text-center text-gray-700 dark:text-gray-300">
          You&apos;re logged in with your new password.
        </p>
        <Link href="/" className={BUTTON}>Back to the games</Link>
      </div>
    )
  }

  if (loading) {
    return (
      <div className={CARD}>
        <p className="text-sm text-center text-gray-600 dark:text-gray-400">Checking your link...</p>
      </div>
    )
  }

  // No session: the link failed, or the page was opened without one.
  if (!user) {
    return (
      <div className={CARD}>
        <h1 className="text-xl font-bold text-gray-900 dark:text-white text-center">Link not valid</h1>
        <p role="alert" className="text-sm text-center text-gray-700 dark:text-gray-300">
          {linkError ?? 'Open the reset link from your email to set a new password.'}
        </p>
        <Link href="/forgot-password" className={BUTTON}>Send a new link</Link>
      </div>
    )
  }

  return (
    <div className={CARD}>
      <h1 className="text-xl font-bold text-gray-900 dark:text-white text-center">Set a new password</h1>
      <p className="text-sm text-center text-gray-600 dark:text-gray-400">for {user.email}</p>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <input
          type="password"
          placeholder="New password"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={INPUT}
        />
        <input
          type="password"
          placeholder="Confirm new password"
          autoComplete="new-password"
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          className={INPUT}
        />
        {error && <p role="alert" className="text-red-600 dark:text-red-400 text-sm">{error}</p>}
        <button type="submit" disabled={saving} className={BUTTON}>
          {saving ? 'Saving...' : 'Save new password'}
        </button>
      </form>
    </div>
  )
}

export default function UpdatePasswordPage() {
  return (
    <main className="flex justify-center p-6">
      <ClientOnly>
        <UpdatePasswordForm />
      </ClientOnly>
    </main>
  )
}
