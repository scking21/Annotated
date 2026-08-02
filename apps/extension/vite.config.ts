import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { crx } from '@crxjs/vite-plugin'
// Explicit extension: Vite's forthcoming native config loader cannot resolve
// extensionless relative imports in the config file itself.
import { buildManifest } from './manifest.config.ts'

export default defineConfig(({ mode }) => {
  // The manifest's `host_permissions` entry has to name the Supabase origin, which lives
  // in `.env.local`. Vite exposes those to client code but not to `process.env` during
  // config evaluation, so read them explicitly here.
  const env = loadEnv(mode, import.meta.dirname, 'VITE_')

  return {
    plugins: [react(), crx({ manifest: buildManifest(env.VITE_SUPABASE_URL) })],
    server: {
      // CRXJS needs a stable port: its HMR client is baked into the extension's pages at
      // build time and cannot renegotiate a port the way a normal page can. The websocket
      // config itself is left to CRXJS — setting `server.hmr.*` here is deprecated in
      // Vite 8 and duplicates what the plugin already does.
      port: 5173,
      strictPort: true,
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true,
    },
  }
})
