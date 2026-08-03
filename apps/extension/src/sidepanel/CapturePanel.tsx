import { useState } from 'react'
import { isPublishable, normalizeSelection, type ArticleCapture } from '@annotated/shared'
import type { CaptureState } from './capture/useCapture'
import { publishArticleCapture } from './capture/publish'

/**
 * The article clipping flow: capture → confirm → publish.
 *
 * The confirmation step is a requirement, not a nicety — CHECKLIST.md §5 asks for the
 * selection to be "shown back for confirmation before publish". It is also the only place
 * the user can see that we read the wrong author off the page and fix it before it becomes
 * a public byline.
 *
 * Styling is placeholder, like the rest of `sidepanel.css`. Visual design is produced
 * separately in Claude Design.
 */

interface Props {
  capture: CaptureState
}

export function CapturePanel({ capture }: Props) {
  const { capture: pending, capturing, error, captureFromActiveTab, discard, amend } = capture
  const [publishing, setPublishing] = useState(false)
  const [publishError, setPublishError] = useState<string | null>(null)
  const [published, setPublished] = useState<{ id: string; url: string } | null>(null)

  async function onPublish() {
    if (!pending) return
    setPublishing(true)
    setPublishError(null)
    try {
      const result = await publishArticleCapture(pending)
      setPublished(result)
      // Clear the drop box, not just component state — otherwise reopening the panel
      // resurrects a clip that has already been published.
      await discard()
    } catch (cause) {
      setPublishError(cause instanceof Error ? cause.message : 'Could not publish.')
    } finally {
      setPublishing(false)
    }
  }

  if (published) {
    return (
      <section className="panel__section">
        <h2 className="panel__label">Published</h2>
        <p className="panel__muted">Your annotation is live at its own public page.</p>
        <a className="panel__url" href={published.url} target="_blank" rel="noreferrer">
          {published.url}
        </a>
        <button className="panel__button" onClick={() => setPublished(null)}>
          Clip something else
        </button>
      </section>
    )
  }

  if (!pending) {
    return (
      <section className="panel__section">
        <h2 className="panel__label">Clip this article</h2>
        <p className="panel__muted">
          Highlight the passage you want to keep, then capture it.
        </p>
        <button className="panel__button" onClick={captureFromActiveTab} disabled={capturing}>
          {capturing ? 'Capturing…' : 'Capture selection'}
        </button>
        {error && (
          <p className="panel__error" role="alert">
            {error.message}
          </p>
        )}
        <p className="panel__hint">
          You can also right-click any selection and choose <b>Clip with Annotated</b>.
        </p>
      </section>
    )
  }

  const quote = normalizeSelection(pending.selectionText)

  return (
    <section className="panel__section">
      <h2 className="panel__label">Confirm your clip</h2>

      <blockquote className="quote">{quote}</blockquote>
      <p className="panel__hint">{quote.length} characters selected</p>

      <MetadataFields capture={pending} onChange={amend} />

      <p className="panel__hint">
        Links back to <span className="panel__mono">{pending.host}</span>
      </p>

      {publishError && (
        <p className="panel__error" role="alert">
          {publishError}
        </p>
      )}

      <div className="panel__actions">
        <button
          className="panel__button"
          onClick={onPublish}
          disabled={publishing || !isPublishable(pending)}
        >
          {publishing ? 'Publishing…' : 'Publish'}
        </button>
        <button className="panel__link" onClick={discard} disabled={publishing}>
          Discard
        </button>
      </div>
    </section>
  )
}

/**
 * The extracted metadata, editable.
 *
 * Every field is optional in the schema because extraction genuinely fails on paywalled
 * and JS-rendered pages. Rather than hiding the blanks, they are shown as empty inputs
 * with the placeholder saying what was not found — the user knows the article's author
 * even when the markup does not say so, and a public quote attributed to nobody is worse
 * than one they spent five seconds fixing.
 */
function MetadataFields({
  capture,
  onChange,
}: {
  capture: ArticleCapture
  onChange: (patch: Partial<ArticleCapture>) => void
}) {
  const field = (
    label: string,
    key: 'title' | 'authorName' | 'publication',
    placeholder: string,
  ) => (
    <label className="field" key={key}>
      <span className="field__label">{label}</span>
      <input
        className="panel__input"
        value={capture[key] ?? ''}
        placeholder={placeholder}
        onChange={(e) => onChange({ [key]: e.target.value || undefined })}
      />
    </label>
  )

  return (
    <div className="panel__section">
      {field('Headline', 'title', 'Not found on the page')}
      {field('Author', 'authorName', 'Not found on the page')}
      {field('Publication', 'publication', capture.host)}
      {capture.publishedAt && (
        <p className="panel__hint">
          Published {new Date(capture.publishedAt).toLocaleDateString()}
        </p>
      )}
    </div>
  )
}
