/**
 * Hard limits from the bounty spec. These are pass/fail judging criteria, so they live
 * in one place and are imported everywhere rather than re-typed as magic numbers.
 *
 * Source: https://annotated.lovable.app
 *   "Max clip size: 90 seconds"
 *   "Video clips must be downgraded to 240 pixels (< 480p)"
 */

/** Maximum clip length, in seconds, for video and audio alike. */
export const MAX_CLIP_SECONDS = 90

/** Target output height for video clips, in pixels. */
export const VIDEO_OUTPUT_HEIGHT = 240

/**
 * The ceiling the spec sets. `VIDEO_OUTPUT_HEIGHT` must stay strictly below this —
 * asserted in tests so a future "let's bump quality" change fails loudly.
 */
export const VIDEO_HEIGHT_CEILING = 480

/** The two permitted auth providers. The spec allows no others, and no email/password. */
export const AUTH_PROVIDERS = ['x', 'google'] as const
export type AuthProvider = (typeof AUTH_PROVIDERS)[number]

/** True when a requested clip length is within the spec's ceiling. */
export function isClipLengthValid(seconds: number): boolean {
  return Number.isFinite(seconds) && seconds > 0 && seconds <= MAX_CLIP_SECONDS
}
