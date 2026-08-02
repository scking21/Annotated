# Annotated — Build Plan

Companion to [CHECKLIST.md](CHECKLIST.md), which is the authoritative list of what must
be true to win. This document is about **order and process**: which slice to build when,
and how sessions hand off to each other.

---

## Session Protocol — one phase per session

**This is a hard rule.**

- Execute **exactly one phase per session**. Never begin the next phase in the same session.
- At the end of each phase, write a handoff to `handoffs/PHASE-<N>-HANDOFF.md`.
- Then **stop and prompt Corby to open a new session** for the next phase. Do not
  continue, do not start the next phase's work "just to get ahead," and do not treat
  approval of this plan as approval to chain phases.
- Each handoff must be **self-contained** — the next session starts cold with no memory
  of this one.

Every handoff contains, in this order:

1. **Phase completed** — which phase, and what now exists that didn't before.
2. **State of the repo** — files created or changed, and what each is for.
3. **Verified** — what was actually run and observed, with the command and its real
   output. Anything unverified is stated as unverified.
4. **Checklist delta** — which `CHECKLIST.md` boxes are now ticked, and which were
   attempted but left unticked, with the reason.
5. **Open decisions resolved** — any Open Decision closed this phase, and the choice made.
6. **Next phase brief** — the goal of the next phase, the files it will touch, and any
   trap discovered this phase that would bite it.
7. **Kickoff prompt** — a paste-ready prompt for the new session, naming the plan file,
   the handoff file, and the phase to run.

---

## Sequencing rationale

The three hard requirements are pass/fail, so they get proven first and cheaply.

A **news-article clip is the thinnest slice that exercises all three**: it needs no
transcoding, no job queue, and no media storage, yet it produces a real annotation with a
real source link-back and a real "File a claim" button on a real public page. That is why
Phase 2 is articles and not YouTube — the media pipeline (Phase 4) then extends a working
system instead of being a prerequisite to having one.

---

## Phases

### Phase 0 — Foundation

Monorepo scaffold, and a side panel that opens and knows what page you're on.

- npm workspaces monorepo
- `apps/extension` — Vite + CRXJS + React, MV3 side panel
- `apps/web` — Next.js App Router
- `packages/shared` — types shared across extension, web, and (later) worker
- Side panel opens from the toolbar icon and displays the active tab's URL
- Source-type detection from URL (youtube / article / podcast)

*Proves hard requirement #1 exists as a real surface.*

### Phase 1 — Auth

- X (Twitter) and Google OAuth via Supabase Auth, driven from the panel with
  `chrome.identity.launchWebAuthFlow`. The callback is Supabase's own; `apps/web` is not
  involved.
- PKCE flow (supabase-js v2's default) — the redirect returns `?code=`, exchanged via
  `exchangeCodeForSession`. Not the deprecated implicit `#access_token` form.
- Session persistence across browser restarts, stored via a `chrome.storage.local`
  adapter. `chrome.storage.session` is in-memory and cleared on restart, so it cannot
  satisfy the persistence requirement on its own — see the Phase 1 handoff.
- Sign-out returns the side panel to the auth screen
- No email/password path anywhere in the codebase

*Journey step 01.*

### Phase 2 — News article clipping (thin vertical slice)

- Content script captures the user's text selection
- Article metadata extraction (title, author, publication, date)
- Annotation persisted to Postgres
- Public SSR landing page at a unique URL, with source link-back and a visible
  "File a claim" button (button is inert until Phase 6 — the flow is Phase 6, the
  visibility requirement is satisfied here)
- Open Graph / Twitter Card metadata

*Journey steps 02–04 for one source type, and all three hard requirements end-to-end.*

### Phase 3 — Commentary

- Text annotation composer in the side panel
- In-browser audio recording via MediaRecorder, with mic-permission handling
- Upload and storage; playback widget on the landing page
- At least one commentary form required before publish

*Journey step 05.*

### Phase 4 — Media clipping pipeline

The heavy phase.

- `apps/worker` — server-side, asynchronous clip extraction
- YouTube: 90s max, downscaled to 240p (< 480p)
- Podcasts: 90s audio segment, resolved from RSS enclosure or page audio element
- Both limits enforced **server-side**, not just in the UI
- Job queue, pending state surfaced in the side panel
- Clip storage and delivery from Annotated's own origin/CDN

Toolchain is deliberately left open — see Open Decisions.

*Completes journey steps 02–04 for the remaining two source types.*

### Phase 5 — Social feed

- Public feed with a defined ordering, paginated
- Follow relationships and correct counts
- Comments with author identity and timestamp
- Public user profiles
- Feed reachable from inside the side panel, not only on the web

*Journey step 06.*

### Phase 6 — Claim flow + submission hardening

- "File a claim" opens a real form, usable without an account
- Claim records persisted with annotation URL, source URL, annotator, claimant contact,
  description, timestamp
- Admin retrieval
- Full audit pass down `CHECKLIST.md` against a live build

**Phase boundaries are stop points.** After Phase 0 completes, the session ends with
`handoffs/PHASE-0-HANDOFF.md` written and a prompt to open a new session for Phase 1 —
and so on through Phase 6.

---

## Stack

Decided 2026-08-02, **revised 2026-08-02 in Phase 1** — see Open Decision #1.

| Layer | Choice | Why |
|---|---|---|
| Extension | Vite + CRXJS + React | HMR in the side panel; shares components and types with the web app |
| Web | Next.js App Router on Vercel | SSR landing pages, required for social unfurling |
| Auth | Supabase Auth | X and Google are first-class providers; removes a hand-written OAuth broker |
| Database | Supabase Postgres | Relational shape fits users / annotations / follows / comments / claims. Managed, so nothing to install or operate |
| Blob storage | Supabase Storage | Clips and recorded audio commentary, served over HTTPS |
| Clip worker | Undecided (Phase 4) | See Open Decision #2 |

Two services total. Nothing to install locally — no Docker, no Postgres, no `ffmpeg`.

Layout:

```
.
├── CHECKLIST.md
├── PLAN.md
├── handoffs/
├── supabase/
│   └── migrations/    # schema, checked in so a clean checkout reproduces it
├── apps/
│   ├── extension/     # MV3 side panel — the primary surface
│   ├── web/           # Next.js: landing pages, feed
│   └── worker/        # Phase 4 — clip extraction and transcoding
└── packages/
    └── shared/        # types shared across all three
```

`apps/worker` is created in Phase 4, not before.

---

## Open Decisions

Called out rather than assumed, because getting them wrong is expensive later.

1. ~~**Stack**~~ — resolved above. **Reopened and reversed in Phase 1.**

   Phase 0 closed this as "Postgres + a hand-rolled OAuth broker." That was decided
   against no stated constraint: re-reading the bounty page directly confirms it names
   **no stack, no database, no hosting, and no tooling** — only two limits (90s, 240p)
   and one judging criterion, *"the cleanest, most complete execution wins."*

   Measured against *cleanest*, hand-writing an OAuth broker is the wrong trade. It meant
   owning PKCE, code-for-token exchange, a sessions table, token hashing, refresh
   rotation, and an open-redirect surface — all to reach a sign-in button that Supabase
   ships as a configuration screen. Supabase supports **X / Twitter (OAuth 2.0)** and
   Google as first-class providers and documents the Chrome-extension flow, so the
   extension ID never enters either provider's app config.

   Two corrections worth recording, since both were assumptions Phase 0 carried:
   - **Docker was never a requirement.** It only ever surfaced as a way to run a *local*
     Postgres, which a managed database makes moot.
   - **`ffmpeg` was never a requirement either** — it is one implementation of the 240p
     rule, not the rule itself. See #2.

2. **Clip extraction toolchain** — deliberately unspecified. The constraints are fixed
   (90s, 240p, server-side, async); the implementation is a Phase 4 decision to make with
   the ToS question in view. Candidates: `ffmpeg` in a small container, or a hosted
   transcoder (Cloudflare Stream, Mux) that enforces resolution and duration for us.
   **Nothing needs installing locally under either option**, so this does not block
   earlier phases.
3. **Unextractable sources** — Spotify-exclusive and DRM podcasts. Unsupported, or
   timestamped-deeplink fallback?
4. **Claim resolution policy** — auto-takedown, flag, or review queue.
5. **Deadline and submission format** — not stated on the bounty page. Ask the LAUNCH team.

---

## Verification

`CHECKLIST.md` *is* the test plan. Final verification is a live walkthrough:

1. Load the extension unpacked in `chrome://extensions` on Chrome stable.
2. Sign in with X, then separately with Google. Confirm no email/password path exists.
3. Run all three source types end-to-end from the side panel.
4. On the YouTube clip: verify duration ≤ 90s and output height = 240p (`ffprobe` the
   delivered file, or read the video element's `videoHeight`).
5. Open each landing page **signed out** and confirm: media renders, source link-back
   resolves, "File a claim" is visible without hunting.
6. Add text commentary to one annotation and audio to another; confirm both play back.
7. From a second account: find them in the feed, follow, comment. Reload and confirm
   persistence.
8. Submit a claim signed out; confirm it lands server-side with both URLs attached.
9. Walk the whole checklist and tick every box, or record why it is unticked.

Note that design is handled separately in Claude Design — this plan and checklist contain
no styling or branding work. Superhuman is the stated aesthetic reference.
