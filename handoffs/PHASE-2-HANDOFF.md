# Phase 2 Handoff — News-article clipping

Written 2026-08-03. Self-contained: the next session starts cold.

Read [PLAN.md](../PLAN.md) for the phase list and session protocol,
[CHECKLIST.md](../CHECKLIST.md) for the authoritative spec boxes, and
[PHASE-1-HANDOFF.md](PHASE-1-HANDOFF.md) for the auth work this builds on.

> **Phase 2 is CODE-COMPLETE and LIVE-UNVERIFIED.** Every file is written, typechecked,
> tested and committed. Nobody has captured a selection, published an annotation, or
> loaded a real landing page, because **migration `0003` has not been applied** — the
> `annotations` table does not exist on the project yet.
>
> This is the same state Phase 1 was in at its first handoff. That phase then found two
> real bugs the moment it ran live. Assume this one will too. **Section 3 is the honest
> list of what is proven and what is not — do not promote anything out of the unproven
> column without running it.**

---

## 1. Phase completed

**Phase 2 — news-article clipping, in code.** The thin vertical slice: capture a text
selection from a news article in the side panel, extract the article's metadata, publish
it, and serve a public server-rendered landing page carrying a source link-back and a
visible "File a claim" button.

What exists now that did not before: an `annotations` table with public-read RLS, a
serialization-safe DOM extractor with its own test suite, two capture entry points in the
extension, a publish path, and the `/a/[id]` route in `apps/web` — which had never talked
to Supabase at all.

What does **not** exist yet: a single published annotation. The table is not there.

## 2. State of the repo

Eight commits. Phase 2 is `f5a921a`; `40eb507` immediately before it is the Phase 1
completion work that had been sitting uncommitted.

```
supabase/migrations/
└── 0003_annotations.sql              # NEW — annotations table, RLS, timestamp trigger

packages/shared/src/
├── annotation.ts                     # NEW — ArticleCapture, Annotation, URL helpers
└── annotation.test.ts                # NEW — 11 tests

apps/extension/src/
├── content/
│   ├── extract.ts                    # NEW — the injected extractor. READ ITS HEADER.
│   └── extract.test.ts               # NEW — 13 tests, incl. the serialization property
├── lib/pendingCapture.ts             # NEW — chrome.storage.session hand-off slot
├── background/index.ts               # + context menu, executeScript, sidePanel.open
├── sidepanel/
│   ├── CapturePanel.tsx              # NEW — capture → confirm → publish
│   ├── capture/useCapture.ts         # NEW — both entry points, activeTab error mapping
│   ├── capture/publish.ts            # NEW — insert + public URL
│   └── SidePanel.tsx                 # + routes articles to CapturePanel
├── manifest.config.ts                # + activeTab, scripting, contextMenus
└── vite-env.d.ts                     # + VITE_PUBLIC_WEB_URL

apps/web/
├── .env.local.example                # NEW — NEXT_PUBLIC_SUPABASE_*, _SITE_URL
├── .env.local                        # gitignored, PRESENT on this machine
└── src/
    ├── lib/supabase.ts               # NEW — anon client + siteOrigin()
    ├── lib/annotations.ts            # NEW — the one read, with the profiles join
    └── app/
        ├── layout.tsx                # + metadataBase
        └── a/[id]/
            ├── page.tsx              # NEW — SSR landing page + generateMetadata
            ├── ClaimButton.tsx       # NEW — the only client component on the route
            └── not-found.tsx         # NEW
```

`.claude/launch.json` gained a `web` entry so the Next dev server can be started by name.

Supabase project ref is unchanged: **`wxptqpumdelvwdymqkmb`**. Extension ID is unchanged:
**`dhchpefbpodogohmnhmjjohknddmedpd`**.

## 3. Verified

Everything in this table was actually run and its output read.

| Check | Result |
|---|---|
| `npm run typecheck` (3 workspaces) | exit 0, no errors |
| `npm test` (root, both suites) | **38 passed, 0 failed** — 25 shared, 13 extension |
| `npm run build:extension` | `✓ built` |
| `npm run build:web` | `✓ Compiled`; `/a/[id]` listed as `ƒ (Dynamic) server-rendered on demand` |
| Built manifest permissions | `sidePanel, tabs, storage, identity, activeTab, scripting, contextMenus` |
| Built manifest `content_scripts` | **absent** — the scoped-host-permissions box Phase 1 earned is intact |
| Built manifest `host_permissions` | one origin, the Supabase project |
| Extractor survives minification | Emitted function inlines every helper as a local `let`; no module-scope reference |
| `GET /a/<valid-but-missing-uuid>` | **404** |
| `GET /a/not-a-uuid` | **404**, not a 500 — the uuid guard in `getAnnotation` works |
| `annotations` table reachable | **404 `PGRST205`** — see §3.1 |
| `profiles` still readable anonymously | 200 with only the anon key |

### 3.1 The blocker

```
GET /rest/v1/annotations
→ 404 {"code":"PGRST205","message":"Could not find the table 'public.annotations' in the schema cache"}
```

`PGRST205` has two causes and they are indistinguishable from outside: the table does not
exist, or PostgREST's schema cache is stale after the DDL. The disambiguating query, to be
run **in the Supabase dashboard SQL editor** at
<https://supabase.com/dashboard/project/wxptqpumdelvwdymqkmb/sql/new>:

```
select to_regclass('public.annotations') as table_exists;
notify pgrst, 'reload schema';
```

- Returns `annotations` → the migration landed, the cache was stale, and the `notify`
  clears it. Re-run the §3.2 checks.
- Returns `null` → the migration never applied. Paste
  `supabase/migrations/0003_annotations.sql` into that editor and run it. It is one
  transaction: one bad statement rolls the whole thing back and leaves nothing behind, so
  a partial-looking failure means nothing was written.

`NOTIFY pgrst, 'reload schema'` is Supabase's own documented remedy for this error.

### 3.2 NOT verified — the gap

Nothing below has been run. All of it is implemented and none of it is proven:

- that the extractor returns anything on a real news page
- that the panel's **Capture selection** button works while its `activeTab` grant is live
- that it fails to the right-click guidance rather than a raw Chrome error when the grant
  is gone
- that the right-click **Clip with Annotated** entry appears, opens the panel, and lands a
  capture — including into an already-open panel
- that `chrome.sidePanel.open()` survives being called before the `await` in
  `handleContextMenuClip` (it is ordered that way deliberately; see §7.2)
- that Publish inserts a row and returns an id
- that the landing page renders a real annotation, its byline, and the link-back
- that the OG and Twitter tags appear in the served HTML
- that the page is readable **signed out**
- that a paywalled or JS-rendered article degrades rather than failing

**Run this first next session**, once §3.1 is green:

```bash
cd "/Volumes/1/Jason Calacanis Annotated" && npm run build:extension
```

Then `chrome://extensions` → reload the unpacked extension → confirm the ID still reads
`dhchpefbpodogohmnhmjjohknddmedpd`. The full live script is §8.

## 4. Checklist delta

**Nothing has been ticked.** `CHECKLIST.md` is untouched this phase, deliberately.

Phase 1 §10.5 recorded that Phases 0 and 1 both claimed "newly ticked" deltas against a
file nobody had edited. The correction is not to tick more carefully — it is to tick only
what has been observed. Every Phase 2 box depends on a live run that has not happened.

Boxes that become tickable the moment §8 passes, so the next session knows what it is
buying:

- §5 News articles — all six, including "only the selection is captured" and "paywalled
  and JS-rendered articles degrade gracefully"
- §6 Annotation landing page — all eleven
- §4 — "reads the active tab's URL and offers it as the clip candidate", "captures the
  user's text selection", "a Publish action generates the landing page", "state survives
  tab switches"
- §3 — "public pages are readable without an account", "unauthenticated users are prompted
  before publishing"
- §1 and §2 — the three hard requirements, and the two spec boxes about link-back and the
  claim button

**Will stay unticked after §8, with reasons:**

- *§9 "Button opens a claim form collecting the claimant's description"* — Phase 6. What
  exists is a dialog that states what a claim will collect and shows both URLs. See §5.
- *§10 "No mock-only surfaces"* — held open by the same thing. Tick it in Phase 6, not
  before.
- *§4 "Side panel prompts for clip start and end"* — Phase 4, video and audio only.
- *§8 feed boxes* — Phase 5.

## 5. Open decisions resolved

**Web deployment happens in Phase 2, not later.** Confirmed with Corby. The reasoning is
that the OG-metadata and "renders server-side so crawlers see real content" boxes can only
be *argued* against localhost, and `site_url` on the Supabase project is still
`http://localhost:3000`, which Phase 1 §10.5 flagged as becoming load-bearing here.
**This did not get done** — it is carried into §6 as the first item, not closed.

**Both capture entry points ship, and the second one is not a convenience.** Confirmed
with Corby after reading Chrome's own documentation: `activeTab` is granted by "clicking
an action button, executing a context menu item, using a keyboard shortcut, or accepting
an omnibox suggestion", and is "revoked when they navigate away". A click inside the side
panel is on none of those lists. The panel button is therefore the fast path and the
right-click entry is the reliable one.

**`@supabase/ssr` is not used, and that is a decision rather than an omission.** It exists
to shuttle auth cookies between a browser session and server rendering. `apps/web` has no
sign-in — auth lives entirely in the side panel — and every read is anonymous under
`annotations_select_public`. A plain `createClient` is correct and one dependency smaller.
Revisit only when the web surface gains auth. Reasoning is inline at
`apps/web/src/lib/supabase.ts:6`.

**"File a claim" is visible and honest rather than inert.** `PLAN.md` says the button is
inert until Phase 6, but `CHECKLIST.md` §10 also forbids mock-only surfaces, and a button
that visibly does nothing is the worse failure of the two. It opens a real dialog naming
what a claim will collect and showing both URLs, and does not pretend to submit or collect
an address it would drop. Phase 6 replaces the dialog body with the form; the button and
its placement stay.

**No length cap on `quote`.** Considered and rejected for 0003. "Only the selection, not
the full page" is a checklist box, but the bounty states no text limit, so any number
would be invented. The panel shows a character count instead. Revisit if it becomes a
judging risk.

Still open from earlier phases: **#2** clip toolchain, **#3** unextractable sources, **#4**
claim policy, **#5** deadline.

## 6. Next phase brief

**Finish Phase 2 before starting Phase 3.** In order:

1. §3.1 — get `annotations` reachable.
2. §8 — the live run.
3. Deploy `apps/web` to Vercel. Project root must be set to `apps/web`, not the repo root.
   Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`,
   then put the deployed origin in `apps/extension/.env.local` as `VITE_PUBLIC_WEB_URL` and
   rebuild the extension. `npx vercel link` from `apps/web` needs an interactive login, so
   Corby has to run that step.
4. Set Supabase `site_url` to the Vercel origin. **Do not remove
   `https://dhchpefbpodogohmnhmjjohknddmedpd.chromiumapp.org/*` from `uri_allow_list`
   while doing it** — Phase 1 §10.1 records that its absence produced Chromium's
   *"Authorization page could not be loaded."*, which reads like a credential fault and is
   not one.
5. Tick `CHECKLIST.md` against the file, then update this handoff.

**Then Phase 3 — commentary.** Text annotation composer in the panel, in-browser audio via
MediaRecorder with mic-permission handling, upload to Supabase Storage, playback widget on
the landing page, at least one commentary form required before publish.

Traps Phase 3 will hit:

- **The landing page has no commentary slot yet.** `page.tsx` renders quote → attribution →
  link-back → claim. Audio and text commentary belong between the quote and the
  attribution, and the audio widget must render only when audio exists (§7 checklist box).
- **MediaRecorder in a side panel needs a permission the panel cannot prompt for twice.**
  A denied mic permission is sticky per origin, and the panel's origin is
  `chrome-extension://`. Decide early whether the recorder lives in the panel or in an
  injected page context.
- **`annotations` has no commentary columns.** Adding them is `0004`, and the
  "at least one commentary form required before publish" rule wants a check constraint in
  the same spirit as `annotations_article_needs_quote`.
- **`updated_at` is trigger-managed.** Phase 3 will edit annotations after creation; the
  trigger already handles it, so do not set it from the client.

## 7. Traps found this phase

1. **`chrome.scripting.executeScript({ func })` serializes the function.** The re-evaluated
   copy has no access to module scope, so the injected function cannot reference *any*
   import, sibling helper, or module constant. Hoisting a helper out to tidy the file
   produces no build error and no type error — it throws
   `ReferenceError: <name> is not defined` inside the page, surfacing in the panel as a
   capture that silently returns nothing. Every helper in `extract.ts` lives inside
   `extractArticleFromPage()`'s own body for this reason, and
   `extract.test.ts` proves the property by rehydrating the function through `new Function`
   — no closure, exactly as Chrome does. **That test is not decoration; it is the only
   thing standing between this constraint and a field report.** Confirmed against the
   built bundle: the minifier inlines every helper as a local `let`.
2. **`activeTab` is not granted by a side-panel click.** Full statement in §5. The
   consequence in code is that `useCapture`'s error path maps Chrome's "Cannot access
   contents of the page" onto instructions to right-click, rather than surfacing it.
3. **`chrome.sidePanel.open()` must be called before the first `await`.** It may only be
   called in response to a user gesture, and Chrome ties that to the current task — an
   `await` beforehand spends the gesture and the call rejects with a message about user
   gestures, which reads like a permissions bug. `handleContextMenuClip` in
   `background/index.ts` starts the open and awaits it at the end for exactly this reason.
   Do not "clean up" the ordering.
4. **`created_at` was client-forgeable, and a column default does not prevent it.**
   PostgREST forwards whatever columns the client sends, and RLS checks `author_id` alone.
   A signed-in user could have inserted a row dated the year 3000 and pinned themselves to
   the top of the Phase 5 feed, which the `created_at desc` index in 0003 already
   anticipates. Now forced by `set_annotation_timestamps()` on both INSERT and UPDATE.
5. **`PGRST205` does not distinguish "no table" from "stale cache".** §3.1 has the query
   that does, and `NOTIFY pgrst, 'reload schema'` is the documented remedy.
6. **`metadataBase` is required for social unfurling.** Without it Next emits `og:url` as a
   path, and an unfurler resolves that against its own host — so the card links elsewhere
   or renders nothing. Set in `layout.tsx` from `siteOrigin()`, which falls back to
   `VERCEL_URL` so previews unfurl as themselves.
7. **`force-dynamic` is still the operative lever.** Next 16's migration docs call it
   redundant, but only under Cache Components, which `next.config.ts` does not enable.
   Without it the rendered route is cached and a deleted annotation keeps being served —
   the exact thing the claim flow exists to correct.
8. **Dates must be formatted with a fixed locale and an explicit `timeZone`.** The page is
   server-rendered and CDN-cached, so the server's locale would be shown to everyone, and
   a bare `toLocaleDateString()` renders differently on server and client, which React
   reports as a hydration mismatch. `formatDate` in `page.tsx` pins both.
9. Still true from Phase 0: `packages/shared/src/index.ts` must stay **extensionless**
   (Turbopack), while `*.test.ts` must use explicit **`.ts`** (Node's ESM resolver).

### 7.1 Tooling note

`free-llm-delegate` was used twice, per the session's instructions.

- **OpenRouter hung.** A call with `LLM_TIMEOUT=280` ran **40 minutes**, produced zero
  bytes on stdout and stderr, and had to be killed by PID. The skill documents a 300s
  ceiling; it did not bind on that path. `-p nvidia` with `z-ai/glm-5.2` answered in about
  two minutes on both attempts. `-p groq` returns HTTP 413 on `openai/gpt-oss-120b`
  because the reserved `max_tokens` counts against an 8000 TPM limit.
- **The article-metadata selector priority table** came from `z-ai/glm-5.2` and was
  reviewed before use. One correction applied: it ranked `article:published` above
  `article:published_time`, which is backwards — the latter is the property the Open Graph
  article namespace defines. Its call to exclude `twitter:creator` as an author source was
  correct and is honoured.
- **The adversarial review of `0003`** produced three correct confirmations, one rejected
  suggestion, and no real bugs. Working through the rejected claim is what surfaced trap 4,
  which it had missed. Same ratio as Phase 1: treat output as hypotheses, and expect the
  value to come from re-deriving the reasoning rather than from the findings.

### 7.2 Context7

Used for Next.js 16, `@supabase/ssr`, Supabase, and the Chrome Extensions API reference.
Four things were checked rather than recalled, and three of them changed the design: the
`activeTab` gesture list (trap 2), `sidePanel.open()`'s gesture requirement (trap 3),
`force-dynamic` under Cache Components (trap 7), and `NOTIFY pgrst` (trap 5). Next 16's
`params: Promise<…>` was confirmed the same way.

## 8. The live run, in order

```bash
cd "/Volumes/1/Jason Calacanis Annotated" \
  && npm run typecheck && npm test \
  && npm run build:extension && npm run build:web
```

Then:

1. `chrome://extensions` → reload unpacked from `apps/extension/dist`. Confirm the ID.
2. Start the web app: `npm run dev:web`, or use the deployed origin once §6.3 is done.
3. On a real news article, select a passage → open the panel from the toolbar → **Capture
   selection**. Confirm the quote and metadata come back.
4. Switch to another tab and back, then capture again. This is the `activeTab` case:
   confirm it either works or shows the right-click guidance, and never a raw Chrome error.
5. Right-click a selection → **Clip with Annotated**, with the panel closed. Then repeat
   with the panel already open.
6. On a paywalled or JS-heavy article: confirm partial metadata degrades, and that an empty
   selection cannot be published.
7. Publish. Open the returned URL **in an incognito window** — signed out is the actual
   requirement.
8. Confirm on that page: quote, annotator name and avatar, source metadata, a working
   link-back, and a visible "File a claim".
9. `curl -s <url> | grep -i 'og:\|twitter:'` — real content in the HTML, not an empty shell.
10. Load it at phone width.

## 9. Kickoff prompt

```
Working in /Volumes/1/Jason Calacanis Annotated on the Annotated Chrome extension
(Jason Calacanis $5K bounty).

Read these first, in order:
  - handoffs/PHASE-2-HANDOFF.md   (state, the blocker, what's unverified, traps)
  - handoffs/PHASE-1-HANDOFF.md   (auth, and the traps that still apply)
  - PLAN.md                        (phases + the one-phase-per-session protocol)
  - CHECKLIST.md                   (the authoritative spec boxes)

Phase 2 is CODE-COMPLETE and LIVE-UNVERIFIED. Nothing has been captured or
published, because migration 0003 has not been applied.

Finish Phase 2 before touching Phase 3:
  1. Section 3.1 — get the annotations table reachable. PGRST205 means either
     no table or a stale PostgREST cache; the query there distinguishes them.
  2. Section 8 — the live run, in order. Expect to find real bugs; Phase 1
     found two the moment it ran live.
  3. Section 6 — deploy apps/web to Vercel, point VITE_PUBLIC_WEB_URL and
     Supabase site_url at it, WITHOUT dropping the chromiumapp entry from
     uri_allow_list.
  4. Tick CHECKLIST.md against the file, and append results to this handoff.

Then stop. Do not begin Phase 3 in the same session.
```
