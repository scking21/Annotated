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

> **Read this first — it is where most online guides will send you wrong.**
>
> Nearly every "Google OAuth in a Chrome extension" tutorial tells you to create an
> OAuth client of type **Chrome Extension** and add an `oauth2` block to the manifest.
> Do **not** do that. That is a different architecture — `chrome.identity.getAuthToken`,
> which is Google-only, binds to whichever account is signed into Chrome, and hands back
> a *Google* token rather than a Supabase session. It cannot produce an X login, so it
> cannot satisfy the spec.
>
> In our flow the browser never talks to Google at all. Supabase does, server-side. So
> Google must see an ordinary **Web application** client whose redirect URI is a normal
> HTTPS URL — Supabase's.

Google also reorganised this console: older guides say *APIs & Services → Credentials*,
which now redirects to the **Google Auth Platform** section. Use the direct links below
and the naming will match what you see.

1. <https://console.cloud.google.com/projectcreate> → create a project (or pick one).
2. **Branding** — <https://console.cloud.google.com/auth/branding>
   - App name, user support email, developer contact email. That is enough.
3. **Audience** — <https://console.cloud.google.com/auth/audience>
   - User type **External**.
   - While *Publishing status* is **Testing**, only accounts listed under **Test users**
     can sign in. **Add your own Google account here.** Skipping this is the single most
     common cause of `access_denied` after consent.
4. **Data access** — <https://console.cloud.google.com/auth/scopes> → *Add or remove
   scopes* → tick `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`.
   These three are non-sensitive, so they need no Google review.
5. **Clients** — <https://console.cloud.google.com/auth/clients> → *Create client*
   - Application type: **Web application**
   - **Authorized redirect URIs** → Add: `https://<REF>.supabase.co/auth/v1/callback`
   - **Authorized JavaScript origins** → leave **empty**. It only matters for browser-side
     Google SDKs and One Tap; our token exchange happens server-side at Supabase. Guides
     that insist on filling this in are written for single-page apps.
6. Copy the **Client ID** and **Client secret**.
7. Supabase → **Authentication → Sign In / Providers → Google** → enable, paste both,
   save.

---

## 3. X (Twitter) OAuth app

> **Three forks here, and picking wrong on any of them dead-ends you.**
>
> 1. **OAuth 2.0, not OAuth 1.0a.** X still supports both and Supabase still lists both.
>    Most older tutorials are 1.0a and tell you to copy the *API Key* and *API Secret* —
>    those are the wrong credentials entirely. You want the **OAuth 2.0 Client ID** and
>    **Client Secret**, which live in a separate block on the same page.
> 2. **Web App, not Native or SPA.** X's "Type of App" question decides whether you get a
>    client secret at all. *Native App* and *Single page App* are public clients and issue
>    **no secret** — and Supabase requires one, because it performs the token exchange
>    server-side. If you reach the Supabase form and have nothing to paste into
>    *Client Secret*, this is why.
> 3. **The app must live inside a Project.** A standalone app does not get v2 API access.

1. <https://developer.x.com/en/portal/dashboard> → create a **Project**, then an **App**
   inside it.
2. App settings → **User authentication settings** → *Set up*.
3. **App permissions:** **Read** — we only ever read a name, handle, and avatar.
   - *Request email from users* is optional and we leave it **off**. Turning it on makes
     X require a **Terms of service URL** and **Privacy policy URL**, which this project
     does not have yet. Supabase creates the account fine without an email, and nothing
     in Annotated reads one — `profiles` stores name, handle, and avatar only.
4. **Type of App:** **Web App, Automated App or Bot** — the confidential-client option.
5. **Callback URI / Redirect URL:** `https://<REF>.supabase.co/auth/v1/callback`
6. **Website URL:** any valid URL. Not used by the flow, but the form requires it.
7. Save, then go to **Keys and tokens**. Under **OAuth 2.0 Client ID and Client Secret**,
   copy the Client ID; the secret is shown once at creation, so hit *Regenerate* if you
   did not capture it.
8. Supabase → **Authentication → Sign In / Providers → X (Twitter) (OAuth 2.0)** →
   enable, paste both, and **turn on "Allow users without an email"**, then save.

> **That toggle is not optional here, and it is a consequence of step 3.** Because we left
> *Request email from users* off in the X portal, X returns a profile with no email
> address. With the toggle off, Supabase rejects the sign-in entirely —
> *"Error getting user email from external provider"* — after consent has already
> succeeded, which reads like a credential problem and is not one. Google is unaffected:
> the `email` scope means it always returns one.
>
> **Check you pasted X's credentials, not Google's.** Both providers have identically
> named *Client ID* and *Client Secret* fields, and it is an easy mis-paste. A Google
> client ID ends in `.apps.googleusercontent.com`; an X OAuth 2.0 client ID is a ~34-char
> base64 string with no dots, e.g. `SVVhbDhkS0ZlUEtGUlBRUXJXSXo6MTpjaQ`.

> **Residual risk worth knowing.** X has narrowed its free API tier repeatedly. Supabase's
> own docs do not flag a tier requirement for sign-in, and OAuth 2.0 user-context auth has
> stayed available on the free tier — but if X sign-in fails with an entitlement or
> access-level error rather than a redirect error, that is the cause, and it is a billing
> question rather than a configuration one. Google is unaffected either way.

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
| Google returns `access_denied` | Consent screen is in *Testing* and your account is not a listed test user (step 2.3) |
| Nothing to paste into X's *Client Secret* | The X app's *Type of App* is Native or SPA. Change it to **Web App, Automated App or Bot** |
| X sign-in fails with an access-level or entitlement error | Not configuration — X's API tier. See the note at the end of step 3 |
| Supabase shows two X rows and you used the wrong one | Credentials are not interchangeable. OAuth 1.0a wants API Key/Secret; OAuth 2.0 wants Client ID/Secret |
| The extension ID is not the one above | `apps/extension/key.pem` was deleted and a new key generated. Restore it, or re-derive the ID and update Supabase |
| Build fails with "VITE_SUPABASE_URL is required" | `apps/extension/.env.local` is missing — step 1 |
