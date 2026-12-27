import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'\n\nimport { isReservedSlug } from './utils/slug'

function removeDupsAndLowerCase(array: string[]) {
  if (!array.length) return array
  const lowercaseItems = array.map((str) => str.trim().toLowerCase()).filter(Boolean)
  return Array.from(new Set(lowercaseItems))
}

const blog = defineCollection({
  loader: glob({ base: './src/content/blog', pattern: '**/*.mdx' }),
  schema: ({ image }) =>
    z.object({
      title: z.string().trim().min(1).max(60),
      description: z.string().trim().max(160),
      publishDate: z.coerce.date(),
      slug: z.coerce
        .string()
        .trim()
        .max(120)
        .regex(
          /^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*(?:\/[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*)*$/,
          'slug 只能包含英文字母、数字、连字符和 / 分隔的分类'
        )
        .optional()\n        .refine(\n          (slug) => !slug || !isReservedSlug(slug),\n          'slug 的第一段不能使用 about、archives、blog、page、robots.txt、rss.xml、search 或 tags'\n        ),
      redirectFrom: z.array(z.string().trim().max(300)).default([]),
      updatedDate: z.coerce.date().optional(),
      heroImage: z
        .object({
          src: image(),
          alt: z.string().optional(),
          inferSize: z.boolean().optional(),
          width: z.number().optional(),
          height: z.number().optional(),
          color: z.string().optional()
        })
        .optional(),
      tags: z.array(z.string().trim().min(1)).default([]).transform(removeDupsAndLowerCase),
      language: z.string().optional(),
      draft: z.boolean().default(false),
      pin: z.boolean().optional(),
      comment: z.boolean().default(true)
    })
})

const pages = defineCollection({
  loader: glob({ base: './src/content/pages', pattern: '**/*.mdx' }),
  schema: () =>
    z.object({
      title: z.string().trim().min(1).max(60),
      description: z.string().trim().max(160)
    })
})

export const collections = { blog, pages }
