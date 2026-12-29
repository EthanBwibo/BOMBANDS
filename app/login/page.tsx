'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase, AUTH_UNAVAILABLE_MESSAGE } from '@/lib/supabaseClient'
import { authErrorMessage } from '@/lib/authErrors'
import ResendConfirmation from '@/components/ResendConfirmation'

export default function LoginPage() {
  const router = useRouter()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [unconfirmed, setUnconfirmed] = useState(false)

  function validate(): string | null {
    if (!email.trim()) return 'Email is required'
    if (!password) return 'Password is required'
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
    setUnconfirmed(false)
    const { error: loginError } = await supabase.auth.signInWithPassword({ email, password })
    setLoading(false)

    if (loginError) {
      setError(authErrorMessage(loginError))
      setUnconfirmed(loginError.code === 'email_not_confirmed')
      return
    }

    router.push('/')
  }

  return (
    <main className="flex justify-center p-6">
      <div className="w-full max-w-sm flex flex-col gap-4 border-2 border-gray-900/10 dark:border-white/10 rounded-3xl bg-white/90 dark:bg-gray-900/90 p-6 sm:p-8 piece">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white text-center">Log in</h1>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <input
            type="email"
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="px-3 py-2 rounded-full border-2 font-semibold border-gray-400 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
          />
          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="px-3 py-2 rounded-full border-2 font-semibold border-gray-400 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-900 dark:text-white"
          />

          <Link href="/forgot-password" className="self-end text-sm text-blue-600 dark:text-blue-400 underline underline-offset-2 hover:no-underline">
            Forgot password?
          </Link>

          {error && <p role="alert" className="text-red-600 dark:text-red-400 text-sm">{error}</p>}
          {unconfirmed && <ResendConfirmation email={email} />}

          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2 rounded-xl bg-brand text-white font-semibold transition hover:brightness-110 disabled:opacity-50 btn-piece"
          >
            {loading ? 'Logging in...' : 'Log in'}
          </button>
        </form>

        <p className="text-sm text-center text-gray-600 dark:text-gray-400">
          Don&apos;t have an account?{' '}
          <Link href="/signup" className="text-blue-600 dark:text-blue-400 underline underline-offset-2 hover:no-underline">
            Sign up
          </Link>
        </p>
      </div>
    </main>
  )
}