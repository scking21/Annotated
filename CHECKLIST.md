# Annotated — Build Checklist

Derived from the bounty page at <https://annotated.lovable.app> ($5,000 winner-takes-all,
posted by Jason Calacanis). The bounty is judged on *"the cleanest, most complete
execution"* — so this is a completeness game. Every box here is either something the
page states, something the page's requirements force, or something the page leaves
genuinely undecided.

**Legend**

| Tag | Meaning |
|---|---|
| `(SPEC)` | Stated on the bounty page, verbatim or near-verbatim |
| `(IMPLIED)` | Engineering work the spec requires but does not name |
| `(OPEN)` | Not addressed by the bounty page — needs a decision, or a question to the LAUNCH team |

> Drafted with NVIDIA `z-ai/glm-5.2` via the `free-llm-delegate` skill, then reviewed
> and corrected against the source page. (DeepSeek was requested first but its endpoint
> returned HTTP 503 on three attempts.) Corrections applied: three items were mislabeled
> `(SPEC)` when the page never states them — a submission video, a contest deadline, and
> "fold-visible"; the server-side extraction pipeline was missing entirely; the
> OAuth-in-side-panel and DRM-podcast problems were added.

---

## 1. Hard Requirements — three non-negotiables, pass/fail

- [ ] Product ships as a Chrome **sidebar** extension — the sidebar is the primary surface, not just a web app (SPEC)
- [ ] Every annotation page includes a clearly visible **"File a claim"** button to dispute fair-use breaches (SPEC)
- [ ] All clipped content — text, audio, or video — links back to its **original source URL** (SPEC)

## 2. Spec Checklist — the eight explicit boxes (verbatim)

- [ ] Max clip size: 90 seconds (SPEC)
- [ ] Video clips must be downgraded to 240 pixels (< 480p) (SPEC)
- [ ] Every clip links back to its original source URL (SPEC)
- [ ] Visible "File a claim" button on every annotation (SPEC)
- [x] Account creation via X or Google only (SPEC)
- [ ] Public-facing social feed with follow + comment (SPEC)
- [ ] Commentary supports both text and recorded audio (SPEC)
- [ ] Sidebar Chrome extension is the primary surface (SPEC)

## 3. Auth & Accounts

- [x] X (Twitter) OAuth sign-in flow (SPEC)
- [x] Google OAuth sign-in flow (SPEC)
- [x] **No** email/password flow anywhere in the product (SPEC — "No email/password flow required")
- [x] No third auth provider is offered — X and Google **only** (SPEC)
- [x] OAuth completes from the extension surface, not only from the web app — MV3 side panels cannot host a third-party OAuth iframe, so the flow must round-trip through `chrome.identity.launchWebAuthFlow` or a hosted callback page (IMPLIED)
- [x] Auth state persists across browser restarts (IMPLIED)
- [ ] Session token stored in `chrome.storage.session` or an httpOnly cookie — never `localStorage` (IMPLIED)
  - **Unticked on purpose, and not fixable as written.** This box and "Auth state persists
    across browser restarts" above cannot both hold: `chrome.storage.session` is in-memory
    and cleared on restart. Resolved in Phase 1 in favour of `chrome.storage.local` — the
    extension's private area, unreadable by any web page. The clause that actually matters,
    *never `localStorage`*, is satisfied and was verified. Left unticked rather than
    silently redefining the box.
- [ ] Unauthenticated users are prompted to sign in before publishing (IMPLIED)
- [x] Sign-out clears the session and returns the side panel to the auth screen (IMPLIED)
- [ ] Public pages (annotation landing, feed) are readable **without** an account (IMPLIED)

## 4. Chrome Sidebar Extension (MV3 side panel)

- [x] `manifest.json` is Manifest V3 and declares the `sidePanel` permission (IMPLIED)
- [x] Extension opens in Chrome's **native side panel** — not a popup, not an injected overlay, not a separate window (SPEC)
- [x] Side panel opens from the toolbar icon (IMPLIED)
- [ ] Side panel reads the active tab's URL and offers it as the clip candidate — "use the page they're already on" (SPEC)
- [ ] Side panel accepts a **pasted URL** as an alternative source (SPEC)
- [ ] Side panel prompts for clip **start and end** for video and audio sources (SPEC)
- [ ] Side panel captures the user's **text selection** for news articles (SPEC)
- [ ] A **Publish** action generates the landing page and posts to the feed (SPEC — "Publish" appears in the page's mock UI)
- [ ] Side panel renders correctly on youtube.com, news sites, and podcast pages without CSP violations (IMPLIED)
- [x] Host permissions are scoped, not `<all_urls>` unless genuinely required (IMPLIED)
- [ ] Clip generation survives service-worker termination — long jobs are handed to the backend, not held in the worker (IMPLIED)
- [x] Works on Chrome **stable** (IMPLIED)
- [ ] Side panel state survives tab switches without losing an in-progress clip (IMPLIED)

## 5. Clipping Engine

### Shared

- [ ] Clip extraction and transcoding run **server-side** — a browser extension cannot reliably fetch and transcode third-party media (IMPLIED)
- [ ] Clip generation is **asynchronous** with a visible progress/pending state in the side panel (IMPLIED)
- [ ] The 90-second ceiling is enforced **server-side**, not only in the UI (IMPLIED)
- [ ] Source URL is captured at clip time and stored on the record — it is the input to hard requirement #3 (SPEC)
- [ ] Source type (YouTube / article / podcast) is detected from the URL and stored (SPEC)
- [ ] (OPEN) Legal/ToS exposure of fetching YouTube and podcast media is acknowledged — the spec's 90s + 240p limits and the "File a claim" button exist to argue fair use, but the extraction method is a decision to make deliberately

### YouTube videos

- [ ] Clip up to **90 seconds** from a YouTube video (SPEC)
- [ ] Output video is downscaled to **240p**, confirmed **< 480p** (SPEC)
- [ ] Start and end times are user-specified, not auto-selected (SPEC)
- [ ] `youtube.com/watch?v=...` is auto-detected as a supported source (SPEC)
- [ ] Clipped video is stored and served from Annotated's own origin/CDN (IMPLIED)
- [ ] Original watch URL — including the start timestamp — is linked on the annotation page (SPEC)

### News articles

- [ ] User highlights a passage; only the **selection** is captured, not the full page (SPEC)
- [ ] Article metadata is pulled alongside the text: title, author, publication, publish date where available (SPEC)
- [ ] Original article URL is linked on the annotation page (SPEC)
- [ ] Selection captured via the Selection API and shown back for confirmation before publish (IMPLIED)
- [ ] Captured passage renders as a standalone attributed quote (IMPLIED)
- [ ] Paywalled and JS-rendered articles degrade gracefully rather than publishing an empty clip (IMPLIED)

### Podcasts

- [ ] Grab a **90-second** audio segment (SPEC)
- [ ] Start and end times are user-specified (SPEC)
- [ ] Original episode URL is linked on the annotation page (SPEC)
- [ ] Audio stored in a web-playable format at a modest bitrate (IMPLIED)
- [ ] Episode audio is resolved from the page — RSS enclosure or a direct audio element (IMPLIED)
- [ ] (OPEN) DRM-locked platforms (Spotify-exclusive, Apple Podcasts subscriber-only) cannot be extracted — decide whether these are unsupported or fall back to a timestamped deeplink

## 6. Annotation Landing Page

- [ ] Every annotation has a unique, public URL (IMPLIED)
- [ ] Page displays the clipped media — video player, audio player, or quoted text (SPEC)
- [ ] Page displays the user's text and/or audio commentary (SPEC)
- [ ] Page links back to the **original source URL** (SPEC)
- [ ] Page shows a visible **"File a claim"** button (SPEC)
- [ ] Page is viewable **without** an account (IMPLIED)
- [ ] Page shows the annotator's identity — display name and avatar (IMPLIED)
- [ ] Page shows clip metadata — source domain and clip timestamps or selection range (IMPLIED)
- [ ] Open Graph / Twitter Card metadata so the page previews correctly when shared (IMPLIED)
- [ ] Page is responsive and works on mobile browsers — it is public content, not extension-gated (IMPLIED)
- [ ] Page renders server-side or pre-rendered so crawlers and social unfurlers see real content (IMPLIED)

## 7. Commentary — text + audio

- [ ] User can write a **text** annotation on a clip (SPEC)
- [ ] User can record an **audio** commentary on a clip (SPEC)
- [ ] Both are supported — not one or the other (SPEC)
- [ ] Audio recorded in-browser via MediaRecorder, with mic-permission handling in the side panel (IMPLIED)
- [ ] Recorded audio uploads and plays back on the landing page (IMPLIED)
- [ ] Audio playback widget appears on the landing page only when audio commentary exists (IMPLIED)
- [ ] At least one form of commentary is required before publish (IMPLIED)
- [ ] (OPEN) Whether audio commentary has its own length cap — the 90s limit is stated for *clips*, not commentary

## 8. Social Feed

- [ ] Public feed showing annotations from all users (SPEC)
- [ ] Users can **follow** other users (SPEC)
- [ ] Users can **comment** on other users' annotations (SPEC)
- [ ] Public user profiles listing that user's annotations (IMPLIED)
- [ ] Feed item shows source type, clip preview, commentary excerpt, and author (IMPLIED)
- [ ] Follow relationships persist server-side; follower/following counts are correct (IMPLIED)
- [ ] Comments show author identity and timestamp, and persist on reload (IMPLIED)
- [ ] Feed has a defined ordering — recency or engagement, pick one and implement it (IMPLIED)
- [ ] Feed is reachable from inside the side panel, not only on the web — step 06 is part of the one-product journey (SPEC)
- [ ] Feed paginates or infinite-scrolls rather than loading everything (IMPLIED)

## 9. Fair-use / "File a claim" flow

- [ ] "File a claim" button renders on **every** annotation landing page (SPEC)
- [ ] Button is **clearly visible** — not buried in a footer or behind a menu (SPEC)
- [ ] Button opens a claim form or modal collecting the claimant's description of the breach (IMPLIED)
- [ ] Claim form is usable **without** an Annotated account (IMPLIED)
- [ ] Claim record captures: annotation URL, original source URL, annotator ID, claimant contact, description, timestamp (IMPLIED)
- [ ] Claims persist server-side and are retrievable by an admin (IMPLIED)
- [ ] (OPEN) Whether a claim takes the annotation down automatically, flags it, or only queues it for review — the spec requires the button, not the resolution policy

## 10. Submission & judging readiness

- [ ] Extension loads unpacked in `chrome://extensions` from a clean checkout (IMPLIED)
- [ ] All three source types work end-to-end: YouTube, news article, podcast (SPEC)
- [ ] The full journey is continuous and working: sign in → pick source → choose clip → generate landing page → add commentary → browse feed → follow → comment (SPEC — the six steps)
- [ ] The three hard requirements are each demonstrable live (SPEC)
- [ ] 90-second and 240p constraints verified against at least one real YouTube clip (SPEC)
- [ ] "File a claim" visible on a live annotation page in the submission (SPEC)
- [ ] Source link-back visible on every annotation page in the submission (SPEC)
- [ ] No mock-only surfaces — every button has a working handler (IMPLIED)
- [ ] Entry submitted via the bounty's "Submit Your Entry" flow (SPEC)
- [ ] (OPEN) Contest deadline, submission format, and whether a demo video is expected — **not stated on the bounty page; ask the LAUNCH team**

---

## Source material

The bounty page's own words, preserved so this checklist can be audited without
re-fetching a page that may change.

**Concept.** "Annotated is a sidebar Chrome extension that lets users highlight and
quickly clip media, text, audio, or video, from any website, then add their own
commentary and annotations. Annotations are saved on a landing page that links back to
the original source, and shared on a public social media feed. Users can follow one
another and engage with each others' annotations."

**Supported source types.** YouTube videos — clip up to 90s, downscale to 240p. News
articles — highlight a passage, pull text + metadata. Podcasts — grab a 90-second audio
segment.

**The six-step journey.** 01 Sign up with X or Google · 02 Pick a source · 03 Choose what
to clip · 04 Generate the clip & landing page · 05 Add commentary · 06 Browse the social
feed.

**Stated limits.** Max clip length 90 seconds. Video resolution 240p (< 480p).

**Judging.** "Build the Chrome sidebar extension to spec, then submit your entry. The
cleanest, most complete execution wins."
