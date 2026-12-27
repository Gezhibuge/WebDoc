import assert from 'node:assert/strict'
import test from 'node:test'
import { absoluteFeedUrl, escapeXmlAttribute } from '../scripts/lib/rss-utils.mjs'

test('absoluteFeedUrl resolves root-relative and relative feed image paths', () => {
  const site = new URL('https://doc.example/')
  assert.equal(absoluteFeedUrl('/images/cover.webp', site), 'https://doc.example/images/cover.webp')
  assert.equal(absoluteFeedUrl('images/cover.webp', site), 'https://doc.example/images/cover.webp')
})

test('absoluteFeedUrl preserves absolute remote URLs', () => {
  assert.equal(
    absoluteFeedUrl('https://cdn.example/cover.webp', new URL('https://doc.example/')),
    'https://cdn.example/cover.webp'
  )
})

test('escapeXmlAttribute encodes every XML attribute delimiter', () => {
  assert.equal(
    escapeXmlAttribute(`https://cdn.example/image?a=1&b="<x>'`),
    'https://cdn.example/image?a=1&amp;b=&quot;&lt;x&gt;&apos;'
  )
})
