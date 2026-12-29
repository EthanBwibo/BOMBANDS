import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

/**
 * Null when the Supabase env vars are missing, so the games still build and
 * run without them; only the account features are switched off.
 */
export const supabase: SupabaseClient | null = url && anonKey ? createClient(url, anonKey) : null

export const AUTH_UNAVAILABLE_MESSAGE = 'Accounts are unavailable right now. You can still play every game.'
