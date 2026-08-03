import { createClient } from '@supabase/supabase-js'

/**
 * The web app's Supabase client. Anonymous, read-only in practice, server-side.
 *
 * ## Why this is not `@supabase/ssr`
 *
 * That package exists to shuttle auth cookies between a browser session and server
 * rendering. This surface has no sign-in: authentication happens entirely in the side
 * panel, and annotation landing pages are public by requirement — CHECKLIST.md §6 asks
 * that they be "viewable without an account", which is also the premise of sharing one.
 *
 * So every read here is anonymous, governed by the `annotations_select_public` and
 * `profiles_select_public` RLS policies. Adding a cookie-aware client would mean carrying
 * a dependency to manage a session that does not exist. Revisit when the web surface
 * gains auth — not before.
 *
 * ## Why the module is safe to share across requests
 *
 * The caveat that forces a per-request client in `@supabase/ssr` is cookie state: two
 * concurrent requests must not see each other's session. This client holds no session at
 * all, so a module-level instance is correct and avoids rebuilding it on every render.
 */

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

if (!url || !anonKey) {
  throw new Error(
    'Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY. Copy apps/web/.env.local.example to .env.local — see SETUP.md.',
  )
}

export const supabase = createClient(url, anonKey, {
  auth: {
    // All three off deliberately. There is no user to persist, nothing to refresh, and no
    // redirect carrying an auth response — leaving them on makes a server-rendered page
    // reach for storage that does not exist in Node.
    persistSession: false,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
})

/**
 * The public origin, used to build absolute URLs for Open Graph metadata.
 *
 * Falls back to Vercel's own injected origin so a preview deployment unfurls as itself
 * rather than as production. `VERCEL_URL` carries no scheme.
 */
export function siteOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL
  if (configured) return configured.replace(/\/+$/, '')
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`
  return 'http://localhost:3000'
}
