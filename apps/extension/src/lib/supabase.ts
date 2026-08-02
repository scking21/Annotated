import { createClient, type SupportedStorage } from '@supabase/supabase-js'

/**
 * The Supabase client for the side panel.
 *
 * Two settings here are load-bearing and neither is the default.
 *
 * 1. `storage` — supabase-js persists the session to `localStorage` by default. That is
 *    wrong twice over: the spec forbids it, and an extension page's `localStorage` is a
 *    different store per context anyway. We back it with `chrome.storage.local`, which is
 *    private to the extension and, unlike `chrome.storage.session`, survives a browser
 *    restart. Session persistence across restarts is an explicit requirement.
 *
 * 2. `detectSessionInUrl: false` — that option exists for web apps that get redirected
 *    back to themselves with the auth response in the URL. The side panel is never
 *    navigated; `launchWebAuthFlow` hands us the redirect URL as a return value instead.
 *    Leaving it on makes supabase-js parse the panel's own static URL on every mount.
 *
 * 3. `flowType: 'pkce'` — set explicitly, and checked against the installed package
 *    rather than assumed. supabase-js 2.111.0's DEFAULT_AUTH_OPTIONS is
 *    `flowType: 'implicit'`, which returns tokens in a URL fragment and makes
 *    `exchangeCodeForSession` find nothing to exchange. PKCE is the better choice for an
 *    extension anyway — the authorization code is useless without the verifier held in
 *    our own storage — but the point of naming it here is that sign-in breaks silently if
 *    this default ever moves again. See `auth/signIn.ts`.
 */

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !anonKey) {
  // Failing here beats failing at the first click: a missing env var otherwise surfaces
  // as an opaque network error after the user has already been sent to a consent screen.
  throw new Error(
    'Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY. Copy apps/extension/.env.local.example to .env.local — see SETUP.md.',
  )
}

/**
 * `chrome.storage.local` as a supabase-js storage adapter.
 *
 * All three methods may return promises — `SupportedStorage` allows it, and supabase-js
 * awaits them. This is the same shape as the AsyncStorage adapter Supabase documents for
 * React Native, so no synchronous shim is needed.
 *
 * Guarded because the panel is also rendered outside an extension context — `vite dev`
 * and the design tooling — where `chrome.storage` does not exist. Without the fallback
 * the module throws on import and the panel never mounts, which would break the design
 * workflow that Phase 0 deliberately preserved.
 */
const memory = new Map<string, string>()

const chromeStorage: SupportedStorage = {
  async getItem(key) {
    if (!hasChromeStorage()) return memory.get(key) ?? null
    const result = await chrome.storage.local.get(key)
    return (result[key] as string | undefined) ?? null
  },
  async setItem(key, value) {
    if (!hasChromeStorage()) {
      memory.set(key, value)
      return
    }
    await chrome.storage.local.set({ [key]: value })
  },
  async removeItem(key) {
    if (!hasChromeStorage()) {
      memory.delete(key)
      return
    }
    await chrome.storage.local.remove(key)
  },
}

function hasChromeStorage(): boolean {
  return typeof chrome !== 'undefined' && chrome.storage?.local !== undefined
}

export const supabase = createClient(url, anonKey, {
  auth: {
    storage: chromeStorage,
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
    flowType: 'pkce',
  },
})
