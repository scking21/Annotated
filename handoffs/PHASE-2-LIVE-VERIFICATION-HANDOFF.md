# Annotated — Phase 2 Live-Verification Handoff

Written 2026-08-03. This is a continuation of `PHASE-2-HANDOFF.md`: the Phase 2
article-capture implementation exists, but its real Chrome and Supabase journey is still
unverified. The next session must finish that verification before starting Phase 3.

## 1. Phase completed

Phase 2 is code-complete but live-unverified/continued. The merged web-dashboard/auth
integration is complete, but the real article capture, publish, and landing-page journey
has not been completed. No new Phase 2 checklist boxes are claimed by this session.

## 2. State of the repo

GitHub repository: `scking21/Annotated`.

- `main` is at merge commit `c284c3b`.
- The merged feature commit is `70592b6`, “Add web library dashboard and OAuth sign-in”.
- `apps/web/src/app/page.tsx` now contains the library dashboard and OAuth-only sign-in gate.
- `apps/web/src/app/dashboard.css` contains the dashboard styling; `layout.tsx` loads it
  without replacing the public landing-page stylesheet.
- `apps/web/package.json` and the root lockfile declare `lucide-react`.
- The existing `/a/[id]` server-rendered annotation route remains in place.
- The dashboard’s clip submission, replies, likes, search, and filters are UI scaffolding
  backed by local state only; they are not Phase 2 persistence work.

The earlier implementation details, migration notes, extension live script, and known
traps remain in [`PHASE-2-HANDOFF.md`](./PHASE-2-HANDOFF.md).

## 3. Verified in this session

All of the following were actually run against the merged web integration:

- `npm ci` — completed successfully; 93 packages added and 97 audited. npm reported
  three high-severity dependency audit findings; no install failure occurred.
- `npm run typecheck` — extension, web, and shared workspaces passed with no errors.
- `npm test` — 38 tests passed, 0 failed.
- `npm run build:web` with the configured Supabase environment — completed successfully;
  `/` and `/_not-found` prerendered and `/a/[id]` remained dynamic/server-rendered.
- `npm run build:extension` with the configured Supabase environment — Vite completed
  successfully and emitted the MV3 manifest and side-panel bundle.
- Live web signed-out gate rendered successfully.
- The signed-out web auth modal showed exactly two provider buttons: Google and X, with
  no email/password inputs.
- `/a/not-a-uuid` rendered the existing “Annotation not found” state.
- No browser console errors appeared during those checks.

The earlier Phase 1 live extension run verified X sign-in, X handle/avatar display,
sign-out, and session persistence across a full Chrome quit and reopen. The integrated
Next web app’s real Google/X OAuth callback was not executed in this session, so do not
promote that claim for the merged web route yet.

## 4. Checklist delta

No new `CHECKLIST.md` boxes were checked in this session. Keep the checklist unchanged
until the live extension and landing-page journey below produces evidence.

## 5. Open decisions resolved

- The stable integration target is the existing `apps/web` surface, not a parallel
  root-level Vite app.
- The web sign-in surface is OAuth-only: Google and X; email/password is not exposed.
- The dashboard interactions remain explicitly scaffolding until their persistence APIs
  are implemented.

## 6. Next phase brief — finish Phase 2 live verification

Read `PLAN.md`, `CHECKLIST.md`, `PHASE-2-HANDOFF.md`, and this file first. Then:

1. Confirm whether migration `0003_annotations.sql` is applied to the target Supabase
   project. If PostgREST returns `PGRST205`, use the distinguishing `to_regclass` query
   and `NOTIFY pgrst, 'reload schema'` procedure in the earlier handoff.
2. Deploy/configure `apps/web` with `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `NEXT_PUBLIC_SITE_URL`. Put the deployed origin
   in `apps/extension/.env.local` as `VITE_PUBLIC_WEB_URL`, and update Supabase `site_url`
   without removing the Chromium callback entry from `uri_allow_list`.
3. Run the Chrome extension live on a real news article: select text, capture it, confirm
   metadata, publish, and record the returned annotation URL.
4. Open that URL signed out and verify the quote, annotator identity, source metadata,
   source link-back, and visible “File a claim” button.
5. Verify the page’s server-rendered OG/Twitter metadata and responsive mobile layout.
6. Exercise the failure cases from the earlier handoff: tab switching, right-click
   capture, paywalled/JS-heavy article degradation, and empty-selection rejection.
7. Update `CHECKLIST.md` only for behavior actually observed, and append the evidence to
   the Phase 2 handoff.

Do not start Phase 3 commentary work in the same session.

## 7. Kickoff prompt

```text
Continue Phase 2 live verification for Annotated in scking21/Annotated.

Read first:
  - PLAN.md
  - CHECKLIST.md
  - handoffs/PHASE-2-HANDOFF.md
  - handoffs/PHASE-1-HANDOFF.md
  - handoffs/PHASE-2-LIVE-VERIFICATION-HANDOFF.md

main is at c284c3b. The web dashboard and OAuth-only Google/X gate are integrated and
build-verified, but the real Chrome article capture → publish → signed-out landing-page
journey is not verified yet.

Start by confirming migration 0003, then run the live article flow. Verify the source
link-back, visible File a claim button, OG/Twitter metadata, responsive layout, and the
known extension failure cases. Configure/deploy apps/web and the Supabase URLs as
described above, then update CHECKLIST.md only from observed evidence.

Finish Phase 2 and stop. Do not start Phase 3.
```
