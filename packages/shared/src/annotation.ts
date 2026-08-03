/**
 * Annotations — the shape a published clip takes, shared by the panel that creates one
 * and the landing page that renders it.
 *
 * Two distinct types here, and conflating them is the mistake this file exists to
 * prevent:
 *
 *   ArticleCapture — what the page gave us. Every metadata field is optional, because a
 *                    paywalled or JS-rendered article may yield none of them.
 *   Annotation     — what the database holds. Snake-cased, because it is a Postgres row
 *                    and renaming it in transit would mean the panel, the web app, and
 *                    the SQL all had to agree on a second vocabulary.
 */

import type { SourceType } from './source'

/**
 * Source types that can actually be published.
 *
 * `SourceType` includes `unsupported`, which is a *detection* outcome — what the panel
 * concluded about the current tab. It is never a thing you can publish, and the
 * `annotations` table's check constraint says so. Narrowing here means the compiler
 * agrees with the database instead of leaving that to a runtime error.
 */
export type PublishableSourceType = Exclude<SourceType, 'unsupported'>

/**
 * What the content script extracted from an article page.
 *
 * Only `url`, `host`, and `selectionText` are guaranteed: the first two come from the tab
 * itself and the third is what the user highlighted. Everything else is best-effort.
 * CHECKLIST.md §5 requires that a page yielding no metadata degrades gracefully rather
 * than failing, so "we could not find the author" has to be representable.
 */
export interface ArticleCapture {
  url: string
  host: string
  /** The user's highlighted passage. Only the selection, never the whole page. */
  selectionText: string
  title?: string
  authorName?: string
  publication?: string
  /** ISO 8601. Kept as a string because it crosses a `structuredClone` boundary. */
  publishedAt?: string
}

/** A row of `public.annotations`. Field names mirror the columns exactly. */
export interface Annotation {
  id: string
  author_id: string
  source_type: PublishableSourceType
  source_url: string
  source_host: string
  title: string | null
  author_name: string | null
  publication: string | null
  published_at: string | null
  quote: string | null
  created_at: string
  updated_at: string
}

/** An annotation joined with its author's public profile, as the landing page reads it. */
export interface AnnotationWithAuthor extends Annotation {
  author: {
    display_name: string
    handle: string | null
    avatar_url: string | null
  } | null
}

/**
 * The public path for an annotation. One definition, because it is written into the
 * database's neighbours (the URL the panel shows after publishing), read by the web app's
 * router, and embedded in Open Graph metadata — three places that must not drift.
 */
export function annotationPath(id: string): string {
  return `/a/${id}`
}

/** Absolute public URL. `origin` is the deployed web origin, with or without a trailing slash. */
export function annotationUrl(origin: string, id: string): string {
  return `${origin.replace(/\/+$/, '')}${annotationPath(id)}`
}

/**
 * Whether a capture may be published.
 *
 * Deliberately the same rule as the `annotations_article_needs_quote` check constraint in
 * `0003_annotations.sql`. The database's copy is the one that cannot be bypassed; this
 * one exists so the panel can disable Publish instead of surfacing a Postgres error
 * message to someone who highlighted nothing.
 */
export function isPublishable(capture: ArticleCapture | null): capture is ArticleCapture {
  return Boolean(capture && capture.selectionText.trim() && capture.url)
}

/**
 * Collapses the runs of whitespace a DOM selection picks up from the page's source
 * formatting, and trims.
 *
 * Selections routinely span element boundaries, so the raw string carries the newlines and
 * indentation of the HTML rather than of the prose. Rendering that verbatim in a
 * blockquote looks like a bug. Paragraph breaks are preserved — they are real structure,
 * not artefacts.
 */
export function normalizeSelection(raw: string): string {
  return raw
    .replace(/\r\n?/g, '\n')
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/**
 * A short, single-line rendering of a quote, for Open Graph descriptions and feed
 * previews.
 *
 * Truncates on a word boundary rather than mid-word: an unfurled card ending "…the
 * committee's decis" reads as broken markup rather than as an excerpt.
 */
export function excerpt(text: string, maxChars = 200): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  if (flat.length <= maxChars) return flat

  const cut = flat.slice(0, maxChars)
  const lastSpace = cut.lastIndexOf(' ')
  // Guard the pathological case of a single token longer than the limit, where
  // `lastIndexOf` returns -1 and slicing to it would drop everything.
  return `${(lastSpace > maxChars * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`
}
