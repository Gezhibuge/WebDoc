import fs from 'node:fs'
import path from 'node:path'

import { collectLocalReferences } from './lib/content-references.mjs'

const root = process.cwd()
const contentRoots = ['src/content/blog', 'src/content/pages'].map((dir) => path.join(root, dir))
const publicRoot = path.resolve(root, 'public')

function walk(dir) {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    return entry.isDirectory() ? walk(full) : [full]
  })
}

const files = contentRoots.flatMap(walk).filter((file) => /\.mdx$/i.test(file))
const failures = []

for (const file of files) {
  const source = fs.readFileSync(file, 'utf8')
  for (const reference of collectLocalReferences(source)) {
    const clean = reference.raw.split(/[?#]/)[0]
    if (!clean.startsWith('/images/') && !clean.startsWith('/files/')) continue

    let decoded
    try {
      decoded = decodeURIComponent(clean)
    } catch {
      failures.push(`${path.relative(root, file)}:${reference.line} 资源路径编码无效：${clean}`)
      continue
    }

    const diskPath = path.resolve(publicRoot, decoded.slice(1))
    if (!diskPath.startsWith(publicRoot + path.sep)) {
      failures.push(`${path.relative(root, file)}:${reference.line} 资源路径越界：${clean}`)
      continue
    }

    if (!fs.existsSync(diskPath)) {
      failures.push(`${path.relative(root, file)}:${reference.line} 找不到 ${clean}`)
    }
  }
}

if (failures.length) {
  console.error('站内资源检查失败：')
  failures.forEach((failure) => console.error(`- ${failure}`))
  process.exit(1)
}

console.log(`站内资源检查通过：${files.length} 篇 MDX 内容（文章与单页）`)
