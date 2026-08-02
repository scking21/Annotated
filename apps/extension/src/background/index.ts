/**
 * MV3 service worker.
 *
 * Its only job in Phase 0 is to make the toolbar icon open the side panel. Chrome does
 * not do this by default — without `setPanelBehavior`, clicking the action opens nothing
 * unless a popup is declared, and the spec requires the sidebar to be the primary
 * surface.
 *
 * This worker is deliberately thin. Anything long-running (clip extraction, Phase 4)
 * must go to the backend: MV3 terminates idle service workers after ~30s, so a job held
 * here would be killed mid-flight.
 */

chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch((error) => console.error('[annotated] setPanelBehavior failed', error))
})

// onInstalled only fires on install/update. The service worker also restarts on demand
// after being torn down, and the behavior setting is persistent — but setting it again on
// startup costs nothing and guards against a lost setting after a profile restore.
chrome.runtime.onStartup.addListener(() => {
  chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch((error) => console.error('[annotated] setPanelBehavior failed', error))
})
