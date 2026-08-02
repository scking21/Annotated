/**
 * Source-type detection.
 *
 * The spec names exactly three supported source types, and each one has a different
 * clipping affordance in the side panel (timestamps for video/audio, text selection for
 * articles). Detection therefore drives the UI, which is why it lives in shared code
 * rather than inside the panel.
 */

export const SOURCE_TYPES = ['youtube', 'podcast', 'article', 'unsupported'] as const
export type SourceType = (typeof SOURCE_TYPES)[number]

/** How the user picks the range to clip, given a source type. */
export type ClipMode = 'timestamps' | 'selection' | 'none'

export interface DetectedSource {
  type: SourceType
  /** Normalized source URL. This is what gets stored and linked back to. */
  url: string
  /** Hostname, shown in the panel and on the landing page. */
  host: string
  /** Present for YouTube: the video id, parsed from `?v=` or a youtu.be path. */
  videoId?: string
  /** Seconds into the media, if the URL carried a timestamp (`?t=`). */
  startHint?: number
}

const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtu.be',
])

/**
 * Hosts that are podcast players first and foremost. Matched on registrable domain, so
 * subdomains (e.g. `podcasts.apple.com`) are covered by the suffix check below.
 *
 * Note: Spotify appears here because the panel should *recognize* it, not because it can
 * be clipped — Spotify audio is DRM-protected. Recognizing it lets us show an honest
 * "this source can't be clipped" message instead of a generic failure. Resolving that
 * properly is Open Decision #3 in PLAN.md.
 */
const PODCAST_HOSTS = [
  'podcasts.apple.com',
  'open.spotify.com',
  'podcasts.google.com',
  'overcast.fm',
  'pca.st',
  'pocketcasts.com',
  'castbox.fm',
  'podbean.com',
  'buzzsprout.com',
  'libsyn.com',
  'megaphone.fm',
  'simplecast.com',
  'transistor.fm',
  'anchor.fm',
  'soundcloud.com',
  'audioboom.com',
  'spreaker.com',
  'iheart.com',
  'stitcher.com',
]

/** Extensions that indicate the URL points directly at an audio file. */
const AUDIO_EXTENSIONS = ['.mp3', '.m4a', '.aac', '.ogg', '.opus', '.wav', '.flac']

/** Schemes we will never try to clip. */
function isClippableProtocol(protocol: string): boolean {
  return protocol === 'http:' || protocol === 'https:'
}

function parseYouTubeVideoId(u: URL): string | undefined {
  if (u.hostname === 'youtu.be') {
    const id = u.pathname.slice(1).split('/')[0]
    return id || undefined
  }
  const v = u.searchParams.get('v')
  if (v) return v
  // /embed/<id>, /shorts/<id>, /live/<id>
  const m = u.pathname.match(/^\/(?:embed|shorts|live)\/([^/?#]+)/)
  return m?.[1]
}

/**
 * Parses YouTube's `t` / `start` param. Accepts raw seconds (`t=90`) and the suffixed
 * form YouTube's share menu produces (`t=1h2m3s`).
 */
function parseStartHint(u: URL): number | undefined {
  const raw = u.searchParams.get('t') ?? u.searchParams.get('start')
  if (!raw) return undefined

  if (/^\d+$/.test(raw)) return Number(raw)

  const m = raw.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/)
  if (!m || !m[0]) return undefined
  const [, h, min, s] = m
  const total = Number(h ?? 0) * 3600 + Number(min ?? 0) * 60 + Number(s ?? 0)
  return total > 0 ? total : undefined
}

function hostMatches(hostname: string, candidates: string[]): boolean {
  return candidates.some((c) => hostname === c || hostname.endsWith(`.${c}`))
}

/**
 * Classifies a URL into one of the three supported source types.
 *
 * Ordering matters: YouTube is checked before the generic audio and article cases
 * because a YouTube URL would otherwise fall through to `article`, and the spec treats
 * YouTube as its own type with its own 240p rule.
 *
 * Anything that isn't recognizably video or audio is treated as `article` — the article
 * path captures a text selection, which is the reasonable default for an arbitrary web
 * page. `unsupported` is reserved for URLs we cannot clip at all (browser-internal pages,
 * extension pages, file://).
 */
export function detectSource(rawUrl: string): DetectedSource {
  let u: URL
  try {
    u = new URL(rawUrl)
  } catch {
    return { type: 'unsupported', url: rawUrl, host: '' }
  }

  const base: DetectedSource = { type: 'unsupported', url: u.toString(), host: u.hostname }

  if (!isClippableProtocol(u.protocol)) return base

  if (YOUTUBE_HOSTS.has(u.hostname)) {
    const videoId = parseYouTubeVideoId(u)
    if (videoId) {
      return { ...base, type: 'youtube', videoId, startHint: parseStartHint(u) }
    }
    // A YouTube URL with no video — a channel page, the homepage — isn't clippable.
    return base
  }

  const path = u.pathname.toLowerCase()
  if (AUDIO_EXTENSIONS.some((ext) => path.endsWith(ext))) {
    return { ...base, type: 'podcast', startHint: parseStartHint(u) }
  }

  if (hostMatches(u.hostname, PODCAST_HOSTS)) {
    return { ...base, type: 'podcast', startHint: parseStartHint(u) }
  }

  return { ...base, type: 'article' }
}

/** How the user selects what to clip, for a given source type. */
export function clipModeFor(type: SourceType): ClipMode {
  switch (type) {
    case 'youtube':
    case 'podcast':
      return 'timestamps'
    case 'article':
      return 'selection'
    case 'unsupported':
      return 'none'
  }
}

/** Human-readable label for the panel. */
export function sourceLabel(type: SourceType): string {
  switch (type) {
    case 'youtube':
      return 'YouTube video'
    case 'podcast':
      return 'Podcast'
    case 'article':
      return 'Article'
    case 'unsupported':
      return 'Unsupported page'
  }
}
