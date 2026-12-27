import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'

const read = (file) => readFile(new URL(file, import.meta.url), 'utf8')

test('application owns build integrations explicitly', async () => {
  const config = await read('../astro.config.ts')
  assert.match(config, /UnoCSS\(\{ injectReset: true \}\)/)
  assert.match(config, /mdx\(\{ optimize: true \}\)/)
  assert.match(config, /sitemap\(\)/)
  assert.match(config, /pagefindIntegration\(config\.integ\.pagefind\)/)
})

test('theme integration does not auto-inject application build integrations', async () => {
  const integration = await read('../packages/pure/index.ts')
  for (const packageName of ['@astrojs/mdx', '@astrojs/sitemap', '@unocss/astro', 'pagefind']) {
    assert.ok(!integration.includes(packageName), `theme integration must not import ${packageName}`)
  }
  assert.ok(!integration.includes('integrations.push('))
  assert.ok(!integration.includes('config.integrations.splice('))
})
