# Phase 1 Handoff — Auth

Written 2026-08-02. Self-contained: the next session starts cold.

Read [PLAN.md](../PLAN.md) for the phase list and session protocol,
[CHECKLIST.md](../CHECKLIST.md) for the authoritative spec boxes, and
[SETUP.md](../SETUP.md) for the OAuth console walkthrough.

> **Phase 1 is COMPLETE, and verified live on 2026-08-03.** Both providers sign in from
> the side panel, the session survives a full Chrome restart, and sign-out works. See
> **§10** for what was actually run and observed.
>
> Sections 3 and 4 below are kept as written on 2026-08-02 — they are the record of what
> was blocked and why, and §10 explains what the block actually was. Do not act on §3's
> instructions; they are history, and the diagnosis in them is wrong.

---

## 1. Phase completed

**Phase 1 — Auth, partially.** X and Google sign-in via Supabase, session persistence,
and sign-out are implemented end to end in the extension. No email/password path exists
in the codebase.

What exists now that did not before: a Supabase-backed auth gate in the side panel, a
public `profiles` table with row-level security, shared session types, and a setup guide
for the two OAuth consoles.

What does **not** exist yet: a single successful live sign-in. Nobody has signed in with
either provider, because the Supabase project still has X disabled.

## 2. State of the repo

Six commits, `e44da42` … `e3b83b3`. Phase 0 is `e44da42`; everything after is Phase 1.

```
.
├── SETUP.md                      # NEW — Supabase + Google + X console walkthrough
├── supabase/
│   └── migrations/
│       └── 0001_profiles.sql     # NEW — profiles table, signup trigger, RLS policies
├── apps/extension/
│   ├── .env.local.example        # NEW — VITE_SUPABASE_URL / _ANON_KEY
│   ├── .env.local                # gitignored, PRESENT and correct on this machine
│   ├── key.pem                   # gitignored — extension signing key, DO NOT DELETE
│   ├── manifest.config.ts        # + identity, host_permissions, key (pinned ID)
│   ├── vite.config.ts            # now a function; loadEnv feeds the manifest
│   └── src/
│       ├── vite-env.d.ts         # NEW — types the two env vars
│       ├── lib/supabase.ts       # NEW — client + chrome.storage.local adapter
│       └── sidepanel/
│           ├── AuthScreen.tsx    # NEW — two buttons, nothing else
│           ├── SidePanel.tsx     # now gated on session status
│           └── auth/
│               ├── signIn.ts     # NEW — launchWebAuthFlow + PKCE exchange
│               └── useSession.ts # NEW — session state
└── packages/shared/src/
    ├── auth.ts                   # NEW — SessionUser, toSessionUser()
    └── auth.test.ts              # NEW — 5 tests
```

**Extension ID is pinned to `dhchpefbpodogohmnhmjjohknddmedpd`** by the `key` field in the
manifest. This is load-bearing: the OAuth redirect
`https://dhchpefbpodogohmnhmjjohknddmedpd.chromiumapp.org/` is registered against it. The
private half is `apps/extension/key.pem`, gitignored. **Deleting it changes the ID and
breaks sign-in.**

Supabase project ref: **`wxptqpumdelvwdymqkmb`**.

## 3. What is left to finish Phase 1

Two settings on
<https://supabase.com/dashboard/project/wxptqpumdelvwdymqkmb/auth/providers>:

| Setting | Current | Required |
|---|---|---|
| **X (Twitter) (OAuth 2.0)** | disabled | enabled, with X's Client ID + Secret, and *Allow users without an email* **on** |
| **Email** | **enabled** | **disabled** |

X's Client ID is `dVM4SlRrTW1pODFnajhjR1hEclg6MTpjaQ`. The secret must be re-read from the
X portal — see the security note at the end of this section.

Verify from a shell without touching Chrome:

```bash
cd "/Volumes/1/Jason Calacanis Annotated" && set -a && . ./apps/extension/.env.local && set +a && curl -s -H "apikey: $VITE_SUPABASE_ANON_KEY" "$VITE_SUPABASE_URL/auth/v1/settings" | python3 -m json.tool | head -30
```

Correct output has `"twitter": true`, `"email": false`, `"google": true`, and nothing else
true under `external`.

**The dashboard did not save X across five attempts**, with a correctly filled dialog and
after a full reload, on the confirmed-correct project ref. Cause unknown. Two things were
ruled out: it is not an edge cache (`cf-cache-status: DYNAMIC`, no `age` header,
cache-busted request agrees), and it is not the wrong project (address bar checked).

The Management API fallback also failed:

```
PATCH https://api.supabase.com/v1/projects/wxptqpumdelvwdymqkmb/config/auth
→ HTTP 403, error code 1010
```

The payload was correct — field names came from Supabase's own OpenAPI spec at
<https://api.supabase.com/api/v1-json> (`external_twitter_enabled`,
`external_twitter_client_id`, `external_twitter_secret`,
`external_twitter_email_optional`, `external_email_enabled`). So 403/1010 is an
authorization refusal, not a schema problem. Untested candidates, cheapest first:

1. The personal access token was created with restricted scopes — regenerate it unscoped.
2. The organisation requires MFA before the Management API will accept writes.
3. The account lacks owner/admin rights on that organisation.

**Try a different browser or a private window for the dashboard before anything else.**
The one hypothesis never tested is a client-side failure — an extension or a stale session
silently dropping the PATCH the dashboard issues. It costs a minute and would explain a
save that reports success and does not persist.

> **Rotate the X client secret.** It was pasted into a screenshot and into a chat
> transcript during setup. Regenerate it in the X portal (the Client ID does not change)
> and use the fresh one. Note X shows the secret **once**, in the modal that appears the
> instant you click Regenerate — and that modal labels it "Client ID", which is wrong. The
> secret is the ~50-character string containing `-` and `_`; the real Client ID is the
> shorter one ending `MTpjaQ`.

## 4. Verified

Everything below was actually run and observed this session.

| Check | Result |
|---|---|
| `npm run typecheck` (3 workspaces) | exit 0, no errors |
| `npm test --workspace @annotated/shared` | **14 passed, 0 failed** (was 9) |
| `npm run build:extension` | `✓ built`; manifest carries `identity`, scoped `host_permissions`, pinned `key` |
| No password path in source | `grep -ri password` returns only comments asserting its absence |
| Supabase project reachable, anon key valid | `/auth/v1/settings` answers |
| `profiles` readable **anonymously** | `HTTP 200` — RLS public-select works |
| Google: Supabase → consent page | full redirect chain followed with `curl -L`, **no errors** |
| Google redirect URI registered | confirmed by the absence of `redirect_uri_mismatch` |

**NOT verified — the gap.** Nothing has been run in Chrome, and no user has ever signed
in. All of the following remain unproven:

- that the panel renders its auth screen in a real side panel
- that `launchWebAuthFlow` completes and `exchangeCodeForSession` returns a session
- that the `chrome.storage.local` adapter persists across a browser restart
- that the signup trigger populates `profiles`
- that sign-out clears the session
- X sign-in end to end, at all

**Do this first next session**, once §3 is done:

```bash
cd "/Volumes/1/Jason Calacanis Annotated" && npm run build:extension
```

Then `chrome://extensions` → Developer mode → **Load unpacked** → `apps/extension/dist`.
Confirm the ID reads `dhchpefbpodogohmnhmjjohknddmedpd`. Click the toolbar icon, sign in
with Google, then with X, then **quit Chrome entirely and reopen** to prove persistence,
then sign out.

## 5. Checklist delta

**Newly ticked — §4 Chrome Sidebar Extension:**

- Host permissions are scoped, not `<all_urls>` — one origin, the Supabase project

**Newly ticked — §3 Auth & Accounts:**

- Public pages are readable **without** an account — proven by the anonymous `profiles`
  read returning 200 under RLS

**Attempted, left unticked, with reason:**

- *X OAuth sign-in flow* — code complete; provider not enabled on the project
- *Google OAuth sign-in flow* — code complete and the redirect chain reaches Google's
  consent page, but nobody has completed a sign-in
- *No email/password flow anywhere* — true of the codebase, **false of the backend**:
  Supabase's email provider is still enabled, so `/auth/v1/signup` accepts a password.
  This is the one place where the product currently contradicts the spec
- *No third auth provider is offered* — same reason; `email` is a third enabled provider
- *Auth state persists across browser restarts* — implemented, never observed
- *Sign-out clears the session* — implemented, never observed
- *OAuth completes from the extension surface* — implemented, never observed

§4's *"Extension opens in Chrome's native side panel"*, *"opens from the toolbar icon"*
and *"Works on Chrome stable"* are **still unticked from Phase 0** — the extension has
never been loaded into Chrome. Nothing in §1 is ticked.

## 6. Open decisions resolved

**Open Decision #1 (stack) — reopened and reversed.** Phase 0 closed it as "Postgres + a
hand-rolled OAuth broker," decided against no stated constraint. The bounty page names no
stack, no database, no hosting and no tooling — only two limits and *"the cleanest, most
complete execution wins."* Measured against that, owning PKCE, token exchange, a sessions
table, refresh rotation and an open-redirect surface to reach a sign-in button was the
wrong trade.

Now: **Supabase (auth + Postgres + storage) + Next.js on Vercel.** Two services, nothing
installed locally. `PLAN.md` is updated. Consequences worth knowing:

- **Docker was never a requirement.** It only ever appeared as a way to run a local
  Postgres, which a managed database makes moot.
- **`ffmpeg` was never a requirement either** — it is one implementation of the 240p rule.
  Open Decision #2 stays open, and nothing needs installing locally under either option.

**Session storage.** `CHECKLIST.md` §3 asks for both restart-persistence and
`chrome.storage.session`, which cannot both hold — `storage.session` is in-memory and
cleared on restart. Resolved in favour of `chrome.storage.local`, the extension's private
area, unreadable by any web page. Recorded rather than silently ticking both boxes.

**Session expiry is silent.** A dead refresh token drops to the auth screen with no "your
session expired" notice. Someone who has not opened the panel in a month should see a
sign-in screen, not an alarm. Confirmed with Corby; commented at `useSession.ts:56`.

Still open: #2 clip toolchain, #3 unextractable sources, #4 claim policy, #5 deadline.

## 7. Traps found this session

1. **`flowType` defaults to `implicit`, not `pkce`.** supabase-js 2.111.0's
   `DEFAULT_AUTH_OPTIONS` sets `flowType: 'implicit'` — checked against the installed
   package. Under implicit the redirect carries a fragment and no `?code=`, so
   `exchangeCodeForSession` finds nothing and sign-in fails at the last hop, three
   redirects from the cause. `lib/supabase.ts` now sets `'pkce'` explicitly. Do not
   "simplify" it back to the default.
2. **Supabase calls the provider `twitter`; the spec calls it `x`.** Normalized in exactly
   two places — the signup trigger in `0001_profiles.sql`, and `sessionUserFrom()` in
   `useSession.ts`. Keep it that way.
3. **The whole OAuth chain is debuggable with `curl -L`,** without Chrome. Supabase's
   `/auth/v1/authorize?provider=…` shows whether the provider is configured *at Supabase*;
   following the `Location` to the provider shows whether the client is configured *at the
   provider*. Google encodes the real reason in a base64 `authError` query param while the
   visible page stays vague — decode it. This found `redirect_uri_mismatch` in seconds.
4. **The Supabase SQL editor runs a script in one transaction.** One bad statement rolls
   back everything, so a partial-looking failure leaves nothing behind.
5. **Quoted SQL identifiers with spaces do not survive copy-paste** through anything that
   applies typographic quotes, and the resulting syntax error points at the *next* line.
   Policy names are now bare identifiers.
6. **`process.env` is not populated when Vite evaluates the config.** `manifest.config.ts`
   exports `buildManifest(url)` and `vite.config.ts` supplies it via `loadEnv`, so the
   manifest's `host_permissions` and the client cannot point at different projects.
7. **Google's OAuth console moved** to the Google Auth Platform section. Old guides saying
   *APIs & Services → Credentials* still redirect but the labels differ. `SETUP.md` has
   direct links.
8. Still true from Phase 0: `packages/shared/src/index.ts` must stay **extensionless**
   (Turbopack), while `*.test.ts` must use explicit **`.ts`** (Node's ESM resolver).

## 8. Next phase brief — Phase 2, news-article clipping

Only after §3 and §4 are green.

**Goal:** the thinnest slice exercising all three hard requirements — capture a text
selection from a news article, persist it, and render a public SSR landing page with a
source link-back and a visible "File a claim" button.

**Files it will touch:** `apps/extension/` (content script, `activeTab` permission,
selection capture), `apps/web/src/app/a/[id]/` (the landing page),
`supabase/migrations/0002_annotations.sql`, `packages/shared/src/` (annotation types).

**Traps it will hit:**

- `apps/web` has never talked to Supabase — it has no client and no env file yet. Server
  components need the anon key too, and RLS must allow anonymous reads of annotations
  exactly as it already does for `profiles`.
- The content script needs a host permission or `activeTab`. Use `activeTab`, not
  `<all_urls>` — §4 has a box for it and it is currently ticked.
- Open Graph metadata has to be server-rendered. Do not let the landing page become a
  client component.

## 9. Kickoff prompt

```
Working in /Volumes/1/Jason Calacanis Annotated on the Annotated Chrome extension
(Jason Calacanis $5K bounty).

Read these first, in order:
  - handoffs/PHASE-1-HANDOFF.md   (state, what's verified, what's left, traps)
  - handoffs/PHASE-0-HANDOFF.md   (earlier context)
  - PLAN.md                        (phases + the one-phase-per-session protocol)
  - CHECKLIST.md                   (the authoritative spec boxes)

Phase 1 is code-complete but UNVERIFIED — no one has ever signed in, and the
extension has never been loaded into Chrome.

Finish Phase 1 before touching Phase 2:
  1. Section 3 of the handoff — enable X and disable Email on the Supabase
     project. The dashboard would not save X across five attempts and the
     Management API returned 403/1010; the untested lead is a different
     browser or a private window.
  2. Section 4 — build, load unpacked, and run the live verification:
     Google sign-in, X sign-in, full Chrome restart, sign-out.
  3. Update CHECKLIST.md and append the results to this handoff.

Then stop. Do not begin Phase 2 in the same session.
```

---

# 10. Phase 1 completion — 2026-08-03

Written after the live run. Everything here was observed, not inferred.

## 10.1 What actually blocked §3 — and it was not the dashboard

The dashboard was innocent. **Supabase has split this provider in two, and the halves
disagree:**

| Surface | Name it uses |
|---|---|
| Management API **write** | `external_x_*` |
| Management API **storage** | `external_x_*` and `external_twitter_*` exist as *separate, independent* keys |
| `/auth/v1/settings` **report** | `twitter` |
| `/auth/v1/authorize` **request** | `x` — `provider=twitter` 302s to `/` |

The dashboard's X form writes the `x` keys; the running auth service reads the `twitter`
keys. So all five saves on 2026-08-02 genuinely succeeded and the provider genuinely
stayed off. **No number of retries could have fixed it.** The first PATCH this session
reproduced the symptom exactly — HTTP 200, nothing persisted — which is what identified it.

Writing **both** key sets turned it green.

§3's stated diagnosis is therefore wrong on two counts, and both are worth carrying:

1. *"The payload was correct — field names came from Supabase's own OpenAPI spec"* — the
   spec section consulted was the **read** side. The write side wants `external_x_*`.
2. *"403/1010 is an authorization refusal"* — plausible but never retested. A fresh
   unscoped token returned **HTTP 200 on the first call**, both GET and PATCH. The token
   was the problem; the payload was *also* the problem.

**A fourth setting was missing and nobody knew.** `uri_allow_list` was the empty string and
`site_url` was `http://localhost:3000`. After Google consent, Supabase had no allowlisted
redirect, fell back to `SITE_URL`, and the extension's web view failed to load it — surfacing
as Chromium's *"Authorization page could not be loaded."* That reads like a credential
fault and is not one. It is now
`https://dhchpefbpodogohmnhmjjohknddmedpd.chromiumapp.org/*`.

## 10.2 Two real bugs found and fixed

**`signIn.ts` sent `provider: 'twitter'`.** Against this project that 302s to `/`, so X
sign-in would have failed *before* consent. Now sends `'x'`. `Provider` in supabase-js
2.111.0 accepts both spellings, so nothing but a live check could have caught this.

**The cancel-detection regex missed Chrome's actual wording.** `/cancel|closed by the
user|did not complete/` does not match `kUserRejected` — *"The user did not approve
access."* — so closing the consent window showed an error banner, the exact behavior the
code's comment says it prevents. Broadened. Confirmed correct in passing: the untouched
`kPageLoadFailure` path *did* surface as an error, which is what it should do.

## 10.3 Identity linking, and the stale-profile bug it caused

Signing in with X after Google produced **one** `auth.users` row, not two — Supabase links
identities when the email matches. That link is an `UPDATE`, and 0001's trigger only fired
on `INSERT`, so `profiles` kept the Google name and photo while the session showed X.
0001's own comment forbids exactly this: *"they must not disagree about a name."*

`supabase/migrations/0002_profile_sync.sql` fixes it — an upsert plus an
`after update on auth.users` trigger. Two choices in it are load-bearing:

- **It does not raise on `UPDATE`.** 0001 raises on an unrecognized provider, correct at
  signup. But this trigger now fires on ordinary `auth.users` writes, and an exception
  there aborts the write *inside* GoTrue — turning a cosmetic problem into a user who
  cannot authenticate. It skips silently instead.
- **A `when` guard restricts it to genuine metadata changes.** `auth.users` is written on
  every token refresh; without the guard it would rewrite an identical row forever.

**The trigger alone was not enough, and this is the trap.** It fires only when metadata
*changes* — but the damage predated it, and re-authenticating with the same provider
rewrites *identical* metadata, so there is nothing to react to. A one-time backfill was
required and is appended to 0002.

**`profiles.provider` still reads `google`, and that is correct.** Supabase keeps
`app_metadata.provider` as the account's *original* provider and tracks the rest in a
`providers` array. `sessionUserFrom()` reads the same field, so session and table now agree
on all four values. Rewriting it to `x` would re-break the invariant in the other direction.
**With linking on, `profiles.provider` means account origin, not most recent sign-in.**

## 10.4 Verified live

| Check | Result |
|---|---|
| `/auth/v1/settings` | `twitter: true`, `email: false`, `google: true`, nothing else |
| Extension loads, Chrome stable | ID reads `dhchpefbpodogohmnhmjjohknddmedpd` |
| Google sign-in from the side panel | session established |
| `profiles` row created by the trigger | `provider google`, `display_name Corby King`, Google avatar |
| Anonymous read of `profiles` | 200 with only the anon key — public-select RLS works |
| Sign-out | returned the panel to the auth screen |
| X sign-in from the side panel | session established, panel showed X handle and avatar |
| Profile after 0002 + backfill | `Blackrow` / `@corbytheking` / `pbs.twimg.com` avatar |
| **Full Chrome quit and reopen** | **still signed in** — `chrome.storage.local` persists |
| `npm run typecheck` | exit 0, 3 workspaces |
| `npm test --workspace @annotated/shared` | 14 passed, 0 failed |
| `npm run build:extension` | `✓ built` |

## 10.5 Rough edges, recorded not hidden

- **The side panel had to be reopened after X sign-in.** The flow completed and the session
  persisted, but the panel did not re-render until reopened. Known MV3 behavior — the
  panel's JS context is torn down while the auth window holds focus. Not fatal, not fixed.
  If the panel is closed *during* the flow, `launchWebAuthFlow`'s callback has nowhere to
  land and the attempt is silently lost; clicking again is safe.
- **`site_url` is still `http://localhost:3000`.** Harmless now. It becomes load-bearing in
  Phase 2, when public landing pages need a real deployed origin.
- **`CHECKLIST.md` had never had a single box ticked**, despite Phase 0 and Phase 1 both
  claiming "newly ticked" deltas. The file was untouched since commit `e44da42`. Thirteen
  boxes are now genuinely ticked; the deltas in §5 above and in the Phase 0 handoff were
  aspirational. **Verify a claimed tick against the file, not against a handoff.**

## 10.6 Checklist — actually ticked this time

§2: account creation via X or Google only. §3: X sign-in, Google sign-in, no
email/password anywhere, no third provider, OAuth from the extension surface, persistence
across restarts, sign-out. §4: MV3 + `sidePanel`, native side panel, opens from the toolbar
icon, scoped host permissions, works on Chrome stable.

**Left unticked, deliberately:**

- *Session token in `chrome.storage.session`* — unsatisfiable as written; it contradicts
  the restart-persistence box. Reasoning is now inline in `CHECKLIST.md`.
- *Public pages readable without an account* — the RLS mechanism is proven, but the
  annotation landing page and feed do not exist yet. Phase 2.
- *Unauthenticated users prompted before publishing* — publishing does not exist. Phase 2.
- *Side panel reads the active tab's URL* — Phase 0 code, never re-confirmed in a real
  panel this session. **One click to check; do it before trusting it.**

## 10.7 Tooling note

The DeepSeek free tier is **retired** — its endpoint 404s with a retirement notice, which
also removes the only tool-capable provider in `free-llm-delegate`. OpenRouter was
substituted (`nvidia/nemotron-3-ultra-550b-a55b:free`,
`poolside/laguna-s-2.1:free`). Cloudflare is unusable until both `cloudflare-account-id`
and `cloudflare-api-key` exist in the Keychain.

Of seven findings the free models produced on the auth code, **one was real** (the regex).
Two "blockers" were false — one refuted by supabase-js's own source, one by `AuthScreen.tsx`
— and one proposed fix, disabling `autoRefreshToken`, would have broken long-lived sessions.
The two models contradicted each other on the load-bearing claim, which is the argument for
running two. Treat their output as hypotheses, never as findings.

## 10.8 Phase 2 starts here

§8's brief stands. Two additions from this session:

- `apps/web` still has no Supabase client and no env file, **and** `site_url` must become a
  real origin before OAuth-adjacent flows work from the web surface.
- Anonymous RLS read is proven on `profiles`, so the same pattern will work for
  `annotations` — copy `profiles_select_public` in `0001_profiles.sql`.

Kickoff prompt in §9 is superseded: Phase 1 is done. Start Phase 2, and only Phase 2.
