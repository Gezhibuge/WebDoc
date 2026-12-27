import assert from 'node:assert/strict'
import test from 'node:test'
import { readdir, readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../src/content/', import.meta.url))

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true })
  const nested = await Promise.all(entries.map((entry) => {
    const target = path.join(directory, entry.name)
    return entry.isDirectory() ? walk(target) : [target]
  }))
  return nested.flat()
}

test('all authored content files use the MDX format', async () => {
  const files = await walk(root)
  const authored = files.filter((file) => /\.(md|mdx)$/i.test(file))
  assert.ok(authored.length > 0, 'expected authored content files')
  assert.ok(authored.every((file) => file.endsWith('.mdx')), 'legacy Markdown files are not allowed')
})

test('all content collections load MDX files only', async () => {
  const config = await readFile(new URL('../src/content.config.ts', import.meta.url), 'utf8')
  const loaders = [...config.matchAll(/glob\(\{[^}]*pattern:\s*'([^']+)'/gs)].map((match) => match[1])
  assert.ok(loaders.length >= 2, 'expected blog and pages content loaders')
  assert.ok(loaders.every((pattern) => pattern.endsWith('*.mdx')), 'content loaders must select MDX files only')
})
