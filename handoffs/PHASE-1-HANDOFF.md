# Phase 1 Handoff — Auth

Written 2026-08-02. Self-contained: the next session starts cold.

Read [PLAN.md](../PLAN.md) for the phase list and session protocol,
[CHECKLIST.md](../CHECKLIST.md) for the authoritative spec boxes, and
[SETUP.md](../SETUP.md) for the OAuth console walkthrough.

> **Phase 1 is NOT complete.** The code is written, committed, and typechecks; the
> backend is two dashboard toggles short of working. **Finish Phase 1 before starting
> Phase 2.** Section 3 says exactly what is left, and it is small.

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
