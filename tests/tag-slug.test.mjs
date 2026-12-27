import assert from 'node:assert/strict'
import test from 'node:test'
import { tagToSlug, tagHref, slugToTag } from '../src/utils/tag-slug.ts'

test('known Chinese tags use stable English slugs', () => {
  assert.equal(tagToSlug('教程'), 'guide')
  assert.equal(tagHref('虚幻引擎'), '/tags/unreal-engine')
})

test('fallback keeps contiguous ASCII words intact', () => {
  assert.equal(tagToSlug('Renpy'), 'renpy')
  assert.equal(tagToSlug('Game Dev'), 'game-u20-dev')
})

test('slugToTag is case-insensitive and only returns known tags', () => {
  assert.equal(slugToTag('GUIDE', ['教程', '公告']), '教程')
  assert.equal(slugToTag('missing', ['教程', '公告']), undefined)
})
