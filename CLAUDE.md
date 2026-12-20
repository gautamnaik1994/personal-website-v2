# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Personal portfolio/blog site (Next.js 16 App Router, React 19, TypeScript, SCSS modules, MDX). Package manager is **pnpm**. There is no test suite: validate with `pnpm verify-types` and `pnpm build`. The build is the real check after content changes, since MDX imports and `generateStaticParams` errors only surface there.

**Node:** use the version in `.nvmrc` (26, matching Vercel; `nvm use`). `next build` exits 0 *silently* after the compile stage on unsupported Node versions (e.g. 23.x), producing no `BUILD_ID` — if a build "succeeds" without the route summary, check `node -v` first.

**Next.js docs:** `AGENTS.md` (auto-maintained by `next dev`) warns that this Next.js version has breaking changes vs. older conventions. Consult `node_modules/next/dist/docs/` before changing routing/config APIs, and heed upgrade reminders printed by `next dev`/`next build`. Don't strip the generated blocks from `AGENTS.md`; `next dev` re-adds them. `.mcp.json` configures the `next-devtools` MCP server (Next.js docs lookup and dev-server/browser inspection).

## Commands

- `pnpm dev` — wipes `.next`, then runs `next dev --webpack`. (The script's `NODE_OPTIONS='--inspect'` only applies to the `rm`, so the inspector is not actually enabled for `next dev`.) Webpack is used deliberately (not Turbopack); the `build` script also passes `--webpack`.
- `pnpm build` / `pnpm start` — production build / serve. `pnpm analyze` runs the build with the bundle analyzer; reports land in `.next/analyze/` (`client.html` is the browser bundle).
- `pnpm lint` — ESLint 10 (flat config, `eslint.config.mjs`). **Currently broken:** the repo is on TypeScript 7 and `typescript-eslint` (pulled in by `eslint-config-next`) throws "does not support TS 7.0" while loading the config, so lint never runs. Fixing it means running typescript-eslint against the TS 6 API (see the link in the error) or waiting for TS ≥7.1 support — don't "fix" it by downgrading ESLint, which was not the cause.
- `pnpm verify-types` — `tsc --noEmit` (TS 7 native compiler; works). This is the only static check that currently runs.
- `pnpm format` — Prettier on `src/**/*.{ts,tsx,js}`; `pnpm format-md` — Prettier on `src/**/*.{md,mdx}`.

Env vars (see `.env.template`): `NEXT_PUBLIC_FACEBOOK_APP_ID`, `NEXT_PUBLIC_GTM_ID`.

## Architecture

**Content is file-based and compiled as MDX/MD modules, not read as raw text.** `next.config.mjs` wires `@next/mdx` with remark/rehype plugins (frontmatter exported as `frontmatter`, reading time as `readingTime`, TOC as `toc`, mermaid, `rehype-pretty-code` with catppuccin-mocha, heading slugs prefixed `c-h-`, `rehype-mdx-import-media` so relative image paths in MDX become imports). `pageExtensions` includes `md`/`mdx`.

`src/content/` holds all content; `src/service/*.ts` are the data-access layer that server components call. They get the file list from `service/contentIndex.ts` (webpack `import.meta.webpackContext`, resolved at build time) and then dynamically `import()` each file to get `frontmatter` and the compiled component. **Don't use `fs`/`readdir` on `src/content` in code that runs at request time**: `src/content` is not deployed with the server functions, so any request-time render (e.g. a param not returned by `generateStaticParams`) would fail to find it. A new content folder needs its own context in `contentIndex.ts`:

- `content/blog/<slug>/index.mdx` (+ co-located images and `.d2` diagram sources) → `service/blog.ts`. `.d2` files are source-only: `next.config.mjs` has a no-op webpack rule for them, so they are never rendered by the build — embed the exported image instead. Frontmatter requires `bannerImage` (a file in the same folder, imported for its image data), `categories`, `date`, `featuredPost`. **`publish` is typed but never read for blog posts** — every folder in `content/blog/` is listed, statically generated (`generateStaticParams` in `blog/[slug]/page.tsx` maps `blogSlugs()` from `contentIndex.ts`), and put in the sitemap regardless of `publish: false`. The folder name is the URL slug; `frontmatter.slug` does not control the route. To hold back a draft, keep it out of `content/blog/` (or add the filter to `getPosts`). Posts are sorted by `date` descending (a future `date` is not hidden either). Categories are a closed set defined in `service/blog.ts` (`categories`, `slugToCategoryMap`, `categoryToSlugMap`); frontmatter labels must match exactly, and adding a category means updating all three. `postsPerPage` in `service/blog.ts` drives the paginated routes.
- `content/projects/project-*.md` → `service/projects.ts` (any `.md` in the folder is picked up; `project-` is only a naming convention). Filtered by `publish`, sorted by `order` descending; `homepage` flag marks featured ones; `image` is a file in the same folder.
- `content/workExperience/*.md` → `service/workex.ts` (no `publish` filter; sorted by `order` descending); `content/paintings/*.md` → `service/paintings.ts` (filtered by `publish`, sorted by `order` ascending).
- `content/staticData/` — site metadata, skills, social links, and `AboutMe.mdx`. `siteMetaData.ts` is the source for the canonical site URL, title and shared SEO values; use it instead of hard-coding site identity.

Shared types for these live in `src/types.ts`.

**Mermaid diagrams:** write ` ```mermaid ` fences in blog MDX. `src/utils/remarkMermaid.mjs` (registered in `next.config.mjs`) rewrites each fence to `<Mermaid chart="..." />` at build time; `Mermaid` is supplied via `src/mdx-components.tsx` and implemented in `src/components/MDComponents/Mermaid/index.tsx`, a client component that lazy-loads `mermaid` (v13 beta, pinned) when scrolled into view. It uses `mermaid/slim` + `@mermaid-js/diagram-flowchart` for a small bundle, so **only flowcharts are supported** (other diagram types fail to render). The global theme (`theme: 'base'` + site palette) lives in `mermaidConfig` at the top of that file; a diagram can override it with a `%%{init: ...}%%` line.

**Routing** (`src/app`): home (`page.tsx`), `blog` (list, `blog/page/[pageNumber]`, `blog/category/[category]` with its own pagination, `blog/[slug]`), `projects`, `paintings`, plus `sitemap.ts`, `manifest.ts`, `robots.txt`, and `llms.txt` / `llms-full.txt` route handlers (built by `service/llms.ts` from the same content services). `params` is a Promise — await it. A new top-level route also needs its nav entry, metadata, sitemap entry and manifest shortcut, which are explicit (only blog-derived entries are generated). The blog post page renders the MDX component with a TOC, next/prev links (wrapping around), and JSON-LD. In `service/blog.ts`, `getPostBySlug_v2` is the full loader (content, TOC, next/prev; used by the post page and its layout) while `getPostBySlug` is the lightweight frontmatter + banner loader used only by `generateMetadata`.

**Components** are in `src/components/<Name>/index.tsx` with a sibling `index.module.scss`. `MDComponents` provides the element overrides used when rendering MDX; register new MDX-usable components in `src/mdx-components.tsx` rather than importing them per article. Keep `'use client'` to small interactive leaves. Home page sections are under `components/HomePageComponents`; the header background (`Header/MetaBallsV2`) is a hand-written WebGL metaballs animation (`WebGLMetaBalls.ts`, no 3D library), so changes there need checking in a real browser.

**Styling:** SCSS modules. `next.config.mjs` auto-injects `src/styles/_mixins.scss` (`@use ... as *`) into every SCSS file, so mixins (`tablet`, `desktop`, `ipadPro`, `ipadProLandscape`) are available without importing. Global styles and the CSS-variable palette are in `src/styles/globals.scss` — reuse those variables rather than adding local colors. Hyphenated module classes use bracket access (`styles['category-link']`).

**PWA:** `@serwist/next` builds `src/app/sw.ts` to `public/sw.js` (generated; `/sw.js` is served with no-cache headers). The config also sets security headers including a permissive CSP.

**Path alias:** `@/*` → `src/*`.

**Deploy:** Vercel; `vercel.json` uses an `ignoreCommand` that skips builds for every branch except `main`/`production`, so Renovate and other PR branches get no preview deployment. (`git.deploymentEnabled` keys are branch names, not environments, so a `"preview": false` entry there has no effect.)
