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

## Repository investigation update

The current Astro 7 spike CI on the untouched dependency graph passed (npm install, audit-report step, content checks, unit tests, image cache/build and MDX production build). This is a baseline check only; it does not mean Astro 7 has been installed or tested.

The actual upstream `astro-pure@1.4.9` package metadata was inspected from `cworld1/astro-theme-pure`:
- It pins `astro: 6.4.8` exactly.
- It pins `@astrojs/mdx: 5.0.4` exactly.
- Its current upstream root template also remains on Astro 6.4.8 / astro-pure 1.4.9.
- The package contains 84 tracked files (about 393 KB including its own lockfile; the lockfile itself is about 163 KB).

This confirms that a root-only Astro upgrade is not a valid migration. npm overrides alone would not upgrade the MDX integration and could leave a duplicated Astro/MDX runtime.

## Updated implementation decision

Do not change the Astro dependency versions until a local theme fork/vendor strategy is ready. A local fork is technically feasible, but it must preserve the Apache-2.0 license and attribution, retain only files needed by WebDoc where safe, and have a documented diff against upstream. Avoid copying the package wholesale before auditing actual imports and integration hooks.

Next implementation task:
1. Map every WebDoc import from `astro-pure` and every file loaded by its integration entrypoint.
2. Identify the minimum source surface required for this project.
3. Create a local compatibility package with upstream attribution/license, initially behavior-identical.
4. Only then change Astro + MDX integration versions together and regenerate the lockfile with npm.
5. Keep this experiment branch isolated until the full matrix passes.

No Astro version was changed in this update.

## Integration surface audit (upstream source inspected)

The integration entrypoint is `packages/pure/index.ts`. It is not merely a wrapper around Astro; it performs several runtime/build-time jobs:

- Adds `@astrojs/sitemap`, `@astrojs/mdx`, and UnoCSS unless already configured.
- Injects `remarkAddZoomable` (conditional), `remarkReadingTime`, `rehypeExternalLinks`, and optional `rehypeImageCaption`.
- Installs a Vite plugin that provides virtual user configuration.
- Sets `scopedStyleStrategy: 'where'`.
- Supplies a default hover prefetch configuration only when the project has not configured prefetch.
- Creates the Pagefind index in `astro:build:done` when enabled and closes the Pagefind API in a `finally` block.
- Exposes a CLI for check/new/info/help; WebDoc's build script currently invokes `astro-pure check`.

This means a safe local fork must preserve more than components. In particular, the Pagefind build hook, virtual config plugin, generated content behavior, MDX integration ordering, and CLI check behavior must be explicitly inventoried before code is removed.

## WebDoc-specific integration observations

- WebDoc imports only the default `AstroPureIntegration` from the package in `astro.config.ts`; no direct package subpath imports were identified in the current configuration scan.
- WebDoc separately configures its own Remark/Rehype plugins and Shiki transformers. The local fork must merge these with its own plugin additions without overwriting either set.
- The local config already includes a custom Vite plugin (`friendlyMdx()`), so Vite 8 compatibility must be tested against both that plugin and the theme's `vitePluginUserConfig`.
- The build script calls `astro-pure check`; either retain that CLI path or replace it with a tested equivalent before removing the package.
- Do not remove theme components merely because their usage was not obvious from the initial config scan. Use a complete import/reference inventory first.

## Baseline CI status

The previous baseline run on the untouched Astro 6 dependency graph completed successfully. It proves the experiment branch can run the existing workflow, not Astro 7 compatibility.

## Next implementation gate

Before vendoring code, produce an import/reference inventory for:
1. all imports from `astro-pure` in source, config, and scripts;
2. every theme component used by WebDoc and transitive imports;
3. every integration hook and virtual module dependency;
4. CLI commands used in CI/build;
5. package license and attribution files.

Only after this inventory should a local package be created. Keep it behavior-identical in its first commit; defer code deletion until after Astro 7 passes the full test matrix.

## Confirmed dead build step removed

The upstream `astro-pure check` CLI implementation was inspected directly. Its `check.mjs` does not validate project content, configuration, dependencies, or Astro compatibility. It only attempts `bun link` commands when `BUN_LINK_PKG=true`; otherwise it prints that it is skipping commands.

WebDoc's normal build did not set that environment variable, so invoking this CLI before `astro check` was a no-op and added an unnecessary dependency on the theme package's internal file layout.

The experiment branch's `scripts/build.mjs` now runs the real checks directly:
- image variant generation (existing required step);
- `astro check`;
- `astro build`.

No theme integration behavior or UI components were changed. This is a narrowly scoped dead-step removal, with the production build remaining the source of truth.

## MDX-only authoring alignment

The vendored theme CLI previously created `.md` files by default and required `--mdx` for MDX. That contradicted the project's explicit MDX-only content decision. The experiment branch now generates `.mdx` for both flat posts and folder `index.mdx` posts, and removes the obsolete `--mdx` switch. Regression tests cover both paths using isolated temporary directories.

## Pagefind integration ownership split

Pagefind indexing has been moved out of the vendored `astro-pure` integration into the application-owned `src/integrations/pagefind.ts`. The app now registers it explicitly after `AstroPureIntegration` and before the redirects integration. This preserves the existing build order: index the completed static output first, then emit legacy redirect pages so they remain excluded from search. The enable flag continues to come from `integ.pagefind`; no search UI or index output path behavior is intentionally changed.

## Sitemap integration ownership split

Sitemap generation is now registered directly by the WebDoc application in `astro.config.ts`, immediately after the theme integration. The vendored `astro-pure` package no longer imports or auto-injects `@astrojs/sitemap`. This makes deployment metadata an application concern while retaining the same official integration and site configuration. MDX and UnoCSS remain theme-managed until their own compatibility and configuration paths are separated.

## MDX integration ownership split

The application now registers `@astrojs/mdx` explicitly in `astro.config.ts` with the same `optimize: true` option previously injected by the vendored theme. The theme no longer imports or auto-adds the MDX integration. This preserves the existing MDX compiler optimization while making content-format support visible and testable at the application boundary. The project remains MDX-only at the authoring layer; this change does not remove the theme's reading-time, image zoom, external-link, or image-caption remark/rehype plugins, which are separate content transforms and will be reviewed independently.

## UnoCSS integration ownership split

UnoCSS is now registered explicitly by the WebDoc application in `astro.config.ts` using the same `injectReset: true` option that was previously injected by the theme. The vendored `astro-pure` integration no longer imports or auto-adds `@unocss/astro`. This is an ownership-only move: `uno.config.ts`, utility classes, presets, shortcuts, and reset behavior are intentionally unchanged. Dependency pruning is deferred until a separate import/reference audit confirms which packages are still needed by the theme package and application.

## Empty integration-injection scaffolding cleanup

After Pagefind, Sitemap, MDX, and UnoCSS ownership moved to the application config, the theme integration's internal `integrations` array became permanently empty. Its duplicate-name check and insertion splice therefore had no effect. Removed this dead scaffolding while preserving the theme integration's actual responsibilities: config validation, remark/rehype transforms, Vite virtual user config, scoped style strategy, and prefetch defaults.

## Integration ownership regression tests

Added a focused Node test covering the architectural boundary established in the previous stages: the application config explicitly registers UnoCSS, MDX, Sitemap, and Pagefind, while the theme integration must not import or auto-inject those application-level build integrations. This guards against accidental reintroduction of hidden integration ownership during future Astro upgrades. These are source-level regression checks; the existing CI build remains responsible for proving the integrations execute correctly together.

## Build pipeline regression guard

Extended the architecture test suite to assert that the WebDoc build script invokes the real Astro checker and production builder directly, in order, after required image variant generation. It also guards against reintroducing the old `astro-pure check` wrapper, whose normal execution path only printed a skip message and performed no project validation. The optional theme CLI command itself remains intact for its explicit `BUN_LINK_PKG=true` development workflow; this change only protects the application build from depending on it.

## MDX-only content regression coverage

Added runtime filesystem coverage ensuring every authored `.md`/`.mdx` file under `src/content` is MDX, plus a content-collection configuration check that both blog and pages loaders select MDX patterns. This protects the explicit project decision to standardize all site content, including About, on MDX and prevents legacy Markdown files from silently re-entering the repository.

## Critical package-wiring correction (2026-12-27)

A deeper inspection of the committed root manifest and lockfile found that the tracked `packages/pure/` source is **not currently the package consumed by the application**:

- The root `package.json` declares `"astro-pure": "1.4.9"`.
- `package-lock.json` resolves that dependency from the public npm tarball `astro-pure-1.4.9.tgz`.
- The lockfile has no `packages/pure` workspace/local-package entry.
- The root `astro.config.ts` imports the package name `astro-pure`, so Node resolves the installed registry package.

Therefore, the earlier edits to `packages/pure/index.ts` and its CLI are currently edits to a tracked source snapshot, **not changes to the runtime package used by CI/build**. The source-level tests that inspect those files do not prove the production integration has been decoupled. The root application's explicit MDX/Sitemap/UnoCSS/Pagefind registrations are active, but the npm-installed theme may still perform its own integration behavior. Do not claim the theme's auto-injection has been removed until the dependency is wired to this local source and CI proves it.

### Corrective plan — completed

The application dependency now uses `file:packages/pure`. A clean CI installation and Node ESM resolver check confirmed that the application resolves the checked-in local package. The earlier registry-package warning is retained as historical context only; it no longer describes the current branch state.

## Local theme manifest preparation

Prepared `packages/pure/package.json` for a future local-package switch based on direct source imports:

- Removed application-owned integration packages from the local theme's dependency list: MDX, Sitemap, UnoCSS integration/reset, Pagefind indexing CLI, and the UnoCSS engine.
- Kept the actual theme runtime imports: Pagefind's UI, `hast-util-select`, `node-html-parser`, `rehype`, and `unist-util-visit`.
- Declared Astro as a peer dependency (currently `^6.4.8`) and pinned the current Astro/type toolchain for package-local development.

This is preparation only: the root app still resolves registry `astro-pure@1.4.9`, and the root lockfile was intentionally not edited. The next gate remains a real local dependency switch with npm-generated lockfile followed by clean CI. A source-level regression test now guards the intended local manifest boundary. This does not yet establish runtime package ownership.

## Local package runtime switch

The application dependency now points to `file:packages/pure`; Astro config keeps the stable `astro-pure` import, which resolves through npm's local package link. The lockfile now represents that link and its local package manifest instead of the registry tarball.

CI must validate this lock representation with a clean `npm ci`, then the unit suite, Astro check, and production build. The source-level test also guards the dependency specifier and lockfile link target. This is the first runtime ownership switch; it is not yet an Astro 7 compatibility claim.

## Runtime resolution verification

Added a CI step that resolves `astro-pure` using Node's actual ESM resolver and compares its real path with the checked-in `packages/pure` directory. This verifies runtime package ownership rather than relying only on package.json and lockfile text.

Also corrected the legacy `build:astro` script so it no longer invokes the theme CLI's no-op `check` command; it now runs Astro's checker and builder directly.

## Local theme public export integrity

Added a regression test that walks every public export declared by `packages/pure/package.json` and verifies its target exists in the checked-in source tree. This catches stale export-map entries during the local fork cleanup without removing or changing any public import paths.


## MDX component registry regression coverage

Added tests connecting the global MDX component registry to the local theme's public component exports. The suite also exercises every friendly-syntax block family (callout, download, steps, collapse, card, spoiler, tabs, timeline) and verifies that each expands to a component registered by the content route. This protects content authoring behavior while component internals are simplified.


## Application shell vs. theme component overlap

The app intentionally owns its own Header, Footer, and ThemeProvider under `src/components/site`. These are not mechanical copies: the site header has custom branding/navigation, footer presentation and social-link behavior are site-specific, and the theme provider has app-specific toast and theme-color handling.

The local theme still exports its original `components/basic` entry points. Keep those public exports intact for compatibility; do not delete them merely because the WebDoc app does not import them. A regression test now protects both sides of this boundary: app layouts must use the site-owned shell, while the theme's legacy basic exports remain available.

The same caution applies to `components/pages`: WebDoc has customized versions of ArticleBottom, Copyright, PostPreview, and TOC. They should not be replaced by upstream equivalents without explicit behavioral comparison (slug routing, shared-tag navigation, localized labels, footnotes, and custom TOC interaction).
