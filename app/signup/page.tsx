'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase, AUTH_UNAVAILABLE_MESSAGE } from '@/lib/supabaseClient'
import { siteUrl } from '@/lib/basePath'
import { authErrorMessage } from '@/lib/authErrors'
import ResendConfirmation from '@/components/ResendConfirmation'

export default function SignupPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [checkEmail, setCheckEmail] = useState(false)

  function validate(): string | null {
    if (!email.trim()) return 'Email is required'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Enter a valid email address'
    if (password.length < 6) return 'Password must be at least 6 characters'
    if (password !== confirmPassword) return 'Passwords do not match'
    return null
  }

    async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const validationError = validate()
    if (validationError) {
        setError(validationError)
        return
    }
    if (!supabase) {
        setError(AUTH_UNAVAILABLE_MESSAGE)
        return
    }

    setLoading(true)
    setError('')
    const { data, error: signupError } = await supabase.auth.signUp({
      email,
      password,
      // The confirmation link brings the player back to the site they signed up on.
      options: { emailRedirectTo: siteUrl('/') },
    })
    setLoading(false)

    if (signupError) {
        if (signupError.message.toLowerCase().includes('already registered')) {
        setError('An account with this email already exists. Try logging in instead.')
        } else {
        setError(authErrorMessage(signupError))
        }
        return
    }

    // Email confirmation is ON and this email is already registered —
    // Supabase returns no error but an empty identities array as the signal
    if (data.user && data.user.identities && data.user.identities.length === 0) {
        setError('An account with this email already exists. Try logging in instead.')
        return
    }

    // With email confirmation on, there is no session until the link is opened.
    if (!data.session) {
        setCheckEmail(true)
        return
    }
    router.push('/')
    }

  return (
    <main className="flex justify-center p-6">
      <div className="w-full max-w-sm flex flex-col gap-4 border border-gray-300 dark:border-gray-700 rounded-xl bg-gray-50 dark:bg-black/40 p-6 sm:p-8 shadow-lg">
        <h1 className="text-xl font-bold text-gray-900 dark:text-white text-center">
          {checkEmail ? 'Confirm your email' : 'Sign up'}
        </h1>

        {checkEmail ? (
          <div role="status" className="flex flex-col gap-3 text-sm text-gray-700 dark:text-gray-300">
            <p className="text-3xl text-center" aria-hidden="true">📧</p>
            <p>
              We&apos;ve sent a confirmation link to <strong>{email.trim()}</strong>.
            </p>
            <p className="rounded border border-amber-400/60 bg-amber-50 dark:bg-amber-900/20 p-3 text-amber-900 dark:text-amber-200">
              <strong>You can&apos;t log in until you confirm.</strong> Open the link in the email to activate
              your account. It can take a few minutes; check your spam folder too.
            </p>
            <ResendConfirmation email={email} />
            <Link
              href="/login"
              className="px-4 py-2 rounded bg-gray-900 text-white dark:bg-white dark:text-black font-semibold text-center transition active:scale-95 hover:brightness-110"
            >
              I&apos;ve confirmed, log in
            </Link>
          </div>
        ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <p className="text-sm text-gray-600 dark:text-gray-400">
            We&apos;ll email you a link to confirm your address. You&apos;ll need to open it before you can log in.
          </p>
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="px-3 py-2 rounded border border-gray-400 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="px-3 py-2 rounded border border-gray-400 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
          />
          <input
            type="password"
            placeholder="Confirm password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            className="px-3 py-2 rounded border border-gray-400 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
          />

          {error && <p role="alert" className="text-red-600 dark:text-red-400 text-sm">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2 rounded bg-gray-900 text-white dark:bg-white dark:text-black font-semibold transition active:scale-95 hover:brightness-110 disabled:opacity-50"
          >
            {loading ? 'Creating account...' : 'Sign up'}
          </button>
        </form>
        )}

        {!checkEmail && (
          <p className="text-sm text-center text-gray-600 dark:text-gray-400">
            Already have an account?{' '}
            <Link href="/login" className="text-blue-600 dark:text-blue-400 underline underline-offset-2 hover:no-underline">
              Log in
            </Link>
          </p>
        )}
      </div>
    </main>
  )
}