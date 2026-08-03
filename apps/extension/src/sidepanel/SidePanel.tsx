import { useState } from 'react'
import { clipModeFor, detectSource, sourceLabel, type DetectedSource } from '@annotated/shared'
import { useActiveTab } from './useActiveTab'
import { useSession } from './auth/useSession'
import { useCapture } from './capture/useCapture'
import { AuthScreen } from './AuthScreen'
import { CapturePanel } from './CapturePanel'
import './sidepanel.css'

/**
 * The side panel.
 *
 * Phase 1 put an auth gate in front of the Phase 0 source-detection UI. Phase 2 adds the
 * article clipping flow behind it. The panel still reads the active tab, still classifies
 * it, and still accepts a pasted URL — unchanged. YouTube and podcast clipping is Phase 4.
 *
 * Styling here is placeholder only. Visual design is being produced separately in
 * Claude Design and will replace `sidepanel.css` wholesale.
 */
export function SidePanel() {
  const { status, user, error, pending, signIn, signOut } = useSession()

  // `unknown` is not `signedOut`. Reading the stored session is asynchronous, and
  // rendering the auth screen during that window would flash a sign-in prompt at someone
  // who is already signed in, every single time they open the panel.
  if (status === 'unknown') {
    return (
      <main className="panel">
        <p className="panel__muted">Loading…</p>
      </main>
    )
  }

  if (status === 'signedOut' || !user) {
    return <AuthScreen onSignIn={signIn} pending={pending} error={error} />
  }

  return <ClipPanel user={user} onSignOut={signOut} error={error} />
}

function ClipPanel({
  user,
  onSignOut,
  error,
}: {
  user: NonNullable<ReturnType<typeof useSession>['user']>
  onSignOut: () => void
  error: string | null
}) {
  const { source: tabSource, loading } = useActiveTab()
  const capture = useCapture()
  const [pasted, setPasted] = useState('')

  // A pasted URL wins over the current tab — the spec offers both, and an explicit paste
  // is a stronger signal of intent than whatever tab happens to be focused.
  const pastedSource = pasted.trim() ? detectSource(normalizeInput(pasted.trim())) : null
  const active = pastedSource ?? tabSource

  // A capture in hand outranks whatever the tab says. The right-click path can deliver one
  // from a tab the user has since navigated away from, and dropping the clip because the
  // active tab is now a YouTube page would lose work that is already done.
  const showCapture = capture.capture !== null || active?.type === 'article'

  return (
    <main className="panel">
      <header className="panel__header">
        <h1 className="panel__brand">Annotated</h1>
        <div className="panel__account">
          {user.avatarUrl && (
            <img className="panel__avatar" src={user.avatarUrl} alt="" width={24} height={24} />
          )}
          <span className="panel__name">{user.handle ? `@${user.handle}` : user.displayName}</span>
          <button className="panel__link" onClick={onSignOut}>
            Sign out
          </button>
        </div>
      </header>

      {error && (
        <p className="panel__error" role="alert">
          {error}
        </p>
      )}

      <section className="panel__section">
        <h2 className="panel__label">Current page</h2>
        {loading ? (
          <p className="panel__muted">Reading active tab…</p>
        ) : tabSource ? (
          <SourceCard source={tabSource} />
        ) : (
          <p className="panel__muted">
            No readable page. Chrome hides the URL of internal pages such as
            <code> chrome://</code> and the Web Store.
          </p>
        )}
      </section>

      <section className="panel__section">
        <h2 className="panel__label">Or paste a URL</h2>
        <input
          className="panel__input"
          type="url"
          inputMode="url"
          placeholder="https://youtube.com/watch?v=…"
          value={pasted}
          onChange={(e) => setPasted(e.target.value)}
          spellCheck={false}
        />
        {pastedSource && <SourceCard source={pastedSource} />}
      </section>

      {showCapture ? (
        <CapturePanel capture={capture} />
      ) : (
        <section className="panel__section">
          <h2 className="panel__label">Next step</h2>
          <p className="panel__muted">
            {active && active.type !== 'unsupported'
              ? nextStepFor(active)
              : 'Open a YouTube video, news article, or podcast episode to begin.'}
          </p>
          <button
            className="panel__button"
            disabled
            title="Video and audio clipping arrives in Phase 4"
          >
            Clip
          </button>
        </section>
      )}
    </main>
  )
}

function SourceCard({ source }: { source: DetectedSource }) {
  const mode = clipModeFor(source.type)
  return (
    <div className="card" data-type={source.type}>
      <div className="card__row">
        <span className="card__badge">{sourceLabel(source.type)}</span>
        <span className="card__host">{source.host || '—'}</span>
      </div>
      <p className="card__url" title={source.url}>
        {source.url}
      </p>
      <dl className="card__meta">
        <div>
          <dt>Clip by</dt>
          <dd>{mode === 'timestamps' ? 'start / end time' : mode === 'selection' ? 'text selection' : '—'}</dd>
        </div>
        {source.videoId && (
          <div>
            <dt>Video id</dt>
            <dd>{source.videoId}</dd>
          </div>
        )}
        {source.startHint !== undefined && (
          <div>
            <dt>Starts at</dt>
            <dd>{formatSeconds(source.startHint)}</dd>
          </div>
        )}
      </dl>
    </div>
  )
}

function nextStepFor(source: DetectedSource): string {
  switch (clipModeFor(source.type)) {
    case 'timestamps':
      return 'You will pick a start and end time, up to 90 seconds.'
    case 'selection':
      return 'You will highlight the passage you want to capture.'
    default:
      return 'This page cannot be clipped.'
  }
}

/** Lets the user paste `youtube.com/…` without a scheme and still get a match. */
function normalizeInput(value: string): string {
  return /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`
}

/** `90` → `1:30`, `3723` → `1:02:03`. Hours matter: YouTube share links routinely carry
 *  timestamps deep into long videos, and `62:03` reads as a minute count. */
function formatSeconds(total: number): string {
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}
