import { useCallback, useEffect, useState } from 'react'
import { normalizeSelection, type ArticleCapture } from '@annotated/shared'
import { extractArticleFromPage } from '../../content/extract'
import {
  clearPendingCapture,
  getPendingCapture,
  PENDING_CAPTURE_KEY,
} from '../../lib/pendingCapture'

/**
 * The pending clip.
 *
 * Two ways one arrives, and they are not equivalent:
 *
 *   1. **The panel's Capture button** — `captureFromActiveTab()` below. Direct, and the
 *      flow the spec describes ("the sidebar is the primary surface"). It depends on an
 *      `activeTab` grant that the panel itself cannot mint.
 *   2. **The right-click entry** — the background worker does the extraction and drops the
 *      result in `chrome.storage.session`, which this hook watches.
 *
 * ## The activeTab reality, since it dictates the error handling below
 *
 * Chrome grants `activeTab` when the user "clicks an action button, executes a context
 * menu item, uses a keyboard shortcut, or accepts an omnibox suggestion", and the grant
 * "is revoked when they navigate away or close the tab". **A click inside the side panel
 * is not on that list.**
 *
 * So opening the panel from the toolbar grants access to the tab that was active *then*,
 * and path 1 works — until the user switches tabs or the page navigates, at which point
 * `executeScript` rejects. The panel is global and long-lived, so that is a normal
 * Tuesday, not an edge case. When it happens we point at path 2 rather than showing the
 * raw Chrome error, because "Cannot access contents of the page" tells the user nothing
 * they can act on.
 */

export type CaptureError = { kind: 'needsGesture' | 'unsupported' | 'unknown'; message: string }

export interface CaptureState {
  capture: ArticleCapture | null
  capturing: boolean
  error: CaptureError | null
  captureFromActiveTab: () => Promise<void>
  discard: () => Promise<void>
  /** Lets the user correct metadata the page got wrong before publishing. */
  amend: (patch: Partial<ArticleCapture>) => void
}

function hasScripting(): boolean {
  return typeof chrome !== 'undefined' && chrome.scripting !== undefined
}

export function useCapture(): CaptureState {
  const [capture, setCapture] = useState<ArticleCapture | null>(null)
  const [capturing, setCapturing] = useState(false)
  const [error, setError] = useState<CaptureError | null>(null)

  // Watch the drop box. Read once on mount for the case where the right-click happened
  // before the panel rendered, and subscribe for the case where the panel was already
  // open — the panel does not remount when a context menu fires, so without the listener
  // a right-click into an open panel would appear to do nothing.
  useEffect(() => {
    let cancelled = false

    void getPendingCapture().then((pending) => {
      if (!cancelled && pending) {
        setCapture(pending)
        setError(null)
      }
    })

    if (typeof chrome === 'undefined' || !chrome.storage?.onChanged) return

    const onChanged = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string,
    ) => {
      if (areaName !== 'session' || !(PENDING_CAPTURE_KEY in changes)) return
      const next = changes[PENDING_CAPTURE_KEY]?.newValue as ArticleCapture | undefined
      if (next) {
        setCapture(next)
        setError(null)
      }
    }

    chrome.storage.onChanged.addListener(onChanged)
    return () => {
      cancelled = true
      chrome.storage.onChanged.removeListener(onChanged)
    }
  }, [])

  const captureFromActiveTab = useCallback(async () => {
    if (!hasScripting()) {
      setError({ kind: 'unsupported', message: 'Clipping only works inside Chrome.' })
      return
    }

    setCapturing(true)
    setError(null)
    try {
      const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true })
      if (!tab?.id) {
        setError({ kind: 'unsupported', message: 'No page to clip. Open an article first.' })
        return
      }

      const [injection] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: extractArticleFromPage,
      })
      const result = injection?.result

      if (!result) {
        setError({ kind: 'unknown', message: 'Could not read that page.' })
        return
      }
      if (!normalizeSelection(result.selectionText)) {
        setError({
          kind: 'unknown',
          message: 'Highlight the passage you want to clip, then try again.',
        })
        return
      }

      setCapture(result)
    } catch (cause) {
      setError(classify(cause))
    } finally {
      setCapturing(false)
    }
  }, [])

  const discard = useCallback(async () => {
    setCapture(null)
    setError(null)
    await clearPendingCapture()
  }, [])

  const amend = useCallback((patch: Partial<ArticleCapture>) => {
    setCapture((current) => (current ? { ...current, ...patch } : current))
  }, [])

  return { capture, capturing, error, captureFromActiveTab, discard, amend }
}

/**
 * Turns a Chrome injection failure into something the user can act on.
 *
 * The two cases look identical in the API and are completely different for the user:
 * a missing `activeTab` grant is fixed by right-clicking, while a restricted page can
 * never be clipped at all. Chrome's message is the only signal that distinguishes them.
 */
function classify(cause: unknown): CaptureError {
  const message = cause instanceof Error ? cause.message : String(cause)

  if (/chrome:\/\/|chrome-extension:\/\/|Web Store|extension gallery|edge:\/\//i.test(message)) {
    return {
      kind: 'unsupported',
      message: 'Chrome does not allow extensions to read this page.',
    }
  }

  if (/cannot access|permission|host permission|activeTab/i.test(message)) {
    return {
      kind: 'needsGesture',
      message:
        'Right-click your selection and choose “Clip with Annotated”. Chrome only grants page access when you invoke the extension from the page itself.',
    }
  }

  return { kind: 'unknown', message: message || 'Could not read that page.' }
}
