import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { annotationUrl, excerpt, type AnnotationWithAuthor } from '@annotated/shared'
import { getAnnotation } from '@/lib/annotations'
import { siteOrigin } from '@/lib/supabase'
import { ClaimButton } from './ClaimButton'

/**
 * An annotation's public page. This route carries two of the bounty's three hard
 * requirements on its own: the link back to the original source, and a clearly visible
 * "File a claim" button.
 *
 * ## Rendering
 *
 * `force-dynamic`, deliberately. Without it Next caches the rendered route, so editing or
 * deleting an annotation would leave the old copy served indefinitely — and a stale public
 * page is exactly the thing the claim flow exists to correct. Cache Components is not
 * enabled in `next.config.ts`, so this export is still the operative lever rather than the
 * no-op it becomes under that flag.
 *
 * It renders on the server either way, which is what CHECKLIST.md §6 requires: crawlers
 * and social unfurlers must see real content, not an empty shell that hydrates.
 */
export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ id: string }> }

/**
 * `params` is a Promise and must be awaited — true since Next 15, and it fails as a type
 * error rather than silently, which is the good outcome.
 */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  const annotation = await getAnnotation(id)
  if (!annotation) return { title: 'Annotation not found' }

  const title = annotation.title ?? `A clip from ${annotation.source_host}`
  const byline = annotation.author?.display_name ?? 'someone'
  const description = annotation.quote
    ? excerpt(annotation.quote, 200)
    : `Annotated by ${byline}.`

  const url = annotationUrl(siteOrigin(), annotation.id)

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'article',
      title,
      description,
      url,
      siteName: 'Annotated',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
    },
  }
}

export default async function AnnotationPage({ params }: Props) {
  const { id } = await params
  const annotation = await getAnnotation(id)
  if (!annotation) notFound()

  const url = annotationUrl(siteOrigin(), annotation.id)

  return (
    <main className="annotation">
      <Byline annotation={annotation} />

      <blockquote className="annotation__quote">{annotation.quote}</blockquote>

      <Attribution annotation={annotation} />

      {/* Hard requirement #3. A plain anchor, above the fold, with the destination host
          visible in the label — a link-back nobody can find satisfies nothing.
          `noopener` is set because the annotated source is by definition a third party. */}
      <p className="annotation__source">
        <a
          className="annotation__source-link"
          href={annotation.source_url}
          target="_blank"
          rel="noopener noreferrer"
        >
          Read the original on {annotation.source_host} ↗
        </a>
      </p>

      {/* Hard requirement #2. */}
      <ClaimButton annotationUrl={url} sourceUrl={annotation.source_url} />
    </main>
  )
}

function Byline({ annotation }: { annotation: AnnotationWithAuthor }) {
  const author = annotation.author
  return (
    <header className="annotation__header">
      {author?.avatar_url && (
        // Plain <img>, not next/image: these are provider-hosted avatars on domains we do
        // not control (pbs.twimg.com, lh3.googleusercontent.com), and next/image would
        // need every one allow-listed in next.config.ts. Two of them, 32px.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          className="annotation__avatar"
          src={author.avatar_url}
          alt=""
          width={32}
          height={32}
        />
      )}
      <div>
        <p className="annotation__author">{author?.display_name ?? 'An Annotated user'}</p>
        {author?.handle && <p className="annotation__handle">@{author.handle}</p>}
      </div>
      <time className="annotation__date" dateTime={annotation.created_at}>
        {formatDate(annotation.created_at)}
      </time>
    </header>
  )
}

/**
 * What the quote is attributed to.
 *
 * Every field here is nullable in the schema because extraction genuinely fails on
 * paywalled and JS-rendered pages, so each one is rendered only if present. The host is
 * the guaranteed fallback — it always exists, and "a passage from nytimes.com" is a true
 * attribution even when nothing else was found.
 */
function Attribution({ annotation }: { annotation: AnnotationWithAuthor }) {
  const parts = [
    annotation.author_name && `By ${annotation.author_name}`,
    annotation.publication ?? annotation.source_host,
    annotation.published_at && formatDate(annotation.published_at),
  ].filter(Boolean) as string[]

  return (
    <div className="annotation__attribution">
      {annotation.title && <p className="annotation__title">{annotation.title}</p>}
      <p className="annotation__meta">{parts.join(' · ')}</p>
    </div>
  )
}

/**
 * Fixed locale and an explicit UTC zone.
 *
 * This page is server-rendered and then cached by CDNs and unfurlers, so a date formatted
 * in the *server's* locale would be shown to everyone regardless of theirs — and
 * `toLocaleDateString()` with no zone renders differently on the server than in the
 * browser, which React reports as a hydration mismatch.
 */
function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
}
