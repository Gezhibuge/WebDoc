import assert from 'node:assert/strict'
import { realpathSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const expectedPackage = realpathSync(resolve(projectRoot, 'packages/pure'))
const resolvedEntry = fileURLToPath(import.meta.resolve('astro-pure'))
const actualPackage = realpathSync(dirname(resolvedEntry))

assert.equal(
  actualPackage,
  expectedPackage,
  `astro-pure resolved outside the local package. Expected ${expectedPackage}, got ${actualPackage}`
)

console.log(`Verified astro-pure resolves to local source: ${actualPackage}`)
