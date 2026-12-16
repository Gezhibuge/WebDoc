import type { CollectionEntry } from 'astro:content'

import { getBlogCollection } from 'astro-pure/server'
import { assertArticleSlugAvailable, normalizeSlug } from '@/utils/slug'

/**
 * 获取并排序博客文章。
 * 项目里同时存在 blog / pages 两个集合，这里显式收窄类型，
 * 避免 TypeScript 把两个集合的类型合并成联合类型。
 */
export async function getBlogPosts(): Promise<CollectionEntry<'blog'>[]> {
  const posts = (await getBlogCollection()) as CollectionEntry<'blog'>[]
  return posts.sort(
    (a, b) => b.data.publishDate.getTime() - a.data.publishDate.getTime()
  ) as CollectionEntry<'blog'>[]
}

/** 文章实际使用的 slug：优先 frontmatter，否则回退到内容 id。 */
export function getPostSlug(post: CollectionEntry<'blog'>): string {
  return normalizeSlug(post.data.slug ?? post.id)
}

/** 文章最终访问路径，例如 /guide/writing。 */
export function getPostHref(post: CollectionEntry<'blog'>): string {
  return `/${getPostSlug(post)}`
}

export function assertUniquePostRoutes(posts: CollectionEntry<'blog'>[]): void {
  const owners = new Map<string, string>()
  for (const post of posts) {
    const slug = getPostSlug(post)
    assertArticleSlugAvailable(slug, post.id)
    const previous = owners.get(slug)
    if (previous) throw new Error(`文章 ${previous} 和 ${post.id} 使用了相同的 slug：${slug}`)
    owners.set(slug, post.id)
  }
}
