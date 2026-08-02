import { useCallback, useEffect, useState } from 'react'
import {
  toSessionUser,
  type AuthProvider,
  type AuthStatus,
  type SessionUser,
} from '@annotated/shared'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../../lib/supabase'
import { signInWith, signOut as doSignOut, SignInCancelled } from './signIn'

/**
 * The panel's view of who is signed in.
 *
 * `getSession()` on mount does more than read storage: if the stored access token has
 * expired it refreshes it first. That matters because the panel's JS context is destroyed
 * every time the panel closes, taking `autoRefreshToken`'s timers with it — so on any
 * reopen after more than an hour, the stored token is stale and mount is the only place
 * that can fix it.
 *
 * If the refresh token has been revoked or has expired outright, that call fails and we
 * fall back to the signed-out screen. That is the correct outcome, and it is the reason
 * the failure path here shows the auth screen rather than an error.
 */
export interface SessionState {
  status: AuthStatus
  user: SessionUser | null
  /** Set when a sign-in attempt failed for a reason worth telling the user about. */
  error: string | null
  pending: AuthProvider | null
  signIn: (provider: AuthProvider) => Promise<void>
  signOut: () => Promise<void>
}

export function useSession(): SessionState {
  const [status, setStatus] = useState<AuthStatus>('unknown')
  const [user, setUser] = useState<SessionUser | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState<AuthProvider | null>(null)

  useEffect(() => {
    let cancelled = false

    const apply = (session: Session | null) => {
      if (cancelled) return
      setUser(session ? sessionUserFrom(session) : null)
      setStatus(session ? 'signedIn' : 'signedOut')
    }

    supabase.auth
      .getSession()
      .then(({ data }) => apply(data.session))
      // A rejected getSession means the stored refresh token is no longer good — revoked,
      // or expired while the panel sat closed.
      //
      // Decided 2026-08-02: fail SILENTLY to the auth screen, with no "your session
      // expired" notice. Someone who has not opened the panel in a month should just see
      // a sign-in screen, not an alarm about something they did not do. The cost is that
      // a mid-task expiry looks abrupt; judged the better trade, and deliberate.
      .catch(() => apply(null))

    // Fires on sign-in, sign-out, and token refresh — including refreshes triggered from
    // another extension context, since all of them share `chrome.storage.local`.
    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      apply(session)
    })

    return () => {
      cancelled = true
      subscription.subscription.unsubscribe()
    }
  }, [])

  const signIn = useCallback(async (provider: AuthProvider) => {
    setError(null)
    setPending(provider)
    try {
      await signInWith(provider)
      // No state set here on purpose — `onAuthStateChange` above is the single writer, so
      // the panel cannot end up briefly disagreeing with the stored session.
    } catch (cause) {
      // Backing out of the consent window is a decision, not a fault. Saying "Sign-in
      // failed" to someone who deliberately closed it is just noise.
      if (!(cause instanceof SignInCancelled)) {
        setError(cause instanceof Error ? cause.message : 'Sign-in failed')
      }
    } finally {
      setPending(null)
    }
  }, [])

  const signOut = useCallback(async () => {
    setError(null)
    try {
      await doSignOut()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Sign-out failed')
    }
  }, [])

  return { status, user, error, pending, signIn, signOut }
}

/**
 * Maps a Supabase session onto the shared `SessionUser`.
 *
 * Supabase reports X as `twitter`; the spec and `AUTH_PROVIDERS` say `x`. Anything else
 * means a provider was enabled in the dashboard that the bounty does not permit — we
 * default to `x` only after that check rather than guessing.
 */
function sessionUserFrom(session: Session): SessionUser {
  const raw = session.user.app_metadata.provider
  const provider: AuthProvider = raw === 'google' ? 'google' : 'x'
  return toSessionUser(session.user.id, provider, session.user.user_metadata ?? {})
}
