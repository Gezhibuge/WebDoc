/**
 * 为 public/images 下的图片生成多档 WebP 变体，供文章图片 srcset 使用。
 *
 * 设计取舍：
 * - 变体写入 public/_image-variants，Astro 会原样复制到 dist
 * - 变体名包含源图内容哈希，原图替换后地址也随之改变
 * - .image-cache-v2 只保留派生文件，CI 可缓存以避免重复压缩
 * - 最多并行处理 4 张源图
 */
import fs from 'node:fs'
import path from 'node:path'
import { imageVariantHash, VARIANT_QUALITY } from '../src/utils/image-variants.mjs'

const PUBLIC_DIR = 'public/images'
const VARIANT_DIR = 'public/_image-variants'
const CACHE_DIR = '.image-cache-v2'
const WIDTHS = [640, 960, 1280]

let sharp = null
try {
  sharp = (await import('sharp')).default
} catch {
  console.warn('[image-variants] 未安装 sharp，跳过变体生成')
  process.exit(0)
}

function walk(dir) {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    return entry.isDirectory() ? walk(full) : [full]
  })
}

function sourceHash(file) {
  return imageVariantHash(fs.readFileSync(file))
}

const files = walk(PUBLIC_DIR).filter(
  (file) => /\.(png|jpg|jpeg|webp)$/i.test(file)
)

fs.rmSync(VARIANT_DIR, { recursive: true, force: true })

let created = 0
let reused = 0
let failed = 0

async function processFile(file) {
  try {
    const meta = await sharp(file).metadata()
    if (!meta.width || meta.width <= WIDTHS[0]) return

    const base = file.replace(/\.(png|jpg|jpeg|webp)$/i, '')
    const rel = path.relative(PUBLIC_DIR, base)
    const hash = sourceHash(file)
    const cacheTarget = path.join(CACHE_DIR, `${rel}-${hash}`)
    const outputBase = path.join(VARIANT_DIR, `${rel}-${hash}`)

    for (const width of WIDTHS) {
      if (meta.width < width) continue
      const target = `${outputBase}-${width}.webp`
      const cached = path.join(cacheTarget, `${width}.webp`)
      fs.mkdirSync(path.dirname(target), { recursive: true })
      if (fs.existsSync(cached)) {
        fs.copyFileSync(cached, target)
        reused++
        continue
      }

      await sharp(file)
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: VARIANT_QUALITY })
        .toFile(target)

      fs.mkdirSync(path.dirname(cached), { recursive: true })
      fs.copyFileSync(target, cached)
      created++
    }
  } catch (error) {
    failed++
    console.warn(`[image-variants] 跳过 ${file}: ${error.message}`)
  }
}

let cursor = 0
const workers = Array.from({ length: Math.min(4, files.length) }, async () => {
  while (cursor < files.length) await processFile(files[cursor++])
})
await Promise.all(workers)

console.log(
  `[image-variants] 生成 ${created} 个，复用 ${reused} 个，失败 ${failed} 个`
)
if (failed) process.exitCode = 1
