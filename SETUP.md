# Setup — Supabase and the two OAuth apps

One-time, and the only part of this project that cannot be done from the repo. Nothing
here needs Docker, Postgres, or `ffmpeg` installed locally.

Work top to bottom: each step produces a value the next one needs.

---

## 0. The extension ID — already fixed

Nothing to do here. The manifest carries a `key` field, which pins the ID permanently:

```
dhchpefbpodogohmnhmjjohknddmedpd
```

So the extension's OAuth redirect URL — needed in step 1 — is:

```
https://dhchpefbpodogohmnhmjjohknddmedpd.chromiumapp.org/
```

> Without the pinned `key`, Chrome derives an unpacked extension's ID from its absolute
> path, so it changes whenever the repo moves or someone else checks it out — silently
> breaking sign-in for everyone but the machine it was configured on. The public half of
> the key is committed; the private half (`apps/extension/key.pem`) is gitignored and is
> only needed to publish to the Web Store. Don't delete it — regenerating changes the ID.

---

## 1. Supabase project

<https://supabase.com/dashboard> → **New project**. Any region; the free tier is fine.

**Project Settings → API** gives two values. Put them in
`apps/extension/.env.local` (copy `apps/extension/.env.local.example`):

| Dashboard field | Env var |
|---|---|
| Project URL | `VITE_SUPABASE_URL` |
| `anon` `public` key | `VITE_SUPABASE_ANON_KEY` |

Do **not** copy the `service_role` key anywhere. It bypasses row-level security.

The project URL contains your project ref — `https://<REF>.supabase.co`. Both OAuth apps
below need this callback:

```
https://<REF>.supabase.co/auth/v1/callback
```

**Authentication → URL Configuration → Redirect URLs** → add:

```
https://dhchpefbpodogohmnhmjjohknddmedpd.chromiumapp.org/
```

Sign-in fails with a redirect error if this is missing. It is the single most commonly
skipped step here.

---

## 2. Google OAuth app

<https://console.cloud.google.com> → create or pick a project.

1. **APIs & Services → OAuth consent screen.** External. Fill in app name and support
   email. While the app is in *Testing*, only accounts listed under **Test users** can
   sign in — add your own Google account, or publish the app.
2. **APIs & Services → Credentials → Create credentials → OAuth client ID.**
   - Application type: **Web application** (*not* "Chrome extension" — the browser never
     talks to Google directly; Supabase does)
   - Authorized redirect URI: `https://<REF>.supabase.co/auth/v1/callback`
3. Copy the **Client ID** and **Client secret**.
4. Supabase → **Authentication → Sign In / Providers → Google** → enable, paste both,
   save.

---

## 3. X (Twitter) OAuth app

<https://developer.x.com/en/portal/dashboard> → create a project and an app.

1. App settings → **User authentication settings** → Set up.
2. **App permissions:** *Read* is enough — we only read a name, handle, and avatar.
3. **Type of App:** **Web App, Automated App or Bot** — this is the confidential-client
   option, and it is the one that issues a client secret.
4. **Callback URI / Redirect URL:** `https://<REF>.supabase.co/auth/v1/callback`
5. **Website URL:** anything valid; not used by the flow.
6. Copy the **OAuth 2.0 Client ID** and **Client Secret**. The secret is shown **once** —
   if you lose it, regenerate.
7. Supabase → **Authentication → Sign In / Providers → X (Twitter) (OAuth 2.0)** →
   enable, paste both, save.

> Pick the **OAuth 2.0** provider row, not the legacy *Twitter (OAuth 1.0a)* one, which
> Supabase has marked for deprecation.

---

## 4. Schema

```bash
npx supabase link --project-ref <REF>
npx supabase db push
```

Applies `supabase/migrations/`. No global install — `npx` fetches the CLI.

---

## 5. Check it

```bash
npm run build:extension
```

Reload the extension at `chrome://extensions`, open the side panel, and sign in with each
provider. Full verification lives in the Phase 1 handoff.

---

## If sign-in fails

| Symptom | Cause |
|---|---|
| `redirect_uri_mismatch` from Google or X | The provider's callback is not exactly `https://<REF>.supabase.co/auth/v1/callback` |
| Consent completes, then the panel does nothing | `https://dhchpefbpodogohmnhmjjohknddmedpd.chromiumapp.org/` missing from Supabase → URL Configuration → Redirect URLs |
| `Unsupported provider` from Supabase | Provider toggle is off, or credentials were pasted without saving |
| Google returns `access_denied` | Consent screen is in *Testing* and your account is not a listed test user |
| The extension ID is not the one above | `apps/extension/key.pem` was deleted and a new key generated. Restore it, or re-derive the ID and update Supabase |
| Build fails with "VITE_SUPABASE_URL is required" | `apps/extension/.env.local` is missing — step 1 |
