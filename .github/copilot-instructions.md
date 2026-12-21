# Copilot instructions

## Stack and commands

- This personal portfolio and technical blog uses the Next.js 16 App Router,
  React 19, strict TypeScript, Sass modules, Markdown/MDX, Serwist, and Vercel.
- Run commands from the repository root with Node.js 26 (`nvm use`, per
  [`.nvmrc`](../.nvmrc)) and pnpm with `pnpm-lock.yaml`.

```bash
pnpm install --frozen-lockfile
pnpm dev
pnpm verify-types
pnpm build
pnpm start
pnpm analyze
pnpm format
pnpm format-md
```

`pnpm dev` clears `.next` before starting the dev server. Dev and production
builds use Turbopack; `pnpm analyze` runs its `next experimental-analyze`
command. `format` formats TypeScript/JavaScript under `src`; `format-md`
formats Markdown and MDX. If a build exits without a route summary or
`.next/BUILD_ID`, check `node -v` before treating it as successful.

No automated test suite is configured. Use `pnpm verify-types` (`tsc --noEmit`)
for static checks and `pnpm build` to exercise MD/MDX imports and
`generateStaticParams` after content or routing changes.

`pnpm lint` currently fails while loading `typescript-eslint` because this
repository uses TypeScript 7.0, which that toolchain does not support. The
intended fix is compatible TypeScript 7 support or the documented TypeScript 6
API compatibility path, not downgrading ESLint. `pnpm verify-types` works and is
the current static check.

## Required Next.js context

Read `AGENTS.md` and the relevant guide in `node_modules/next/dist/docs/`
before changing App Router, MDX, metadata, PWA, or framework configuration.
This installed Next.js version has breaking changes and is the source of truth
over older examples. Preserve the generated Next.js guidance blocks in
`AGENTS.md`, and follow upgrade reminders emitted by `next dev` or `next build`.
The workspace [`.mcp.json`](../.mcp.json) configures Next.js DevTools for
installed-docs lookup and dev-server inspection, and Playwright for browser
checks. In VS Code Copilot, use **MCP: List Servers** to check their status.
Both servers need `pnpm` on the Copilot process's `PATH`.

In pages, layouts, and `generateMetadata`, await App Router `params` before
reading dynamic segment values. Blog posts, categories, listing pagination,
and project details use `generateStaticParams` with `dynamicParams = false`.
Keep returned keys aligned with the bracketed segment names; params outside
the generated set cannot be rendered on demand.

## Architecture

- `src/app/` is the route and metadata layer. `src/app/layout.tsx` owns the
  site-wide shell, font, global Sass, navigation/sidebar/footer, analytics, and
  decorative background components.
- Load content in server code. Keep state, effects, browser APIs, WebGL, and
  event handlers in narrowly scoped `'use client'` components.
- `src/content/` is the source of truth for portfolio data. `src/service/`
  discovers and imports that content at build time, `src/types.ts` defines the
  shared contracts, and route/page components render the typed results.
  `src/service/contentIndex.ts` uses only the keys from Turbopack's
  `import.meta.glob`; the services dynamically import the compiled MD/MDX
  modules and colocated media.
- There is no central content registry. Add new content families via a glob in
  `contentIndex.ts`. Do not use `fs`/`readdir` at request time: `src/content`
  is a build-time source and is not guaranteed to ship with server functions.
- `next.config.mjs` is the content build pipeline. It enables `.md` and `.mdx`,
  exports YAML frontmatter, calculates reading time and TOCs, generates heading
  slugs, highlights code, imports media, and converts Mermaid fences. Preserve
  `withSerwist(withMDX(nextConfig))` and the plugin order. Turbopack requires
  package-name strings for MDX plugins, absolute paths for local plugins, and
  serializable options.
- `src/mdx-components.tsx` maps Markdown/MDX HTML and custom tags to the site's
  shared components. Register new MDX-only components there; do not add ad hoc
  imports to every article.
- `src/app/llms.txt/` and `src/app/llms-full.txt/` generate LLM-oriented site
  summaries through `src/service/llms.ts`, reusing the same typed content
  services as the rendered pages. Both routes are force-static and use
  `llmsSummary` from post and project frontmatter. Unresolved `relatedProjects`
  references in published posts fail the build of `/llms-full.txt`.

## Content and route conventions

### Blog

- Each post is a directory at `src/content/blog/<slug>/index.mdx`, with its
  images and diagrams colocated in that directory. The directory name becomes
  the URL slug; `frontmatter.slug` does not control the route.
- `getPosts` in `src/service/blog.ts` filters by `publish` and sorts newest
  first without hiding future dates. Unpublished posts are still indexed,
  imported, and enumerated by `generateStaticParams`; the page and layout
  call `notFound()` for them. Keep unfinished MDX or missing media out of the
  scanned directory. The same service controls category filtering, featured
  posts, circular previous/next links, and the shared `postsPerPage` value.
- Blog `bannerImage` must name a file in the same post directory. The services
  dynamically import the banner as a static Next.js image object.
- Category labels in frontmatter must exactly match the `Category` values in
  `src/service/blog.ts`. Adding or renaming a category requires updating the
  `categories`, `slugToCategoryMap`, and `categoryToSlugMap` definitions together.
- The MDX pipeline exports `frontmatter`, `readingTime`, and `toc`. The content
  contract is in `src/types.ts`; keep article frontmatter aligned with
  `Frontmatter`.
- `getPostBySlug` is the lightweight loader for metadata; `getPostBySlug_v2`
  includes the compiled content, TOC, reading time, and circular links used by
  the post page and layout.
- Mermaid code fences are rewritten by `src/utils/remarkMermaid.mjs` into the
  client-side `Mermaid` component. Use fenced `mermaid` blocks and keep the
  flowchart-only Mermaid bundle in mind when changing diagram support.
- Colocated `.d2` files are source-only. A Turbopack raw rule lets template
  imports tolerate them; embed an exported image to show the diagram.

### Projects, paintings, and work experience

- Project entries are `.md` files in `src/content/projects/`. They are filtered
  by `publish`, ordered by descending `order`, and grouped into the exact
  `AI & Machine Learning` and `Software Engineering` categories. Any `.md` file
  in the directory is discovered; the `project-` prefix is only a convention.
  `frontmatter.slug` determines `/projects/[slug]` and is what blog entries
  reference in `relatedProjects` (the project must be published).
- `homepage` selects projects for the homepage. Project `image` values refer to
  colocated files and are dynamically imported as Next.js image objects.
- Painting entries are `.md` files with colocated images, filtered by `publish`,
  and ordered by ascending `order`.
- Work-experience entries are `.md` files ordered by descending `order`.
- Preserve the existing frontmatter field names and shapes from `src/types.ts`
  and representative entries in each content directory.

### Cross-cutting route updates

Content additions in the scanned directories are generally discovered
automatically. A new public top-level route or discovery surface is not:
consider the `NAVIGATION` entry in `src/utils/constant.ts`, page metadata,
JSON-LD, sitemap entry, PWA manifest shortcut, and whether `llms.txt` should
describe it. Blog and project detail sitemap entries are derived from the
content services; core route links in `src/app/sitemap.ts` and
`src/app/manifest.ts` are explicit.

Pagination is coordinated across `src/service/blog.ts`, the two
`generateStaticParams` route families, `src/app/sitemap.ts`, and redirects in
`next.config.mjs`. Page 1 lives at the listing root; only pages 2..N are
generated under `/page/...`, and `/page/1` redirects to the root.

`src/content/staticData/siteMetaData.ts` is the source for the canonical site
URL, title, default description, and shared SEO values. Prefer it over repeated
hard-coded site identity values.

## UI and styling conventions

- Import repository modules through the `@/*` alias (`@/*` maps to `src/*`).
- Components use colocated `index.tsx` and `index.module.scss` files.
  Follow the existing bracket notation for hyphenated Sass module class names,
  for example `styles['category-link']`.
- Global design tokens and the dark color palette live in
  `src/styles/globals.scss`. Reuse the existing CSS variables instead of
  introducing component-local theme colors when an equivalent token exists.
- `src/styles/_mixins.scss` is injected into Sass modules by
  `next.config.mjs` via an absolute `@use` path; `tablet`, `desktop`, `ipadPro`,
  and `ipadProLandscape` work without local imports. Use `:global(.class)`
  for each global class, including nested ones; Turbopack does not support
  `:global { ... }` or `:global .class` in these modules.
- Keep client components limited to interactive leaves. Data fetched by a
  Server Component and passed to a client boundary should remain serializable.
- MDX presentation is centralized in `src/components/MDComponents/` and the
  mappings in `src/mdx-components.tsx`; reuse those elements for article HTML,
  links, images, alerts, asides, and expandable sections.
- The homepage metaball header is hand-written WebGL in
  `src/components/HomePageComponents/Header/MetaBallsV2/`; changes to it require
  a real-browser visual check. For accessibility changes, the
  [audit guide](../docs/accessibility-audit.md#test-method-and-scope) lists
  representative routes and desktop, mobile, and keyboard checks.

## Generated and deployment-sensitive files

- `src/app/serwist/[path]/route.ts` uses `@serwist/turbopack` and esbuild to
  bundle `src/app/sw.ts` and prerender `/serwist/sw.js`. `SerwistProvider` in
  the root layout registers that URL; the route allows root scope and
  `next.config.mjs` sets no-cache headers. Production precaching includes
  `public/`, so keep stale worker output such as `public/sw.js` out of it.
- Global security headers and image quality options are configured in
  `next.config.mjs`.
- `NEXT_PUBLIC_FACEBOOK_APP_ID` and `NEXT_PUBLIC_GTM_ID` are optional public
  environment variables used by the root layout. Do not put secrets in either.
- The `ignoreCommand` in `vercel.json` skips Vercel builds on branches other
  than `main` and `production`, including PR preview builds on feature branches.
