import type { AuthProvider } from '@annotated/shared'

/**
 * The signed-out state of the side panel.
 *
 * Exactly two buttons, and nothing else that could take a credential. The bounty allows
 * "account creation via X or Google only" and separately states that no email/password
 * flow is required — so there is deliberately no email field, no password field, no
 * "other ways to sign in", and no third provider. That absence is a spec requirement, not
 * an unfinished screen.
 *
 * Styling is placeholder, like the rest of Phase 0/1 — visual design is produced
 * separately in Claude Design and replaces `sidepanel.css` wholesale.
 */
export function AuthScreen({
  onSignIn,
  pending,
  error,
}: {
  onSignIn: (provider: AuthProvider) => void
  pending: AuthProvider | null
  error: string | null
}) {
  return (
    <main className="panel panel--auth">
      <header className="panel__header">
        <h1 className="panel__brand">Annotated</h1>
        <p className="panel__phase">Clip anything. Say something about it.</p>
      </header>

      <section className="panel__section">
        <p className="panel__muted">
          Sign in to clip media from the page you&rsquo;re on and publish it with your
          commentary.
        </p>

        <div className="auth__buttons">
          <button
            className="panel__button auth__button"
            onClick={() => onSignIn('x')}
            disabled={pending !== null}
          >
            {pending === 'x' ? 'Opening X…' : 'Continue with X'}
          </button>
          <button
            className="panel__button auth__button"
            onClick={() => onSignIn('google')}
            disabled={pending !== null}
          >
            {pending === 'google' ? 'Opening Google…' : 'Continue with Google'}
          </button>
        </div>

        {error && (
          <p className="panel__error" role="alert">
            {error}
          </p>
        )}
      </section>

      <footer className="panel__section">
        <p className="panel__muted">
          <small>
            Annotated uses X or Google to sign you in. There is no password to create.
          </small>
        </p>
      </footer>
    </main>
  )
}
