import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { crx } from '@crxjs/vite-plugin'
// Explicit extension: Vite's forthcoming native config loader cannot resolve
// extensionless relative imports in the config file itself.
import manifest from './manifest.config.ts'

export default defineConfig({
  plugins: [react(), crx({ manifest })],
  server: {
    // CRXJS needs a stable port: its HMR client is baked into the extension's pages at
    // build time and cannot renegotiate a port the way a normal page can. The websocket
    // config itself is left to CRXJS — setting `server.hmr.*` here is deprecated in Vite
    // 8 and duplicates what the plugin already does.
    port: 5173,
    strictPort: true,
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
})
