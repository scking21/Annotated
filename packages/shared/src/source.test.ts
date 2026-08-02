import { test } from 'node:test'
import assert from 'node:assert/strict'
// Explicit `.ts` extensions here, unlike index.ts. This file is executed by Node's ESM
// resolver (via `node --test`, using native type stripping) rather than by a bundler, and
// that resolver will not guess an extension. index.ts must stay extensionless for
// Turbopack — the two consumers genuinely disagree, so each import site matches its own.
import { clipModeFor, detectSource } from './source.ts'
import {
  MAX_CLIP_SECONDS,
  VIDEO_HEIGHT_CEILING,
  VIDEO_OUTPUT_HEIGHT,
  isClipLengthValid,
} from './limits.ts'

test('spec limits stay within the bounty ceilings', () => {
  // These two assertions are the point of the file: the bounty is judged pass/fail on
  // them, so a well-meaning "let's improve quality" change must break the build.
  assert.equal(MAX_CLIP_SECONDS, 90)
  assert.ok(VIDEO_OUTPUT_HEIGHT < VIDEO_HEIGHT_CEILING)
})

test('clip length validation rejects over-long and nonsense values', () => {
  assert.ok(isClipLengthValid(1))
  assert.ok(isClipLengthValid(90))
  assert.ok(!isClipLengthValid(91))
  assert.ok(!isClipLengthValid(0))
  assert.ok(!isClipLengthValid(-5))
  assert.ok(!isClipLengthValid(Number.NaN))
})

test('detects YouTube across its URL shapes', () => {
  for (const url of [
    'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://youtu.be/dQw4w9WgXcQ',
    'https://m.youtube.com/watch?v=dQw4w9WgXcQ',
    'https://www.youtube.com/shorts/dQw4w9WgXcQ',
    'https://www.youtube.com/embed/dQw4w9WgXcQ',
  ]) {
    const s = detectSource(url)
    assert.equal(s.type, 'youtube', url)
    assert.equal(s.videoId, 'dQw4w9WgXcQ', url)
  }
})

test('a YouTube page with no video is not clippable', () => {
  assert.equal(detectSource('https://www.youtube.com/').type, 'unsupported')
  assert.equal(detectSource('https://www.youtube.com/@somechannel').type, 'unsupported')
})

test('parses YouTube timestamps in both raw and suffixed form', () => {
  assert.equal(detectSource('https://youtu.be/abc?t=90').startHint, 90)
  assert.equal(detectSource('https://youtu.be/abc?t=1h2m3s').startHint, 3723)
  assert.equal(detectSource('https://youtu.be/abc?t=2m').startHint, 120)
  assert.equal(detectSource('https://youtu.be/abc').startHint, undefined)
})

test('detects podcasts by host and by direct audio file', () => {
  assert.equal(detectSource('https://podcasts.apple.com/us/podcast/x/id123').type, 'podcast')
  assert.equal(detectSource('https://open.spotify.com/episode/abc').type, 'podcast')
  assert.equal(detectSource('https://cdn.example.com/ep42.mp3').type, 'podcast')
  assert.equal(detectSource('https://traffic.libsyn.com/show/ep.m4a').type, 'podcast')
})

test('falls back to article for an ordinary web page', () => {
  const s = detectSource('https://www.nytimes.com/2026/01/01/tech/some-story.html')
  assert.equal(s.type, 'article')
  assert.equal(s.host, 'www.nytimes.com')
})

test('rejects non-http schemes and malformed input', () => {
  assert.equal(detectSource('chrome://extensions').type, 'unsupported')
  assert.equal(detectSource('file:///Users/x/page.html').type, 'unsupported')
  assert.equal(detectSource('not a url').type, 'unsupported')
  assert.equal(detectSource('').type, 'unsupported')
})

test('clip mode follows source type', () => {
  assert.equal(clipModeFor('youtube'), 'timestamps')
  assert.equal(clipModeFor('podcast'), 'timestamps')
  assert.equal(clipModeFor('article'), 'selection')
  assert.equal(clipModeFor('unsupported'), 'none')
})
