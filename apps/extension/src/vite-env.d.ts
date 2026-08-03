/// <reference types="vite/client" />

/**
 * Declares this extension's own env vars.
 *
 * `vite/client` types `import.meta.env` with an index signature, so without this a typo
 * like `VITE_SUPBASE_URL` would typecheck as `any` and only fail at runtime — after the
 * user has already been sent to a consent screen.
 */
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_ANON_KEY: string
  /** Origin of the deployed web app, used to build the public URL of a published clip. */
  readonly VITE_PUBLIC_WEB_URL: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
