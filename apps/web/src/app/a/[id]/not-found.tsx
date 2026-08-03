import Link from 'next/link'

/**
 * Shown when an annotation id does not resolve — mistyped, or deleted by its author.
 *
 * Deliberately says both, because they are indistinguishable from here and guessing wrong
 * is worse than saying so: RLS makes a deleted row and a nonexistent one look identical,
 * which is the correct behaviour and not something to paper over.
 */
export default function AnnotationNotFound() {
  return (
    <main>
      <h1>Annotation not found</h1>
      <p>
        This annotation does not exist, or its author removed it. If you followed a link
        here, it may have been shared before the clip was taken down.
      </p>
      <p>
        <Link href="/">Back to Annotated</Link>
      </p>
    </main>
  )
}
