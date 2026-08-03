import type { ArticleCapture } from '@annotated/shared'

/**
 * The hand-off slot between the background worker and the side panel.
 *
 * The right-click path runs in the service worker, which has no UI; the panel that has to
 * show the result may not even be open yet. `chrome.storage.session` is the drop box
 * between them.
 *
 * **`session`, not `local`, and the reasoning is the exact inverse of Phase 1's.** The
 * session token went in `local` because it must survive a browser restart. A pending clip
 * must *not*: reopening Chrome tomorrow and finding a half-finished quote from yesterday's
 * article is confusing, and the source tab is long gone. In-memory is the feature here.
 *
 * It also happens to satisfy CHECKLIST.md §4's "side panel state survives tab switches
 * without losing an in-progress clip" — the panel's React state does not survive a tab
 * switch, but this does.
 */

export const PENDING_CAPTURE_KEY = 'annotated:pendingCapture'

/** Storage area, or `null` outside an extension context (`vite dev`, design tooling). */
function area(): chrome.storage.StorageArea | null {
  return typeof chrome !== 'undefined' && chrome.storage?.session ? chrome.storage.session : null
}

export async function setPendingCapture(capture: ArticleCapture): Promise<void> {
  await area()?.set({ [PENDING_CAPTURE_KEY]: capture })
}

export async function getPendingCapture(): Promise<ArticleCapture | null> {
  const store = area()
  if (!store) return null
  const result = await store.get(PENDING_CAPTURE_KEY)
  return (result[PENDING_CAPTURE_KEY] as ArticleCapture | undefined) ?? null
}

export async function clearPendingCapture(): Promise<void> {
  await area()?.remove(PENDING_CAPTURE_KEY)
}
