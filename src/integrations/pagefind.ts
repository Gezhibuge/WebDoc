import { fileURLToPath } from 'node:url'

import type { AstroIntegration } from 'astro'
import * as pagefind from 'pagefind'

/** Build the Pagefind index after Astro has emitted the static site. */
export default function pagefindIntegration(enabled = true): AstroIntegration {
  return {
    name: 'docs-pagefind',
    hooks: {
      'astro:build:done': async ({ dir }) => {
        if (!enabled) return

        try {
          const targetDir = fileURLToPath(dir)
          const { index } = await pagefind.createIndex()
          if (!index) throw new Error('Failed to create Pagefind index')

          await index.addDirectory({ path: targetDir })
          await index.writeFiles({
            outputPath: fileURLToPath(new URL('./pagefind/', dir))
          })
        } finally {
          await pagefind.close()
        }
      }
    }
  }
}
