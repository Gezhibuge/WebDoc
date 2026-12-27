# Astro 7 compatibility spike

Status: investigation branch only. No production or main-branch changes.

Base: `233d9c996f795e53ceee2eb4b94d1e802fc8d4f1`

## Why this spike is isolated

The current application pins Astro 6.4.8 and uses the local `astro-pure` package at 1.4.9. The theme package declares exact dependencies on Astro 6.4.8 and `@astrojs/mdx` 5.0.4. A root-only Astro upgrade would therefore create a split or invalid dependency graph.

## Confirmed migration risks

- Astro 7 uses Vite 8; validate all Vite plugins, especially the local `friendlyMdx()` plugin.
- Astro 7 makes the Rust compiler the only compiler and rejects unclosed or semantically invalid Astro markup that the previous compiler tolerated.
- Astro 7 changes the default HTML whitespace compression behavior to JSX-style. Preserve the current visual behavior explicitly with `compressHTML: true` during the first migration pass, then test before considering a behavior change.
- Astro 7 changes the default Markdown/MDX processor to Sätteri. WebDoc has custom remark/rehype and Shiki configuration, including KaTeX and project-specific transforms. Keep the unified processor explicitly configured for the initial migration; do not silently replace the content pipeline.
- Review removed/graduated experimental flags. In particular, queued rendering is stable by default and the old experimental configuration should be removed when migrating.
- Verify Astro's Node.js engine requirement against CI and local development. CI currently selects Node 22 without a patch pin.

## Required migration sequence

1. Update the local theme package metadata to accept the target Astro major and matching MDX integration. Keep the source implementation unchanged initially.
2. Upgrade Astro and official integrations as a compatible set; regenerate `package-lock.json` using npm, never by hand.
3. Run `npm ci`, `astro check`, all unit tests, content validation, image-variant generation, and the production build.
4. Inspect generated HTML for whitespace regressions, verify MDX frontmatter and custom syntax, and test Shiki, KaTeX, Pagefind, RSS, redirects, and image output.
5. Fix only evidenced incompatibilities in isolated commits. Do not change intentional visual or product behavior.
6. Compare the final audit report against the base branch and record every remaining advisory.

## Acceptance criteria

- No duplicate Astro major in the dependency tree.
- `npm ci` succeeds from a clean checkout.
- All tests and production build pass.
- MDX, custom remark/rehype plugins, Shiki and KaTeX output remain correct.
- Static routes and redirects remain unchanged.
- Sharp image generation works on CI's Linux runner.
- No Waline, page-view, or comment-count restoration/removal work in this phase; those remain deferred to the final phase.

## Explicitly out of scope

- Merging to `refactor/full-stack-cleanup` or `main`.
- Production deployment.
- Reworking the visual design or intentionally retained theme behavior.
- Re-enabling or deleting deferred Waline-related functionality.
