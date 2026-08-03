import type { ArticleCapture } from '@annotated/shared'

/**
 * Reads the user's text selection and the article's metadata out of a page.
 *
 * ## Why this file looks like this
 *
 * This function is handed to `chrome.scripting.executeScript({ func })`, which
 * **serializes it with `Function.prototype.toString()`** and re-evaluates the source
 * inside the page. The re-evaluated copy has no access to this module's scope, so the
 * function body may not reference *anything* declared outside itself — no imports, no
 * sibling helpers, no module constants.
 *
 * That is why every helper below is declared inside the function body, and why this file
 * is one long function rather than the dozen small ones it would otherwise be. If you
 * hoist a helper out to "tidy it up", the injection does not fail at build time or throw
 * a useful error — it throws `ReferenceError: <name> is not defined` inside the page,
 * surfacing in the panel as a capture that silently returns nothing.
 *
 * The `import type` above is safe precisely because it is type-only: TypeScript erases it,
 * so nothing survives into the emitted function body.
 *
 * ## What it deliberately does not do
 *
 * No normalization. The raw selection carries the newlines and indentation of the page's
 * HTML, and cleaning that up is `normalizeSelection()` in `@annotated/shared` — which this
 * function cannot call. Extraction happens in the page; normalization happens in the
 * panel, against shared code that both surfaces and the tests can reach.
 *
 * ## Source priority
 *
 * JSON-LD → OpenGraph → Twitter card → `<meta name>` → DOM, per field. The ordering was
 * drafted by a delegated free model (NVIDIA `z-ai/glm-5.2` via `free-llm-delegate`) and
 * then reviewed against the standards: its table ranked `article:published` above
 * `article:published_time`, which is backwards — `article:published_time` is the property
 * the Open Graph article namespace actually defines. Corrected below.
 */
export function extractArticleFromPage(): ArticleCapture {
  // ---- selection -------------------------------------------------------------------

  const selectionText = window.getSelection()?.toString() ?? ''

  // ---- helpers (must stay inside this function — see the header) ---------------------

  const clean = (value: unknown): string | undefined => {
    if (typeof value !== 'string') return undefined
    const trimmed = value.trim()
    return trimmed ? trimmed : undefined
  }

  /** First non-empty `content` across a list of meta selectors, in order. */
  const meta = (...selectors: string[]): string | undefined => {
    for (const selector of selectors) {
      for (const node of Array.from(document.querySelectorAll(selector))) {
        const value = clean(node.getAttribute('content'))
        if (value) return value
      }
    }
    return undefined
  }

  /**
   * Every JSON-LD object on the page, flattened.
   *
   * Three shapes have to be handled and all three are common: several separate
   * `ld+json` blocks, a top-level array inside one block, and a `@graph` array holding
   * the real objects. Missing any of them means silently finding no metadata on sites
   * that publish perfectly good metadata.
   */
  const jsonLdObjects = (): Record<string, unknown>[] => {
    const out: Record<string, unknown>[] = []

    const visit = (value: unknown, depth: number): void => {
      // Bounded: `@graph` nesting is shallow in practice, and a self-referential blob
      // should not be able to hang the page the user is reading.
      if (depth > 6 || value === null || typeof value !== 'object') return
      if (Array.isArray(value)) {
        for (const item of value) visit(item, depth + 1)
        return
      }
      const record = value as Record<string, unknown>
      out.push(record)
      if ('@graph' in record) visit(record['@graph'], depth + 1)
    }

    for (const node of Array.from(
      document.querySelectorAll('script[type="application/ld+json"]'),
    )) {
      try {
        visit(JSON.parse(node.textContent ?? ''), 0)
      } catch {
        // A single malformed block is normal on ad-heavy pages and must not stop us
        // reading the well-formed ones alongside it.
      }
    }
    return out
  }

  /** `@type` may be a string or an array; match either. */
  const isArticleNode = (node: Record<string, unknown>): boolean => {
    const raw = node['@type']
    const types = Array.isArray(raw) ? raw : [raw]
    return types.some(
      (t) =>
        typeof t === 'string' &&
        /^(News|Blog|Tech|Scholarly|Social|Live|Report|Advertiser)?(Article|Posting|BlogPosting)$/i.test(
          t,
        ),
    )
  }

  /**
   * A name out of a schema.org node that may be a string, an object, or an array of
   * either. `author: [{name: 'A'}, {name: 'B'}]` is ordinary on co-bylined pieces.
   */
  const schemaName = (value: unknown): string | undefined => {
    if (typeof value === 'string') {
      // Some publishers put a profile URL where a name belongs. A raw URL renders badly
      // as a byline, so recover the slug rather than showing the link.
      if (/^https?:\/\//i.test(value)) {
        const slug = value.replace(/\/+$/, '').split('/').pop() ?? ''
        const words = decodeURIComponent(slug).replace(/[-_]+/g, ' ').trim()
        return words && !/^\d+$/.test(words) ? words : undefined
      }
      return clean(value)
    }
    if (Array.isArray(value)) {
      const names = value.map(schemaName).filter(Boolean) as string[]
      if (!names.length) return undefined
      // Two bylines read as a byline; six read as a scrape. Cap it.
      return names.slice(0, 3).join(', ')
    }
    if (value && typeof value === 'object') {
      return schemaName((value as Record<string, unknown>).name)
    }
    return undefined
  }

  /** Text of the first matching element, for DOM fallbacks. */
  const domText = (...selectors: string[]): string | undefined => {
    for (const selector of selectors) {
      const node = document.querySelector(selector)
      const value = clean(node?.textContent)
      // A "byline" that is a paragraph is not a byline — it is the article body having
      // matched a generic class name.
      if (value && value.length <= 120) return value
    }
    return undefined
  }

  // ---- gather ------------------------------------------------------------------------

  const ld = jsonLdObjects()
  const article = ld.find(isArticleNode)

  // Title.
  //
  // `document.title` is last and gets its site suffix stripped: publishers almost
  // universally append " | The Publication", and carrying that into a quote attribution
  // makes the headline look duplicated next to the publication field.
  const rawDocTitle = clean(document.title)
  const strippedDocTitle = rawDocTitle
    ? clean(rawDocTitle.split(/\s+[|–—·»-]\s+/)[0]) ?? rawDocTitle
    : undefined

  const title =
    (article ? clean(article.headline as string) ?? clean(article.name as string) : undefined) ??
    meta('meta[property="og:title"]') ??
    meta('meta[name="twitter:title"]') ??
    meta('meta[name="title"]') ??
    domText('article h1', 'h1') ??
    strippedDocTitle

  // Author.
  //
  // `twitter:creator` is deliberately absent: it is the publication's or writer's X
  // handle, not a name, and rendering "@nytimes" as a byline is wrong in a way that looks
  // deliberate.
  const authorName =
    (article ? schemaName(article.author) : undefined) ??
    meta('meta[name="author"]', 'meta[property="article:author"]') ??
    meta('meta[name="sailthru.author"]', 'meta[name="parsely-author"]', 'meta[name="DC.creator"]') ??
    (() => {
      const raw = domText(
        '[rel="author"]',
        '[itemprop="author"] [itemprop="name"]',
        '[itemprop="author"]',
        '.byline__name',
        '.byline',
        '.author-name',
      )
      // Bylines are written for humans: "By Ada Lovelace and Charles Babbage".
      return raw ? clean(raw.replace(/^\s*by[\s:]+/i, '')) : undefined
    })()

  // Publication.
  //
  // og:site_name first — it is the one field publishers almost always get right, because
  // it is what shows on a shared card.
  const publication =
    meta('meta[property="og:site_name"]') ??
    (article ? schemaName(article.publisher) : undefined) ??
    ld.map((node) => (isArticleNode(node) ? undefined : schemaName(node.publisher))).find(Boolean) ??
    (rawDocTitle && strippedDocTitle && rawDocTitle !== strippedDocTitle
      ? clean(rawDocTitle.slice(strippedDocTitle.length).replace(/^\s*[|–—·»-]\s*/, ''))
      : undefined)

  // Publish date.
  //
  // `dateModified` is never used: it is often months later than publication, and dating a
  // quote to the day someone fixed a typo misattributes it.
  //
  // The DOM fallback reads the `datetime` attribute, never the element's text — rendered
  // dates are routinely relative ("2 hours ago"), which is unparseable and, worse, parses
  // into something plausible and wrong.
  const publishedAtRaw =
    (article ? clean(article.datePublished as string) : undefined) ??
    meta('meta[property="article:published_time"]') ??
    meta('meta[property="article:published"]') ??
    meta('meta[name="date"]', 'meta[name="DC.date.issued"]', 'meta[name="parsely-pub-date"]') ??
    clean(document.querySelector('time[datetime]')?.getAttribute('datetime')) ??
    clean(document.querySelector('[itemprop="datePublished"]')?.getAttribute('content'))

  // Normalize to ISO, and drop anything unparseable rather than storing a string the
  // landing page would have to guess at.
  let publishedAt: string | undefined
  if (publishedAtRaw) {
    const parsed = new Date(publishedAtRaw)
    if (!Number.isNaN(parsed.getTime())) publishedAt = parsed.toISOString()
  }

  // ---- source URL ---------------------------------------------------------------------

  // The URL the user actually read, minus campaign parameters. `link[rel=canonical]` was
  // considered and rejected: publishers point it at section fronts and homepages often
  // enough that the link-back — a hard requirement — would sometimes resolve to the wrong
  // page. Tracking params are stripped because this URL becomes a public link.
  let url = location.href
  let host = location.hostname
  try {
    const parsed = new URL(location.href)
    for (const key of Array.from(parsed.searchParams.keys())) {
      if (/^(utm_|ic|at_)/i.test(key) || /^(fbclid|gclid|mc_cid|mc_eid|igshid)$/i.test(key)) {
        parsed.searchParams.delete(key)
      }
    }
    url = parsed.toString()
    host = parsed.hostname
  } catch {
    // location.href is always parseable in practice; if it somehow is not, the raw value
    // is still a better link-back than nothing.
  }

  return { url, host, selectionText, title, authorName, publication, publishedAt }
}
