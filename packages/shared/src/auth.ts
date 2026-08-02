/**
 * Auth types shared by the side panel and the web app.
 *
 * The provider list itself lives in `limits.ts` alongside the other spec constants,
 * because "X or Google only" is a bounty requirement in exactly the same sense that
 * "90 seconds" is — not an implementation detail. Import `AuthProvider` from there.
 */

import type { AuthProvider } from './limits'

/**
 * The subset of a signed-in user the product actually renders.
 *
 * Deliberately not the provider's raw profile: X and Google disagree about field names
 * and about which fields exist at all, and both return far more than we need. Normalizing
 * at the boundary means the panel, the annotation landing page, and the feed all read the
 * same shape regardless of how someone signed in.
 */
export interface SessionUser {
  /** Stable id from Supabase's `auth.users`, and the foreign key everything else uses. */
  id: string
  provider: AuthProvider
  /** Best available human name. Falls back to the handle, then to a generic label. */
  displayName: string
  /** `@name` where the provider has one — X always, Google never. */
  handle?: string
  avatarUrl?: string
}

/**
 * What the panel is allowed to be doing at any moment.
 *
 * `unknown` is separate from `signedOut` on purpose: on mount we have not yet read
 * storage, and showing the sign-in screen during that window makes an already-signed-in
 * user flash an auth prompt on every panel open.
 */
export type AuthStatus = 'unknown' | 'signedOut' | 'signedIn'

/**
 * Normalizes a provider's profile claims into a `SessionUser`.
 *
 * Supabase exposes provider claims under `user_metadata`, but the keys differ:
 * Google sends `name` / `picture`, X sends `full_name` / `user_name` / `avatar_url`.
 * Both are checked rather than branching on provider, because a provider adding a field
 * should not require a code change here.
 */
export function toSessionUser(
  id: string,
  provider: AuthProvider,
  metadata: Record<string, unknown>,
): SessionUser {
  const str = (key: string): string | undefined => {
    const value = metadata[key]
    return typeof value === 'string' && value.trim() ? value.trim() : undefined
  }

  const handle = str('user_name') ?? str('preferred_username')

  return {
    id,
    provider,
    displayName: str('full_name') ?? str('name') ?? handle ?? 'Annotated user',
    handle,
    avatarUrl: str('avatar_url') ?? str('picture'),
  }
}
