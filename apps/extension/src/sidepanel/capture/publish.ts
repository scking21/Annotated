import {
  annotationUrl,
  isPublishable,
  normalizeSelection,
  type Annotation,
  type ArticleCapture,
} from '@annotated/shared'
import { supabase } from '../../lib/supabase'

/**
 * Publishing turns a capture into a public page.
 *
 * Uses the panel's existing authenticated client, so the insert carries the user's JWT and
 * satisfies `annotations_insert_own` — the RLS policy that says you may only create rows
 * that credit you. There is no service key anywhere in the extension, and there must not
 * be: it ships to users.
 */

const WEB_ORIGIN = import.meta.env.VITE_PUBLIC_WEB_URL

export class NotSignedIn extends Error {
  constructor() {
    super('Sign in before publishing.')
    this.name = 'NotSignedIn'
  }
}

export interface PublishResult {
  id: string
  url: string
}

export async function publishArticleCapture(capture: ArticleCapture): Promise<PublishResult> {
  if (!isPublishable(capture)) {
    throw new Error('Highlight a passage before publishing.')
  }
  if (!WEB_ORIGIN) {
    // Better here than after the row is written: a published annotation whose URL we
    // cannot show the user is worse than a refused publish.
    throw new Error(
      'Missing VITE_PUBLIC_WEB_URL. Copy apps/extension/.env.local.example to .env.local — see SETUP.md.',
    )
  }

  const { data: sessionData } = await supabase.auth.getSession()
  const authorId = sessionData.session?.user.id
  if (!authorId) throw new NotSignedIn()

  const { data, error } = await supabase
    .from('annotations')
    .insert({
      author_id: authorId,
      source_type: 'article',
      source_url: capture.url,
      source_host: capture.host,
      title: capture.title ?? null,
      author_name: capture.authorName ?? null,
      publication: capture.publication ?? null,
      published_at: capture.publishedAt ?? null,
      // Normalized here rather than in the extractor: the injected function is serialized
      // and cannot reach shared code. See `content/extract.ts`.
      quote: normalizeSelection(capture.selectionText),
    })
    // Ask for the id back in the same round trip — `.select()` after an insert returns the
    // written row, and the id is the whole point of publishing.
    .select('id')
    .single<Pick<Annotation, 'id'>>()

  if (error) throw new Error(error.message)
  if (!data?.id) throw new Error('Published, but the server did not return an id.')

  return { id: data.id, url: annotationUrl(WEB_ORIGIN, data.id) }
}
