import type { AuthProvider } from '@annotated/shared'
import { supabase } from '../../lib/supabase'

/**
 * OAuth sign-in from an MV3 side panel.
 *
 * A side panel cannot host the consent screen itself: Google and X both refuse to render
 * in an iframe, and neither will redirect to a `chrome-extension://` origin. The way
 * through is `chrome.identity.launchWebAuthFlow`, which opens a real browser window at a
 * real origin and hands back the final redirect URL.
 *
 * The flow, in three hops:
 *
 *   1. Ask supabase-js for the authorize URL instead of navigating to it
 *      (`skipBrowserRedirect`). This also stores the PKCE code verifier.
 *   2. `launchWebAuthFlow` runs the consent, follows the provider → Supabase callback,
 *      and resolves once the browser lands on our `chromiumapp.org` redirect.
 *   3. Exchange the returned `code` for a session, which persists via the
 *      `chrome.storage.local` adapter.
 *
 * Step 3 is a `code`, not a `#access_token`, because the client sets `flowType: 'pkce'`.
 * That is an explicit choice, not the library default — supabase-js 2.111.0 still
 * defaults to `implicit`. The two are mutually exclusive: under implicit there is no
 * `code` to exchange, and under PKCE there is no fragment to read. If sign-in ever
 * completes consent and then fails here, check `flowType` in `lib/supabase.ts` first.
 */

/**
 * Supabase's provider id for X is `x`, not `twitter`. Measured 2026-08-03 against the
 * live project, not assumed:
 *
 *   /auth/v1/authorize?provider=twitter  -> 302 to `/`            (rejected)
 *   /auth/v1/authorize?provider=x        -> 302 to x.com/i/oauth2 (correct)
 *
 * This is worth stating because `/auth/v1/settings` still REPORTS the legacy key —
 * it answers `"twitter": true` for an enabled X provider — so the read side and the
 * request side disagree, and following the read side sends you to a dead end that
 * looks like a credential fault. The same split exists in the Management API, where
 * `external_x_*` and `external_twitter_*` are separate keys.
 *
 * `Provider` in supabase-js 2.111.0 accepts both spellings, so nothing here forces the
 * choice — it has to be verified against the running project, and it was.
 */
const SUPABASE_PROVIDER: Record<AuthProvider, 'google' | 'x'> = {
  google: 'google',
  x: 'x',
}

export class SignInCancelled extends Error {
  constructor() {
    super('Sign-in was cancelled')
    this.name = 'SignInCancelled'
  }
}

export async function signInWith(provider: AuthProvider): Promise<void> {
  if (typeof chrome === 'undefined' || !chrome.identity) {
    throw new Error('Sign-in requires the extension context — chrome.identity is unavailable.')
  }

  // `https://<extension-id>.chromiumapp.org/`. Chrome never actually loads this URL; it
  // watches for navigation to it and resolves the flow. It must be listed in Supabase
  // under Authentication → URL Configuration → Redirect URLs, or Supabase refuses to
  // redirect back and the flow dead-ends after consent.
  const redirectTo = chrome.identity.getRedirectURL()

  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: SUPABASE_PROVIDER[provider],
    options: { redirectTo, skipBrowserRedirect: true },
  })
  if (error) throw error
  if (!data.url) throw new Error('Supabase returned no authorize URL')

  const redirectUrl = await launchWebAuthFlow(data.url)

  const code = new URL(redirectUrl).searchParams.get('code')
  if (!code) {
    // Providers report a refusal by redirecting back with an error rather than failing
    // the request, so this is the branch a denied consent lands in.
    const description =
      new URL(redirectUrl).searchParams.get('error_description') ??
      new URL(redirectUrl).searchParams.get('error') ??
      'no authorization code in the redirect'
    throw new Error(`Sign-in failed: ${description}`)
  }

  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code)
  if (exchangeError) throw exchangeError
}

/**
 * Promise wrapper over the callback-style `launchWebAuthFlow`.
 *
 * Closing the window is a normal user action, not a failure, but Chrome reports it the
 * same way as a real error — through `runtime.lastError` with a message about the flow
 * not completing. Mapping it to `SignInCancelled` lets the panel stay quiet instead of
 * showing an error banner to someone who simply changed their mind.
 *
 * The wording is Chrome's, not ours, so match it loosely. Chromium's
 * `identity_constants.cc` is the source of truth, and the string it uses when the user
 * closes the auth window is `kUserRejected` — **"The user did not approve access."**,
 * which matches none of the phrasings you would guess at. The patterns below are
 * deliberately broad for that reason.
 *
 * Everything else there is a genuine fault worth surfacing: `kPageLoadFailure`
 * ("Authorization page could not be loaded.") and "Invalid redirect URL." both mean the
 * flow is misconfigured, and silencing those would hide the single most likely setup bug.
 */
function launchWebAuthFlow(url: string): Promise<string> {
  return new Promise((resolve, reject) => {
    chrome.identity.launchWebAuthFlow({ url, interactive: true }, (redirectUrl) => {
      const lastError = chrome.runtime.lastError
      if (lastError || !redirectUrl) {
        const message = lastError?.message ?? ''
        if (/cancel|did not approve|reject|closed by the user|did not complete/i.test(message)) {
          reject(new SignInCancelled())
        } else {
          reject(new Error(message || 'The sign-in window closed unexpectedly'))
        }
        return
      }
      resolve(redirectUrl)
    })
  })
}

export async function signOut(): Promise<void> {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}
