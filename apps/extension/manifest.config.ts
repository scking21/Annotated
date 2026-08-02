import { defineManifest } from '@crxjs/vite-plugin'

/**
 * MV3 manifest.
 *
 * `side_panel` is the whole point of the product — the bounty's first hard requirement is
 * that the sidebar, not a web app, is the primary surface.
 *
 * Permissions are deliberately minimal:
 *   sidePanel — open the native side panel
 *   tabs      — read the active tab's URL so the panel knows what page you're on
 *   storage   — persist the session (Phase 1)
 *
 * There are no host permissions yet. Content-script injection for article text selection
 * arrives in Phase 2 and will request `activeTab` rather than `<all_urls>`.
 */
export default defineManifest({
  manifest_version: 3,
  name: 'Annotated',
  description:
    'Clip and annotate media from anywhere on the web, then publish it back to the source.',
  version: '0.0.1',
  action: {
    default_title: 'Open Annotated',
  },
  permissions: ['sidePanel', 'tabs', 'storage'],
  side_panel: {
    default_path: 'src/sidepanel/index.html',
  },
  background: {
    service_worker: 'src/background/index.ts',
    type: 'module',
  },
})
