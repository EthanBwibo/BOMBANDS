'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabaseClient'
import { setStatsUser } from '@/lib/stats'
import { basePath } from '@/lib/basePath'

type AuthContextType = {
  user: User | null
  session: Session | null
  loading: boolean
}

const AuthContext = createContext<AuthContextType>({ user: null, session: null, loading: true })

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  // Without a Supabase client there is no session to wait for.
  const [loading, setLoading] = useState(supabase !== null)

  useEffect(() => {
    if (!supabase) return

    // Keep the stats store pointed at the logged-in player (uploads local
    // results on login, loads the account's results from every device).
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setLoading(false)
      void setStatsUser(session?.user.id ?? null)
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      setSession(session)
      // A reset link can land on any page (Supabase falls back to the Site URL
      // when the requested page isn't allow-listed). Send the player on to
      // set their new password.
      const updatePath = `${basePath}/update-password`
      if (event === 'PASSWORD_RECOVERY' && !window.location.pathname.startsWith(updatePath)) {
        window.location.replace(updatePath)
      }
      // Deferred: Supabase advises against awaiting its own calls inside this callback.
      setTimeout(() => void setStatsUser(session?.user.id ?? null), 0)
    })

    return () => subscription.unsubscribe()
  }, [])

  return (
    <AuthContext.Provider value={{ user: session?.user ?? null, session, loading }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}