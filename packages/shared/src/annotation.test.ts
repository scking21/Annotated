import { test } from 'node:test'
import assert from 'node:assert/strict'
// Explicit `.ts` extensions — Node's ESM resolver will not guess one, while index.ts must
// stay extensionless for Turbopack. See the Phase 0 handoff §6.1.
import {
  annotationPath,
  annotationUrl,
  excerpt,
  isPublishable,
  normalizeSelection,
  type ArticleCapture,
} from './annotation.ts'

function capture(overrides: Partial<ArticleCapture> = {}): ArticleCapture {
  return {
    url: 'https://example.test/story',
    host: 'example.test',
    selectionText: 'A passage worth arguing with.',
    ...overrides,
  }
}

test('annotation paths and URLs agree with each other', () => {
  assert.equal(annotationPath('abc'), '/a/abc')
  assert.equal(annotationUrl('https://annotated.test', 'abc'), 'https://annotated.test/a/abc')
})

test('a trailing slash on the origin does not produce a double slash', () => {
  // The origin comes from an env var, and "https://site.com/" is what people paste.
  // A `//` in the middle of a shared URL is the kind of thing nobody notices until an
  // unfurler follows it.
  assert.equal(annotationUrl('https://annotated.test/', 'abc'), 'https://annotated.test/a/abc')
  assert.equal(annotationUrl('https://annotated.test///', 'abc'), 'https://annotated.test/a/abc')
})

test('a capture with a real selection is publishable', () => {
  assert.equal(isPublishable(capture()), true)
})

test('an empty or whitespace-only selection is not publishable', () => {
  // Mirrors the annotations_article_needs_quote constraint in 0003. The database is the
  // copy that cannot be bypassed; this one exists so Publish is disabled rather than
  // failing with a Postgres error.
  assert.equal(isPublishable(null), false)
  assert.equal(isPublishable(capture({ selectionText: '' })), false)
  assert.equal(isPublishable(capture({ selectionText: '   \n\t ' })), false)
})

test('a capture without a URL is not publishable', () => {
  // source_url is not null in the schema: an annotation that cannot link back to its
  // source is the exact thing hard requirement #3 forbids.
  assert.equal(isPublishable(capture({ url: '' })), false)
})

test('normalizeSelection collapses source formatting but keeps paragraph breaks', () => {
  // What a selection spanning two <p> tags in indented HTML actually yields.
  const raw = 'The first    paragraph\n      runs on.\n\n   The second one\n  follows.  '
  assert.equal(
    normalizeSelection(raw),
    'The first paragraph\nruns on.\n\nThe second one\nfollows.',
  )
})

test('normalizeSelection handles CRLF and collapses runs of blank lines', () => {
  assert.equal(normalizeSelection('one\r\n\r\n\r\n\r\ntwo'), 'one\n\ntwo')
})

test('excerpt leaves short text alone', () => {
  assert.equal(excerpt('Short enough.'), 'Short enough.')
})

test('excerpt truncates on a word boundary', () => {
  const text = `${'word '.repeat(60)}end`
  const result = excerpt(text, 50)
  assert.ok(result.length <= 51, `expected <= 51 chars, got ${result.length}`)
  assert.ok(result.endsWith('…'))
  // The point of the word boundary: no half-word before the ellipsis.
  assert.ok(!/\bwor…$/.test(result), `truncated mid-word: ${result}`)
})

test('excerpt flattens newlines — an OG description is one line', () => {
  assert.equal(excerpt('one\n\ntwo'), 'one two')
})

test('excerpt still truncates a single token longer than the limit', () => {
  // lastIndexOf(' ') returns -1 here; slicing to it would drop the whole string.
  const result = excerpt('x'.repeat(300), 20)
  assert.equal(result, `${'x'.repeat(20)}…`)
})
