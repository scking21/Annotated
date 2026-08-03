import type { AnnotationWithAuthor } from '@annotated/shared'
import { supabase } from './supabase'

/**
 * Reads one annotation and its author's public identity in a single round trip.
 *
 * The embed works because `annotations.author_id` is a real foreign key to
 * `public.profiles` — PostgREST derives the join from the constraint, so there is no
 * second query and no chance of rendering a quote next to the wrong byline.
 *
 * Both tables are readable anonymously (`annotations_select_public`,
 * `profiles_select_public`), which is what makes this work with only the anon key. If this
 * ever starts returning `null` for a row that plainly exists, suspect RLS before the id.
 */
export async function getAnnotation(id: string): Promise<AnnotationWithAuthor | null> {
  // A malformed id is a 400 from Postgres, not a 404, and an invalid-uuid error page is a
  // worse answer to a mistyped URL than "not found".
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null

  const { data, error } = await supabase
    .from('annotations')
    .select(
      'id, author_id, source_type, source_url, source_host, title, author_name, publication, published_at, quote, created_at, updated_at, author:profiles(display_name, handle, avatar_url)',
    )
    .eq('id', id)
    // `maybeSingle`, not `single`: `single` treats "no rows" as an error, which would turn
    // an ordinary 404 into a thrown exception on a public page.
    .maybeSingle()

  if (error || !data) return null
  return data as unknown as AnnotationWithAuthor
}
