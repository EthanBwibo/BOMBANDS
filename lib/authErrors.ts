import type { AuthError } from '@supabase/supabase-js'

/** Turns a Supabase auth error into a message a player can act on. */
export function authErrorMessage(error: AuthError): string {
  switch (error.code) {
    case 'invalid_credentials':
      return 'Incorrect email or password.'
    case 'email_not_confirmed':
      return 'Your email isn\'t confirmed yet. Open the link we sent when you signed up, then log in.'
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Too many attempts. Please wait a few minutes and try again.'
    case 'same_password':
      return 'That is your current password. Choose a different one.'
    case 'weak_password':
      return 'That password is too weak. Try a longer one.'
    case 'session_not_found':
    case 'session_expired':
      return 'Your reset link has expired. Request a new one.'
  }
  if (error.status === 429) return 'Too many attempts. Please wait a few minutes and try again.'
  return error.message || 'Something went wrong. Please try again.'
}
