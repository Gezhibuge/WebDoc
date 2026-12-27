import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { parse } from 'yaml'

const root = process.cwd()
const cms = parse(fs.readFileSync(path.join(root, '.pages.yml'), 'utf8'))

test('Pages CMS keeps article and about content in MDX format', () => {
  const posts = cms.content.find((entry) => entry.name === 'posts')
  const about = cms.content.find((entry) => entry.name === 'about')

  assert.ok(posts, 'article collection must exist')
  assert.ok(about, 'about page must exist')
  assert.equal(posts.format, 'yaml-frontmatter')
  assert.equal(about.format, 'yaml-frontmatter')
  assert.match(posts.filename, /\.mdx$/)

  for (const entry of [posts, about]) {
    const body = entry.fields.find((field) => field.name === 'body')
    assert.ok(body, `${entry.name} must expose a body field`)
    assert.equal(body.options?.format, 'mdx')
  }
})

test('content directories contain no legacy Markdown documents', () => {
  for (const directory of ['src/content/blog', 'src/content/pages']) {
    const absolute = path.join(root, directory)
    const files = fs.readdirSync(absolute, { recursive: true })
    const legacy = files.filter((file) => /\.md$/i.test(String(file)))
    assert.deepEqual(legacy, [], `${directory} must use MDX exclusively`)
  }
})
