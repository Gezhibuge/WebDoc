import assert from 'node:assert/strict'
import test from 'node:test'
import { collectLocalReferences } from '../scripts/lib/content-references.mjs'

test('collects Markdown image and file links', () => {
  const source = [
    '![cover](/images/cover.webp)',
    '[download](/files/game.zip "download")',
    '[external](https://example.com/file.zip)'
  ].join('\n')
  assert.deepEqual(collectLocalReferences(source), [
    { raw: '/images/cover.webp', line: 1 },
    { raw: '/files/game.zip', line: 2 }
  ])
})

test('collects HTML and MDX component src/href attributes', () => {
  const source = [
    '<img src="/images/a.webp" alt="a" />',
    '<Download href="/files/a.zip" />',
    '<a href="/about">about</a>'
  ].join('\n')
  assert.deepEqual(collectLocalReferences(source), [
    { raw: '/images/a.webp', line: 1 },
    { raw: '/files/a.zip', line: 2 },
    { raw: '/about', line: 3 }
  ])
})

test('ignores YAML frontmatter and fenced code examples', () => {
  const source = [
    '---',
    'heroImage: /images/frontmatter.webp',
    '---',
    '~~~md',
    '![example](/images/example.webp)',
    '~~~',
    '![real](/images/real.webp)'
  ].join('\n')
  assert.deepEqual(collectLocalReferences(source), [
    { raw: '/images/real.webp', line: 7 }
  ])
})

test('supports angle-bracket destinations and query strings', () => {
  const source = '[file](</files/my%20game.zip?download=1>)'
  assert.deepEqual(collectLocalReferences(source), [
    { raw: '/files/my%20game.zip?download=1', line: 1 }
  ])
})
