import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import main from '../packages/pure/scripts/new.mjs'

test('new post generator creates MDX-only files by default', async () => {
  const originalCwd = process.cwd()
  const tempDir = await mkdtemp(path.join(tmpdir(), 'webdoc-mdx-cli-'))
  try {
    await mkdir(path.join(tempDir, 'src/content/blog'), { recursive: true })
    process.chdir(tempDir)
    main(['Hello World'])
    const generated = path.join(tempDir, 'src/content/blog/hello-world.mdx')
    const content = await readFile(generated, 'utf8')
    assert.match(content, /^---\\ntitle: 'Hello World'/)
    assert.equal(content.includes('Write your content here.'), true)
  } finally {
    process.chdir(originalCwd)
    await rm(tempDir, { recursive: true, force: true })
  }
})

test('new post generator uses MDX for folder index pages too', async () => {
  const originalCwd = process.cwd()
  const tempDir = await mkdtemp(path.join(tmpdir(), 'webdoc-mdx-folder-'))
  try {
    await mkdir(path.join(tempDir, 'src/content/blog'), { recursive: true })
    process.chdir(tempDir)
    main(['-f', 'Folder Post'])
    const generated = path.join(tempDir, 'src/content/blog/folder-post/index.mdx')
    const content = await readFile(generated, 'utf8')
    assert.match(content, /^---\\ntitle: 'Folder Post'/)
  } finally {
    process.chdir(originalCwd)
    await rm(tempDir, { recursive: true, force: true })
  }
})
