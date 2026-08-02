import { MAX_CLIP_SECONDS, VIDEO_OUTPUT_HEIGHT } from '@annotated/shared'

/**
 * Phase 0 placeholder.
 *
 * This route exists to prove the web app builds and can import from `@annotated/shared`
 * — the same module the extension uses, so the spec's limits cannot drift between the
 * two surfaces. Real routes arrive later: the OAuth callback in Phase 1, annotation
 * landing pages in Phase 2, the feed in Phase 5.
 */
export default function Home() {
  return (
    <main>
      <h1>Annotated</h1>
      <p>
        Clip and annotate media from anywhere on the web, then publish it back to the
        source.
      </p>
      <p>
        Clips are capped at {MAX_CLIP_SECONDS} seconds and video is served at{' '}
        {VIDEO_OUTPUT_HEIGHT}p.
      </p>
      <p>
        <small>Phase 0 — foundation. The side panel is the primary surface.</small>
      </p>
    </main>
  )
}
