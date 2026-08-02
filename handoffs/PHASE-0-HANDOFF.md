# Phase 0 Handoff — Foundation

Written 2026-08-02. Self-contained: the next session starts cold.

Read [PLAN.md](../PLAN.md) for the phase list and session protocol, and
[CHECKLIST.md](../CHECKLIST.md) for the authoritative spec boxes.

---

## 1. Phase completed

**Phase 0 — Foundation.** The repo did not exist before this session; the directory was
empty.

What exists now: an npm-workspaces monorepo with a working MV3 side panel that reads the
active tab's URL, classifies it into one of the three spec source types, and accepts a
pasted URL as an alternative source. Plus a Next.js app that builds and imports the shared
spec limits, and a test suite pinning the bounty's pass/fail numbers.

No auth, no clipping, no publishing, no feed. Those are Phases 1–5.

## 2. State of the repo

```
.
├── CHECKLIST.md                 # authoritative spec checklist — the win condition
├── PLAN.md                      # phases, session protocol, stack, open decisions
├── package.json                 # npm workspaces root
├── handoffs/PHASE-0-HANDOFF.md  # this file
├── apps/
│   ├── extension/               # MV3 side panel — the primary surface
│   │   ├── manifest.config.ts   # CRXJS manifest: sidePanel/tabs/storage, no host perms
│   │   ├── vite.config.ts       # Vite 8 + CRXJS 2.7.1 + React
│   │   └── src/
│   │       ├── background/index.ts        # service worker: opens panel on action click
│   │       └── sidepanel/
│   │           ├── index.html, main.tsx
│   │           ├── SidePanel.tsx          # the panel UI
│   │           ├── useActiveTab.ts        # tracks the active tab's URL
│   │           └── sidepanel.css          # PLACEHOLDER — see §6
│   └── web/                     # Next.js 16 App Router; one placeholder route
└── packages/
    └── shared/src/
        ├── limits.ts            # 90s / 240p / auth providers — single source of truth
        ├── source.ts            # detectSource(): youtube | podcast | article | unsupported
        └── source.test.ts       # 9 tests, incl. the pass/fail ceiling assertions
```

`apps/worker` deliberately does not exist yet — it is created in Phase 4. An empty
placeholder directory would make the repo lie about its own state.

**Versions installed:** Node 26.3.0, npm 11.16.0, Next 16.2.12, Vite 8.2.0, React 19.2.8,
CRXJS 2.7.1, TypeScript 5.9.3, @types/chrome 0.2.5.

## 3. Verified

Everything below was actually run this session.

| Check | Command | Result |
|---|---|---|
| Typecheck, all 3 workspaces | `npm run typecheck` | exit 0, no TS errors |
| Shared tests | `npm test --workspace @annotated/shared` | **9 passed, 0 failed** |
| Extension build | `npm run build:extension` | `✓ built` — emits `dist/manifest.json`, service worker loader, panel HTML |
| Web build | `npm run build:web` | `✓ Compiled successfully`, routes `/` and `/_not-found` prerendered |
| Dev server | `npx vite --port 5173` in `apps/extension` | HTTP 200 on `/src/sidepanel/index.html` |

Emitted `dist/manifest.json` was inspected and is correct: `manifest_version: 3`,
`permissions: ["sidePanel","tabs","storage"]`, `side_panel.default_path`, module service
worker. No host permissions.

**Panel rendered and driven in a browser** (400×760 viewport, dev server, no console
errors):

- Empty state degrades correctly when the `chrome.*` API is absent.
- Pasting `https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1h2m3s` → badge "YouTube video",
  host `www.youtube.com`, video id `dQw4w9WgXcQ`, "Starts at 1:02:03", clip mode
  "start / end time".
- Pasting `nytimes.com/2026/…` (no scheme) → normalized to `https://`, badge "Article",
  clip mode "text selection".

**NOT verified — this is the gap.** The extension has **never been loaded into Chrome**.
Loading unpacked requires a native file dialog that could not be driven from this session.
So these remain unproven:

- that the toolbar icon actually opens the side panel (`setPanelBehavior`)
- that `chrome.tabs.query` returns the active URL in the real panel
- that tab-switch and navigation listeners fire correctly

**Do this first in the next session** (it takes a minute and gates everything after):

```bash
cd "/Volumes/1/Jason Calacanis Annotated" && npm run build:extension
```

Then in Chrome: `chrome://extensions` → enable Developer mode → **Load unpacked** →
select `apps/extension/dist` → click the Annotated toolbar icon. The panel should open and
show the current tab's URL, correctly classified. Switch tabs and confirm it follows.

## 4. Checklist delta

Newly ticked in `CHECKLIST.md` — **§4 Chrome Sidebar Extension**:

- `manifest.json` is Manifest V3 and declares the `sidePanel` permission
- Side panel reads the active tab's URL and offers it as the clip candidate *(code
  complete, pending the in-Chrome confirmation above)*
- Side panel accepts a pasted URL as an alternative source
- Host permissions are scoped, not `<all_urls>`

Also satisfied, in **§5 Clipping Engine → Shared**:

- Source type (YouTube / article / podcast) is detected from the URL and stored

**Attempted but left unticked:**

- *"Extension opens in Chrome's native side panel"* and *"Side panel opens from the
  toolbar icon"* — implemented, but unticked until seen running in Chrome. Do not tick
  these on the strength of the build passing.
- *"Works on Chrome stable"* — same reason.

Nothing in §1 (Hard Requirements) is ticked yet. Hard requirement #1 has its surface, but
"ships as a sidebar extension" is only true once it demonstrably runs.

## 5. Open decisions resolved

**Open Decision #1 (stack) — closed.** Next.js App Router + Postgres + a separate Node
worker; extension built with Vite + CRXJS + React. Rationale is in PLAN.md's Stack table.

Still open: #2 clip toolchain, #3 unextractable sources, #4 claim policy, #5 deadline.
Note **`ffmpeg` is not installed on this machine** — that bites in Phase 4.

## 6. Next phase brief — Phase 1, Auth

**Goal:** X and Google OAuth, session persistence, sign-out. No email/password anywhere.

**Files it will touch:** `apps/extension/src/sidepanel/` (auth screen, session hook),
`apps/extension/manifest.config.ts` (add the `identity` permission),
`apps/web/src/app/` (OAuth callback route), `packages/shared/src/` (session/user types).

**Traps found this session that will bite Phase 1 and beyond:**

1. **`.js` vs extensionless vs `.ts` imports genuinely conflict across the three
   consumers.** `packages/shared/src/index.ts` must stay **extensionless** — Turbopack
   takes a `.js` suffix literally and reports the module as having no exports at all, and
   the Next build fails with a confusing "The module has no exports". But `source.test.ts`
   must use explicit **`.ts`** because Node's ESM resolver will not guess. Vite tolerates
   all three. Match the import style to the consumer; there is no single style that works
   everywhere.
2. **`@types/chrome` 0.2.x renamed the tab-update type** to `chrome.tabs.OnUpdatedInfo`.
   The widely-copied `chrome.tabs.TabChangeInfo` does not exist and fails typecheck.
3. **MV3 side panels cannot host a third-party OAuth iframe.** Google and X will refuse to
   render consent on a `chrome-extension://` origin. The flow must go through
   `chrome.identity.launchWebAuthFlow` with a callback route in `apps/web`. Budget for
   this — it is the single most likely thing to eat Phase 1.
4. **The service worker is deliberately thin and must stay that way.** MV3 kills idle
   workers after ~30s. Do not hold auth polling or any long job in it.
5. **`useActiveTab` has a `hasTabsApi()` guard** so the panel renders outside an extension
   context (dev server, design tooling). Keep it — the design work in Claude Design
   depends on the panel not throwing when `chrome` is undefined.
6. **The Browser-pane preview harness would not spawn the dev server** via
   `.claude/launch.json` (no logs, nothing bound), though the identical command works from
   a shell. Run `npx vite --port 5173` from `apps/extension` directly and point a browser
   at `http://localhost:5173/src/sidepanel/index.html`.

**Do not touch in Phase 1:** `sidepanel.css` and `apps/web/src/app/globals.css` are
throwaway placeholders. Visual design is being produced separately in Claude Design using
Superhuman as the reference, and will replace them wholesale. There are also **no
extension icons** — Chrome falls back to a default. Icons are a design deliverable.

## 7. Kickoff prompt

Paste this into a new session:

```
Working in /Volumes/1/Jason Calacanis Annotated on the Annotated Chrome extension
(Jason Calacanis $5K bounty).

Read these first, in order:
  - handoffs/PHASE-0-HANDOFF.md   (what exists, what's verified, known traps)
  - PLAN.md                        (phases + the one-phase-per-session protocol)
  - CHECKLIST.md                   (the authoritative spec boxes)

Phase 0 is complete but was never loaded into Chrome. Start by doing that
verification (§3 of the handoff), then execute PHASE 1 — Auth — and only Phase 1.

At the end, write handoffs/PHASE-1-HANDOFF.md and stop. Do not begin Phase 2.
```
