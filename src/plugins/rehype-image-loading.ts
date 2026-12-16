import fs from 'node:fs'
import path from 'node:path'

import sharp from 'sharp'
import { visit } from 'unist-util-visit'
import { imageVariantHash } from '../utils/image-variants.mjs'

type ImageSize = { width: number; height: number }

const sizeCache = new Map<string, ImageSize | null>()
const WIDTHS = [640, 960, 1280]

async function readLocalImageSize(src: string): Promise<ImageSize | null> {
  if (!src.startsWith('/images/')) return null

  const clean = decodeURIComponent(src.split(/[?#]/)[0])
  if (sizeCache.has(clean)) return sizeCache.get(clean) ?? null

  const imageRoot = path.resolve(process.cwd(), 'public/images')
  const file = path.resolve(imageRoot, clean.slice('/images/'.length))
  const relativePath = path.relative(imageRoot, file)
  if (relativePath.startsWith('..') || path.isAbsolute(relativePath)) return null
  if (!fs.existsSync(file)) {
    sizeCache.set(clean, null)
    return null
  }

  try {
    const meta = await sharp(file).metadata()
    if (!meta.width || !meta.height) {
      sizeCache.set(clean, null)
      return null
    }
    const size = { width: meta.width, height: meta.height }
    sizeCache.set(clean, size)
    return size
  } catch {
    sizeCache.set(clean, null)
    return null
  }
}

/**
 * 给文章图片补上真实宽高与响应式 srcset。
 *
 * - 宽高避免懒加载图片撑高页面，修复目录跳转偏移
 * - srcset 让移动端只下载需要的尺寸，变体由 scripts/image-variants.mjs 提前生成
 * - 正文图片默认懒加载；封面图仍由页面布局优先加载
 */
export default function rehypeImageLoading() {
  return async (tree: any) => {
    const images: any[] = []

    visit(tree, 'element', (node: any) => {
      if (node.tagName === 'img') images.push(node)
    })

    for (const node of images) {
      node.properties = node.properties || {}
      if (!node.properties.loading) node.properties.loading = 'lazy'
      if (!node.properties.decoding) node.properties.decoding = 'async'

      const src = typeof node.properties.src === 'string' ? node.properties.src : ''
      if (src && !node.properties.width && !node.properties.height) {
        const size = await readLocalImageSize(src)
        if (size) {
          node.properties.width = size.width
          node.properties.height = size.height

          if (!node.properties.srcset && src.startsWith('/images/')) {
            const imagePath = decodeURIComponent(src.split(/[?#]/)[0])
            const relativePath = imagePath.slice('/images/'.length)
            const ext = path.extname(relativePath)
            const base = relativePath.slice(0, -ext.length)
            const sourceFile = path.resolve(process.cwd(), 'public/images', relativePath)
            const hash = imageVariantHash(fs.readFileSync(sourceFile))
            const variantBase = `/_image-variants/${base}-${hash}`
            const variants = WIDTHS.filter((width) => {
              if (size.width < width) return false
              const file = path.join(
                process.cwd(),
                'public/_image-variants',
                `${base}-${hash}-${width}.webp`
              )
              return fs.existsSync(file)
            })

            if (variants.length) {
              node.properties.srcset = variants
                .map((width) => `${variantBase}-${width}.webp ${width}w`)
                .join(', ')
              node.properties.sizes = '(max-width: 860px) 100vw, 760px'
            }
          }
        }
      }
    }
  }
}
