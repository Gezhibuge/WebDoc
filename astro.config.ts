import mdx from '@astrojs/mdx'
import { rehypeHeadingIds } from '@astrojs/markdown-remark'
import AstroPureIntegration from 'astro-pure'
import sitemap from '@astrojs/sitemap'
import UnoCSS from '@unocss/astro'
import { defineConfig, svgoOptimizer } from 'astro/config'
import rehypeKatex from 'rehype-katex'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'

// Local integrations
import pagefindIntegration from './src/integrations/pagefind'
import redirectsIntegration from './src/integrations/redirects'
import { friendlyMdx } from './src/plugins/friendly-syntax.mjs'
import rehypeAutolinkHeadings from './src/plugins/rehype-auto-link-headings.ts'
import rehypeHeaderlessTable from './src/plugins/rehype-headerless-table.ts'
import rehypeImageLoading from './src/plugins/rehype-image-loading.ts'
import rehypePagefindIgnore from './src/plugins/rehype-pagefind-ignore.ts'
// Shiki
import {
  addCollapse,
  addCopyButton,
  addLanguage,
  addTitle,
  updateStyle
} from './src/plugins/shiki-custom-transformers.ts'
import {
  transformerMetaHighlight,
  transformerNotationDiff,
  transformerNotationHighlight,
  transformerRemoveNotationEscape
} from './src/plugins/shiki-official/transformers.ts'
import config from './src/site.config.ts'

// https://astro.build/config
export default defineConfig({
  // [Basic]
  site: 'https://doc.gezhibuge.com',
  // Deploy to a sub path
  // https://astro-pure.js.org/docs/setup/deployment#platform-with-base-path
  // base: '/astro-pure/',
  trailingSlash: 'never',
  // Cloudflare Pages 会把 /about/index.html 重定向到 /about/。
  // 输出 about.html 而不是 about/index.html，才能保持纯根路径 /about 和 /123。
  build: {
    format: 'file'
  },
  // root: './my-project-directory',
  server: { host: true },
  // https://docs.astro.build/en/guides/prefetch/
  prefetch: {
    // prefetchAll: true,
    defaultStrategy: 'viewport'
  },

  // [Output]
  // Cloudflare Pages is pure static hosting: keep Astro's default `static`
  // output and do not add a server adapter here.

  // [Assets]
  image: {
    responsiveStyles: true,
    service: { entrypoint: 'astro/assets/services/sharp' },
    // domains: ['ghchart.rshah.org'],
    remotePatterns: [{ protocol: 'https' }]
  },
  // 字体改为 public/fonts 本地自托管，避免构建时访问 Fontshare 导致失败。

  // [Markdown]
  markdown: {
    remarkPlugins: [remarkGfm, remarkMath],
    rehypePlugins: [
      [rehypeKatex, {}],
      rehypeHeadingIds,
      [
        rehypeAutolinkHeadings,
        {
          behavior: 'append',
          properties: { className: ['anchor'] },
          content: { type: 'text', value: '#' }
        }
      ],
      rehypeHeaderlessTable,
      rehypeImageLoading,
      rehypePagefindIgnore
    ],
    // https://docs.astro.build/en/guides/syntax-highlighting/
    shikiConfig: {
      themes: {
        light: 'github-light',
        dark: 'github-dark'
      },
      transformers: [
        // Two copies of @shikijs/types (one under node_modules
        // and another nested under @astrojs/markdown-remark → shiki).
        // Official transformers
        // @ts-ignore this happens due to multiple versions of shiki types
        transformerNotationDiff(),
        // @ts-ignore this happens due to multiple versions of shiki types
        transformerNotationHighlight(),
        // @ts-ignore this happens due to multiple versions of shiki types
        transformerMetaHighlight(),
        // @ts-ignore this happens due to multiple versions of shiki types
        transformerRemoveNotationEscape(),
        // Custom transformers
        // @ts-ignore this happens due to multiple versions of shiki types
        updateStyle(),
        // @ts-ignore this happens due to multiple versions of shiki types
        addTitle(),
        // @ts-ignore this happens due to multiple versions of shiki types
        addLanguage(),
        // @ts-ignore this happens due to multiple versions of shiki types
        addCopyButton(2000), // timeout in ms
        // @ts-ignore this happens due to multiple versions of shiki types
        addCollapse(15) // max lines that needs to collapse
      ]
    }
  },

  // [Integrations]
  integrations: [
    AstroPureIntegration(config),
    // Keep utility CSS and reset behavior owned by the application.
    UnoCSS({ injectReset: true }),
    // Explicit application ownership: MDX is a site content-format decision, not a theme side effect.
    mdx({ optimize: true }),
    // Site-level sitemap ownership keeps the theme package independent of deployment output.
    sitemap(),
    // 索引先于旧链接页面生成，避免把重定向页收录进搜索结果。
    pagefindIntegration(config.integ.pagefind),
    redirectsIntegration()
  ],

  // [Vite]
  vite: {
    // Vite 的 Plugin 类型在 Astro 与 npm 安装树里可能来自不同副本，
    // 这里只使用 transform 钩子，运行时兼容，显式放宽类型避免 CI 误报。
    plugins: [friendlyMdx() as any]
  },

  // [Experimental]
  experimental: {
    // Allow compatible editors to support intellisense features for content collection entries
    // https://docs.astro.build/en/reference/experimental-flags/content-intellisense/
    contentIntellisense: true,
    // Enable SVGO optimization for SVG assets
    // https://docs.astro.build/en/reference/experimental-flags/svg-optimization/
    svgOptimizer: svgoOptimizer(),
    // Enables pre-rendering your prefetched pages on the client in supported browsers.
    // https://docs.astro.build/en/reference/experimental-flags/client-prerender/
    clientPrerender: true,
    // https://docs.astro.build/en/reference/experimental-flags/queued-rendering/
    queuedRendering: {
      enabled: true
    }
  }
})
