import { test } from 'node:test'
import assert from 'node:assert/strict'
// Explicit `.ts` extensions, as in source.test.ts — Node's ESM resolver will not guess
// one, while index.ts must stay extensionless for Turbopack. See the Phase 0 handoff §6.1.
import { AUTH_PROVIDERS } from './limits.ts'
import { toSessionUser } from './auth.ts'

test('exactly two auth providers are offered, and they are X and Google', () => {
  // The bounty is explicit: "Account creation via X or Google only", and separately
  // "No email/password flow required". A third provider, or a password path, is a spec
  // violation rather than a feature — so adding one has to break the build.
  assert.deepEqual([...AUTH_PROVIDERS], ['x', 'google'])
})

test('normalizes Google profile claims', () => {
  const user = toSessionUser('u1', 'google', {
    name: 'Ada Lovelace',
    picture: 'https://example.test/ada.jpg',
  })
  assert.equal(user.displayName, 'Ada Lovelace')
  assert.equal(user.avatarUrl, 'https://example.test/ada.jpg')
  // Google has no handle concept. The landing page must not render an empty `@`.
  assert.equal(user.handle, undefined)
})

test('normalizes X profile claims', () => {
  const user = toSessionUser('u2', 'x', {
    full_name: 'Ada Lovelace',
    user_name: 'ada',
    avatar_url: 'https://example.test/ada.jpg',
  })
  assert.equal(user.displayName, 'Ada Lovelace')
  assert.equal(user.handle, 'ada')
})

test('falls back through name, then handle, then a generic label', () => {
  assert.equal(toSessionUser('u3', 'x', { user_name: 'ada' }).displayName, 'ada')
  assert.equal(toSessionUser('u4', 'google', {}).displayName, 'Annotated user')
  // Whitespace-only claims are as useless as absent ones and must not win the fallback.
  assert.equal(toSessionUser('u5', 'google', { name: '   ' }).displayName, 'Annotated user')
})

test('ignores non-string claims rather than rendering them', () => {
  // Provider metadata is untrusted JSON; a number or object here must not reach the DOM.
  const user = toSessionUser('u6', 'google', { name: 42, picture: { url: 'x' } })
  assert.equal(user.displayName, 'Annotated user')
  assert.equal(user.avatarUrl, undefined)
})
