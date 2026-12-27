import assert from 'node:assert/strict'
import test from 'node:test'
import { normalizeSlug, SLUG_PATTERN } from '../src/utils/slug.ts'

test('normalizeSlug trims, lowercases and normalizes separators', () => {
  assert.equal(normalizeSlug(' /UPDATE//123/ '), 'update/123')
  assert.equal(normalizeSlug('Welcome'), 'welcome')
  assert.equal(normalizeSlug('guide/install'), 'guide/install')
})

test('normalizeSlug is idempotent for normalized paths', () => {
  for (const value of ['welcome', 'update/123', 'guide/install']) {
    assert.equal(normalizeSlug(normalizeSlug(value)), value)
  }
})

test('SLUG_PATTERN accepts supported path segments', () => {
  for (const value of ['welcome', '123', 'update/123', 'guide/install-v2']) {
    assert.equal(SLUG_PATTERN.test(value), true, value)
  }
})

test('SLUG_PATTERN rejects unsafe or malformed paths', () => {
  for (const value of ['', '/welcome', 'welcome/', 'two words', 'under_score', 'a//b', 'a.b']) {
    assert.equal(SLUG_PATTERN.test(value), false, value)
  }
})

import { isReservedSlug } from '../src/utils/slug.ts'

test('reserved first-level routes are rejected even for nested slugs', () => {
  for (const value of ['about', 'ABOUT', 'tags/new-tag', 'search/results', 'archives/2026', 'blog/post']) {
    assert.equal(isReservedSlug(value), true, value)
  }
})

test('ordinary article routes remain available', () => {
  for (const value of ['welcome', 'update/123', 'guide/install', 'unreal/uds']) {
    assert.equal(isReservedSlug(value), false, value)
  }
})
