import { extractArticleFromPage } from '../content/extract'
import { setPendingCapture } from '../lib/pendingCapture'

/**
 * MV3 service worker.
 *
 * Two jobs:
 *
 *   1. Make the toolbar icon open the side panel. Chrome does not do this by default —
 *      without `setPanelBehavior`, clicking the action opens nothing unless a popup is
 *      declared, and the spec requires the sidebar to be the primary surface.
 *   2. Host the right-click "Clip with Annotated" entry, which is the capture path that
 *      always works. See `CONTEXT_MENU_ID` below for why it is not merely a convenience.
 *
 * This worker stays thin. Anything long-running (clip extraction, Phase 4) must go to the
 * backend: MV3 terminates idle service workers after ~30s, so a job held here would be
 * killed mid-flight.
 */

const CONTEXT_MENU_ID = 'annotated-clip-selection'

function openPanelOnActionClick() {
  chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch((error) => console.error('[annotated] setPanelBehavior failed', error))
}

/**
 * The right-click entry.
 *
 * This is not a nicety on top of the panel's own Capture button — it is the only path with
 * no failure mode. Chrome grants `activeTab` when the user "clicks an action button,
 * executes a context menu item, uses a keyboard shortcut, or accepts an omnibox
 * suggestion", and revokes it on navigation. A click *inside the side panel* is not on
 * that list. So the panel's button works only while the grant from opening the panel is
 * still live on the current tab; a context-menu click mints a fresh grant every time.
 *
 * `contexts: ['selection']` means it only appears when text is selected, which is also the
 * only time it would do anything.
 */
function createContextMenu() {
  // `create` throws on a duplicate id, and onInstalled fires again on every update.
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: CONTEXT_MENU_ID,
      title: 'Clip with Annotated',
      contexts: ['selection'],
    })
  })
}

chrome.runtime.onInstalled.addListener(() => {
  openPanelOnActionClick()
  createContextMenu()
})

// onInstalled only fires on install/update. The service worker also restarts on demand
// after being torn down, and both settings are persistent — but re-applying them on
// startup costs nothing and guards against a lost setting after a profile restore.
chrome.runtime.onStartup.addListener(() => {
  openPanelOnActionClick()
  createContextMenu()
})

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId !== CONTEXT_MENU_ID || !tab?.id) return
  void handleContextMenuClip(info, tab)
})

async function handleContextMenuClip(
  info: chrome.contextMenus.OnClickData,
  tab: chrome.tabs.Tab,
): Promise<void> {
  const tabId = tab.id
  if (tabId === undefined) return

  // Open the panel FIRST, and without awaiting anything before it.
  //
  // `sidePanel.open()` may only be called in response to a user gesture, and Chrome ties
  // that to the current task — an `await` before this line spends the gesture and the call
  // rejects with "may only be called in response to a user gesture", which reads like a
  // permissions bug and is not one.
  const opening = chrome.sidePanel
    .open({ tabId })
    .catch((error) => console.error('[annotated] sidePanel.open failed', error))

  let capture
  try {
    const [injection] = await chrome.scripting.executeScript({
      target: { tabId, frameIds: info.frameId !== undefined ? [info.frameId] : undefined },
      func: extractArticleFromPage,
    })
    capture = injection?.result
  } catch (error) {
    // Injection is refused on pages no extension may touch — the Web Store, chrome://,
    // PDFs. `info.selectionText` still holds what the user highlighted, so a clip with no
    // metadata beats no clip at all.
    console.warn('[annotated] extractor injection failed, falling back to selectionText', error)
  }

  if (!capture) {
    if (!info.selectionText || !info.pageUrl) return
    let host = ''
    try {
      host = new URL(info.pageUrl).hostname
    } catch {
      // Leave it blank rather than guessing; the landing page renders a blank host fine.
    }
    capture = { url: info.pageUrl, host, selectionText: info.selectionText }
  }

  await setPendingCapture(capture)
  await opening
}
