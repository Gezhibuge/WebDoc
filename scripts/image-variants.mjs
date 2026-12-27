/**
 * 为 public/images 下的源图生成响应式 WebP 变体。
 *
 * 可靠性约束：
 * - 使用源文件内容 SHA-256，而不是易碰撞的文件大小/修改时间。
 * - 缓存键包含源内容、输出宽度与质量设置。
 * - 缓存命中时也会覆盖目标文件，防止目标目录残留旧变体。
 * - 有界并发，避免大量图片同时解码导致内存峰值过高。
 * - 临时文件 + rename，避免中断时留下半成品。
 * - 任一被要求处理的图片失败都会返回非零退出码，构建不会发布缺失 srcset 的页面。
 */
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const PUBLIC_DIR = 'public/images'
const CACHE_DIR = '.image-cache'
const WIDTHS = [640, 960, 1280]
const QUALITY = 76
const CONCURRENCY = 3
const VARIANT_RE = /-(640|960|1280)\.webp$/i
const EXT_RE = /\.(png|jpe?g|webp)$/i

sharp.concurrency(2)

function walk(dir) {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name)
    return entry.isDirectory() ? walk(full) : [full]
  })
}

async function contentHash(file) {
  const hash = crypto.createHash('sha256')
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk)
  return hash.digest('hex').slice(0, 16)
}

function atomicCopy(source, target) {
  fs.mkdirSync(path.dirname(target), { recursive: true })
  const temporary = `${target}.${process.pid}.tmp`
  fs.copyFileSync(source, temporary)
  fs.renameSync(temporary, target)
}

async function generateVariant(source, target, width) {
  fs.mkdirSync(path.dirname(target), { recursive: true })
  const temporary = target.replace(/\.webp$/i, `.${process.pid}.tmp.webp`)
  try {
    await sharp(source)
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: QUALITY })
      .toFile(temporary)
    fs.renameSync(temporary, target)
  } catch (error) {
    try { fs.rmSync(temporary, { force: true }) } catch {}
    throw error
  }
}

const files = walk(PUBLIC_DIR).filter(
  (file) => EXT_RE.test(file) && !VARIANT_RE.test(file)
)
const outputOwners = new Map()
for (const file of files) {
  const base = file.replace(EXT_RE, '')
  for (const width of WIDTHS) {
    const target = `${base}-${width}.webp`
    const owner = outputOwners.get(target)
    if (owner && owner !== file) {
      throw new Error(`图片变体目标冲突：${owner} 与 ${file} 都会生成 ${target}`)
    }
    outputOwners.set(target, file)
  }
}

let created = 0
let reused = 0
let skipped = 0
const failures = []
let nextIndex = 0

async function worker() {
  while (nextIndex < files.length) {
    const file = files[nextIndex++]
    try {
      const meta = await sharp(file).metadata()
      if (!meta.width || meta.width <= WIDTHS[0]) {
        skipped++
        continue
      }

      const base = file.replace(EXT_RE, '')
      const relative = path.relative(PUBLIC_DIR, base)
      const hash = await contentHash(file)
      const cacheBase = path.join(CACHE_DIR, `${relative}-${hash}-q${QUALITY}`)

      for (const width of WIDTHS) {
        if (meta.width < width) continue
        const target = `${base}-${width}.webp`
        const cached = `${cacheBase}-${width}.webp`

        if (fs.existsSync(cached)) {
          atomicCopy(cached, target)
          reused++
        } else {
          await generateVariant(file, target, width)
          atomicCopy(target, cached)
          created++
        }
      }
    } catch (error) {
      failures.push(`${file}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
}

await Promise.all(Array.from({ length: Math.min(CONCURRENCY, files.length) }, () => worker()))

console.log(`[image-variants] 生成 ${created} 个，复用 ${reused} 个，跳过 ${skipped} 个，失败 ${failures.length} 个`)
if (failures.length) {
  console.error('[image-variants] 以下源图处理失败：')
  failures.forEach((failure) => console.error(`- ${failure}`))
  process.exitCode = 1
}
