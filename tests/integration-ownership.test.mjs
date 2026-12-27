import assert from 'node:assert/strict'
import test from 'node:test'
import { access, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'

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

test('build pipeline runs required checks directly without theme no-op check', async () => {
  const build = await read('../scripts/build.mjs')
  assert.ok(!build.includes('astro-pure check'))
  const imageStep = build.indexOf("run(['scripts/image-variants.mjs'])")
  const astroCheckStep = build.indexOf("['astro check', ['node_modules/astro/bin/astro.mjs', 'check']]")
  const astroBuildStep = build.indexOf("['astro build', ['node_modules/astro/bin/astro.mjs', 'build']]")
  assert.ok(imageStep >= 0 && astroCheckStep > imageStep && astroBuildStep > astroCheckStep)
})

test('local theme manifest excludes app-owned integrations and declares source imports', async () => {
  const manifest = JSON.parse(await read('../packages/pure/package.json'))
  const dependencies = manifest.dependencies ?? {}
  for (const packageName of ['@astrojs/mdx', '@astrojs/sitemap', '@unocss/astro', '@unocss/reset', 'pagefind', 'unocss']) {
    assert.ok(!(packageName in dependencies), `local theme must not own app integration dependency: ${packageName}`)
  }
  for (const packageName of ['@pagefind/default-ui', 'hast-util-select', 'node-html-parser', 'rehype', 'unist-util-visit']) {
    assert.ok(packageName in dependencies, `local theme source requires declared dependency: ${packageName}`)
  }
  assert.equal(manifest.peerDependencies?.astro, '^6.4.8')
})

test('application resolves astro-pure from the checked-in local package', async () => {
  const rootManifest = JSON.parse(await read('../package.json'))
  const themeManifest = JSON.parse(await read('../packages/pure/package.json'))
  const lock = JSON.parse(await read('../package-lock.json'))
  assert.equal(rootManifest.dependencies['astro-pure'], 'file:packages/pure')
  assert.equal(themeManifest.name, 'astro-pure')
  assert.equal(lock.packages['node_modules/astro-pure'].link, true)
  assert.equal(lock.packages['node_modules/astro-pure'].resolved, 'packages/pure')
  assert.equal(lock.packages['packages/pure'].name, 'astro-pure')
})

test('legacy build:astro script no longer invokes the no-op theme CLI check', async () => {
  const manifest = JSON.parse(await read('../package.json'))
  assert.equal(manifest.scripts['build:astro'], 'astro check && astro build')
})

test('every public local theme export points to an existing source file', async () => {
  const manifest = JSON.parse(await read('../packages/pure/package.json'))
  for (const [subpath, target] of Object.entries(manifest.exports ?? {})) {
    assert.equal(typeof target, 'string', `export ${subpath} must have a direct source target`)
    await access(resolve(new URL('../packages/pure/', import.meta.url).pathname, target))
  }
})

test('application-specific shell overrides are deliberate and legacy theme exports remain intact', async () => {
  const appFiles = [
    '../src/components/site/Header.astro',
    '../src/components/site/Footer.astro',
    '../src/components/site/ThemeProvider.astro'
  ]
  for (const file of appFiles) await access(new URL(file, import.meta.url))

  const basicIndex = await read('../packages/pure/components/basic/index.ts')
  for (const component of ['Header', 'Footer', 'ThemeProvider']) {
    assert.match(basicIndex, new RegExp('as ' + component + '\\b'))
  }

  const layout = await read('../src/layouts/BaseLayout.astro')
  assert.match(layout, /@\/components\/site\/Header\.astro/)
  assert.match(layout, /@\/components\/site\/Footer\.astro/)
  assert.match(layout, /@\/components\/site\/ThemeProvider\.astro/)
  assert.doesNotMatch(layout, /astro-pure\/components\/basic/)
})
