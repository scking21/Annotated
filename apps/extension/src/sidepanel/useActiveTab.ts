import { useEffect, useState } from 'react'
import { detectSource, type DetectedSource } from '@annotated/shared'

/**
 * Tracks the URL of the tab the user is looking at, and classifies it.
 *
 * The side panel is global, not per-tab: it stays mounted while the user switches tabs
 * and navigates. So a one-shot read on mount is wrong — the panel would show a stale
 * page. Three events have to be watched:
 *
 *   onActivated    — user switched to a different tab
 *   onUpdated      — the current tab navigated (URL changed in place)
 *   windows.onFocusChanged — user switched Chrome windows
 *
 * `chrome.tabs.query` returns no `url` for privileged pages (chrome://, the Web Store),
 * which `detectSource` classifies as `unsupported` rather than throwing.
 */
/**
 * True when running inside a real extension context. The panel is also rendered outside
 * Chrome — in `vite dev` for a quick look, and in design tooling — where `chrome.tabs`
 * does not exist. Without this guard the panel throws on mount in those contexts.
 */
function hasTabsApi(): boolean {
  return typeof chrome !== 'undefined' && chrome.tabs !== undefined
}

export function useActiveTab(): { source: DetectedSource | null; loading: boolean } {
  const [source, setSource] = useState<DetectedSource | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!hasTabsApi()) {
      setLoading(false)
      return
    }

    let cancelled = false

    async function read() {
      const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true })
      if (cancelled) return
      setSource(tab?.url ? detectSource(tab.url) : null)
      setLoading(false)
    }

    void read()

    const onActivated = () => void read()
    const onUpdated = (_id: number, change: chrome.tabs.OnUpdatedInfo, tab: chrome.tabs.Tab) => {
      // Only react to the active tab, and only when the URL actually moved.
      if (change.url && tab.active) void read()
    }
    const onFocusChanged = () => void read()

    chrome.tabs.onActivated.addListener(onActivated)
    chrome.tabs.onUpdated.addListener(onUpdated)
    chrome.windows.onFocusChanged.addListener(onFocusChanged)

    return () => {
      cancelled = true
      chrome.tabs.onActivated.removeListener(onActivated)
      chrome.tabs.onUpdated.removeListener(onUpdated)
      chrome.windows.onFocusChanged.removeListener(onFocusChanged)
    }
  }, [])

  return { source, loading }
}
