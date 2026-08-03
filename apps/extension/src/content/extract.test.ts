import { test } from 'node:test'
import assert from 'node:assert/strict'
import { extractArticleFromPage } from './extract.ts'

/**
 * These tests exist to protect one property that nothing else can catch.
 *
 * `chrome.scripting.executeScript({ func })` serializes the function and re-evaluates it
 * inside the page, where this module's scope does not exist. If someone hoists a helper
 * out of the function body to tidy it up, TypeScript is happy, the bundle builds, and the
 * capture fails at runtime with `ReferenceError: <name> is not defined` — inside a page,
 * surfacing in the panel as a clip that silently returns nothing.
 *
 * `rehydrate()` below reproduces exactly that: `new Function` compiles source with no
 * access to any enclosing scope, so a free variable throws here, in CI, instead of there.
 */

/**
 * The function as Chrome would see it: source text, no closure.
 *
 * `new Function` on an interpolated string is normally a code-injection smell. It is the
 * point here and the input is not untrusted — it is this repo's own compiled source,
 * read back via `toString()`, in a test. Reproducing Chrome's evaluation is the only way
 * to assert the property, and any safer construction would keep the closure and therefore
 * test nothing.
 */
function rehydrate(): typeof extractArticleFromPage {
  return new Function(`return (${extractArticleFromPage.toString()})`)() as typeof extractArticleFromPage
}

interface FakeElement {
  getAttribute(name: string): string | null
  textContent: string | null
}

/**
 * The smallest DOM the extractor actually touches: `querySelector`,
 * `querySelectorAll`, `title`, plus `window.getSelection` and `location`.
 *
 * Hand-rolled rather than jsdom because the extractor only uses attribute-equality
 * selectors and tag names, and a fake that supports exactly that is smaller than the
 * dependency — and cannot drift from what the code under test relies on.
 */
function fakePage(options: {
  selection?: string
  title?: string
  href?: string
  metas?: { attr: 'property' | 'name' | 'itemprop'; key: string; content: string }[]
  jsonLd?: unknown[]
  elements?: { selector: string; text?: string; attrs?: Record<string, string> }[]
}) {
  const metas = options.metas ?? []
  const jsonLd = options.jsonLd ?? []
  const elements = options.elements ?? []

  const metaNodes = metas.map((m) => ({
    match: `meta[${m.attr}="${m.key}"]`,
    node: {
      getAttribute: (name: string) => (name === 'content' ? m.content : null),
      textContent: null,
    } as FakeElement,
  }))

  const ldNodes = jsonLd.map((blob) => ({
    match: 'script[type="application/ld+json"]',
    node: {
      getAttribute: () => null,
      textContent: typeof blob === 'string' ? blob : JSON.stringify(blob),
    } as FakeElement,
  }))

  const plainNodes = elements.map((e) => ({
    match: e.selector,
    node: {
      getAttribute: (name: string) => e.attrs?.[name] ?? null,
      textContent: e.text ?? null,
    } as FakeElement,
  }))

  const all = [...metaNodes, ...ldNodes, ...plainNodes]

  const document = {
    title: options.title ?? '',
    querySelectorAll: (selector: string) =>
      all.filter((n) => n.match === selector).map((n) => n.node),
    querySelector: (selector: string) => all.find((n) => n.match === selector)?.node ?? null,
  }

  const href = options.href ?? 'https://news.test/story/one'
  return {
    document,
    location: { href, hostname: new URL(href).hostname },
    window: { getSelection: () => ({ toString: () => options.selection ?? '' }) },
  }
}

/** Runs the rehydrated function against a fake page by installing it as globals. */
function run(page: ReturnType<typeof fakePage>) {
  const g = globalThis as Record<string, unknown>
  const saved = { document: g.document, location: g.location, window: g.window }
  Object.assign(g, page)
  try {
    return rehydrate()()
  } finally {
    Object.assign(g, saved)
  }
}

test('the function survives serialization with no closure — the whole point of its shape', () => {
  // If this throws ReferenceError, a helper escaped the function body.
  const result = run(fakePage({ selection: 'hello' }))
  assert.equal(result.selectionText, 'hello')
})

test('reads JSON-LD NewsArticle in preference to OpenGraph', () => {
  const result = run(
    fakePage({
      selection: 'A passage.',
      jsonLd: [
        {
          '@type': 'NewsArticle',
          headline: 'The real headline',
          author: { '@type': 'Person', name: 'Ada Lovelace' },
          publisher: { '@type': 'Organization', name: 'The Difference Engine' },
          datePublished: '2026-03-04T09:30:00Z',
        },
      ],
      metas: [{ attr: 'property', key: 'og:title', content: 'The OG headline' }],
    }),
  )
  assert.equal(result.title, 'The real headline')
  assert.equal(result.authorName, 'Ada Lovelace')
  assert.equal(result.publication, 'The Difference Engine')
  assert.equal(result.publishedAt, '2026-03-04T09:30:00.000Z')
})

test('finds the article inside a @graph array', () => {
  // Yoast and most WordPress SEO plugins emit this shape, so "no @graph support" means
  // "no metadata on a large share of the web".
  const result = run(
    fakePage({
      selection: 'x',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@graph': [
            { '@type': 'WebSite', name: 'Not the article' },
            { '@type': 'NewsArticle', headline: 'Buried in the graph' },
          ],
        },
      ],
    }),
  )
  assert.equal(result.title, 'Buried in the graph')
})

test('joins a co-byline given as an array of authors', () => {
  const result = run(
    fakePage({
      selection: 'x',
      jsonLd: [
        {
          '@type': 'NewsArticle',
          author: [{ name: 'Ada Lovelace' }, { name: 'Charles Babbage' }],
        },
      ],
    }),
  )
  assert.equal(result.authorName, 'Ada Lovelace, Charles Babbage')
})

test('recovers a name when the author field holds a profile URL', () => {
  const result = run(
    fakePage({
      selection: 'x',
      jsonLd: [{ '@type': 'NewsArticle', author: 'https://news.test/by/ada-lovelace' }],
    }),
  )
  assert.equal(result.authorName, 'ada lovelace')
})

test('reads the second ld+json block when the first is malformed', () => {
  // Ad and consent scripts routinely emit broken JSON alongside good metadata. One bad
  // block must not cost us the page.
  const result = run(
    fakePage({
      selection: 'x',
      jsonLd: ['{ not json at all', { '@type': 'NewsArticle', headline: 'Still found it' }],
    }),
  )
  assert.equal(result.title, 'Still found it')
})

test('falls back through OpenGraph to Twitter to the stripped document title', () => {
  const og = run(
    fakePage({
      selection: 'x',
      metas: [{ attr: 'property', key: 'og:title', content: 'From OpenGraph' }],
    }),
  )
  assert.equal(og.title, 'From OpenGraph')

  const twitter = run(
    fakePage({
      selection: 'x',
      metas: [{ attr: 'name', key: 'twitter:title', content: 'From Twitter' }],
    }),
  )
  assert.equal(twitter.title, 'From Twitter')

  // The site suffix publishers universally append must not end up in the headline.
  const docTitle = run(fakePage({ selection: 'x', title: 'A headline | The Publication' }))
  assert.equal(docTitle.title, 'A headline')
  assert.equal(docTitle.publication, 'The Publication')
})

test('strips a "By " prefix from a DOM byline', () => {
  const result = run(
    fakePage({
      selection: 'x',
      elements: [{ selector: '.byline', text: 'By Ada Lovelace' }],
    }),
  )
  assert.equal(result.authorName, 'Ada Lovelace')
})

test('ignores a rendered relative date and reads the datetime attribute', () => {
  // "2 hours ago" parses into something plausible and wrong, which is worse than nothing.
  const result = run(
    fakePage({
      selection: 'x',
      elements: [
        { selector: 'time[datetime]', text: '2 hours ago', attrs: { datetime: '2026-01-02' } },
      ],
    }),
  )
  assert.equal(result.publishedAt, new Date('2026-01-02').toISOString())
})

test('drops an unparseable date rather than storing it', () => {
  const result = run(
    fakePage({
      selection: 'x',
      metas: [{ attr: 'property', key: 'article:published_time', content: 'sometime last week' }],
    }),
  )
  assert.equal(result.publishedAt, undefined)
})

test('strips campaign parameters from the source URL but keeps real ones', () => {
  // source_url becomes a public link-back, so a utm_ tail would be republished forever.
  const result = run(
    fakePage({
      selection: 'x',
      href: 'https://news.test/story?utm_source=twitter&id=42&fbclid=abc',
    }),
  )
  assert.equal(result.url, 'https://news.test/story?id=42')
  assert.equal(result.host, 'news.test')
})

test('returns an empty selection rather than throwing when nothing is highlighted', () => {
  // The panel decides what to say about it; the extractor must not fail.
  const result = run(fakePage({ title: 'A page' }))
  assert.equal(result.selectionText, '')
  assert.equal(result.title, 'A page')
})

test('yields a usable capture from a page with no metadata at all', () => {
  // Paywalled and JS-rendered articles. CHECKLIST.md §5 requires this to degrade, not fail.
  const result = run(fakePage({ selection: 'The only thing we got.' }))
  assert.equal(result.selectionText, 'The only thing we got.')
  assert.equal(result.title, undefined)
  assert.equal(result.authorName, undefined)
  assert.equal(result.url, 'https://news.test/story/one')
})
