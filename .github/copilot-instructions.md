# Copilot instructions

## Stack and commands

- This is a Next.js 16 App Router site using React 19, strict TypeScript, Sass
  modules, Markdown/MDX, Serwist, and Vercel deployment.
- Use Node.js 26 from `.nvmrc` and pnpm with `pnpm-lock.yaml`. Check `node -v`
  after any unexpectedly silent build; a valid build should produce a route
  summary and `.next/BUILD_ID`.
- Run commands from the repository root.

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

`pnpm build` uses webpack. The `analyze` script is the build with the Next.js
bundle analyzer enabled and writes reports under `.next/analyze/`. `pnpm dev`
clears `.next` before starting the webpack dev server. `format` formats
TypeScript/JavaScript under `src`; `format-md` formats Markdown and MDX.

There is no automated test runner or `test` script, so there is no single-test
command. Use type checking and a production build to validate changes. A build
is especially important after content or routing changes because it exercises
MD/MDX imports and `generateStaticParams`.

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
The repository's `.mcp.json` configures the `next-devtools` MCP server for
installed-docs lookup and dev-server inspection, plus Playwright MCP for
browser-based visual and interaction checks.

In route pages and `generateMetadata`, treat App Router `params` as a promise:
await it before reading dynamic segment values. Dynamic blog, category, and
pagination routes are prerendered with `generateStaticParams`; keep the returned
keys aligned with the bracketed segment names. These routes set
`dynamicParams = false`, so runtime-only slugs or pages cannot be rendered.

## Architecture

- `src/app/` is the route and metadata layer. `src/app/layout.tsx` owns the
  site-wide shell, font, global Sass, navigation/sidebar/footer, analytics, and
  decorative background components.
- Pages and layouts are Server Components unless they opt into interactivity.
  Keep filesystem-backed loading in server code and place state, effects,
  browser APIs, WebGL, and event handlers in narrowly scoped `'use client'`
  components.
- `src/content/` is the source of truth for portfolio data. `src/service/`
  discovers and imports that content at build time, `src/types.ts` defines the
  shared contracts, and route/page components render the typed results.
  `src/service/contentIndex.ts` owns the webpack `import.meta.webpackContext`
  calls; the service layer dynamically imports the indexed MD/MDX modules.
- Blog, project, painting, and work-experience entries do not have a central
  registry. Their services scan their content directories and dynamic-import
  the matching Markdown/MDX files and colocated assets. Do not switch these
  services to request-time `fs`/`readdir`: `src/content` is a build-time source
  and is not guaranteed to be deployed with server functions. Add a new content
  family by creating another context in `contentIndex.ts`, not by reading the
  filesystem in a route.
- `next.config.mjs` is the content build pipeline. It enables `.md` and `.mdx`,
  exports YAML frontmatter, calculates reading time and TOCs, generates heading
  slugs, highlights code, imports media, converts Mermaid fences, and composes
  the Serwist and bundle-analyzer wrappers. Preserve that wrapper composition
  and the plugin order when extending the config.
- `src/mdx-components.tsx` maps Markdown/MDX HTML and custom tags to the site's
  shared components. Register new MDX-only components there; do not add ad hoc
  imports to every article.
- `src/app/llms.txt/` and `src/app/llms-full.txt/` generate LLM-oriented site
  summaries through `src/service/llms.ts`, reusing the same typed content
  services as the rendered pages. These routes are force-static, and the
  builder validates required text, dates, arrays, and URLs, so malformed
  portfolio content can fail a production build.

## Content and route conventions

### Blog

- Each post is a directory at `src/content/blog/<slug>/index.mdx`, with its
  images and diagrams colocated in that directory. The directory name becomes
  the URL slug; `frontmatter.slug` does not control the route.
- `src/service/blog.ts` sorts posts by `date` descending and controls the page
  size (`postsPerPage`), category filtering, featured posts, and circular
  previous/next links. Treat `postsPerPage` as the single source of truth rather
  than repeating its value elsewhere. Current behavior includes every indexed
  blog directory: blog `publish` is typed but ignored, and future dates are not
  hidden. Keep drafts outside `src/content/blog/` unless the loader is changed.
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
- Colocated `.d2` files are source-only. The webpack rule treats them as raw text
  so they do not render; use an exported SVG/other image in the post.

### Projects, paintings, and work experience

- Project entries are `.md` files in `src/content/projects/`. They are filtered
  by `publish`, ordered by descending `order`, and grouped into the exact
  `AI & Machine Learning` and `Software Engineering` categories. Any `.md` file
  in the directory is discovered; the `project-` prefix is only a convention.
  Project detail slugs come from the filename with `project-` and `.md`
  removed, and the `/project/[slug]` route is prerendered from that service.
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
describe it. Blog metadata and sitemap entries are derived from the content
services, while core route links in `src/app/sitemap.ts` and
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
  `next.config.mjs`; `tablet`, `desktop`, `ipadPro`, and
  `ipadProLandscape` mixins can be used without a local import.
- Keep client components limited to interactive leaves. Data fetched by a
  Server Component and passed to a client boundary should remain serializable.
- MDX presentation is centralized in `src/components/MDComponents/` and the
  mappings in `src/mdx-components.tsx`; reuse those elements for article HTML,
  links, images, alerts, asides, and expandable sections.
- The homepage metaball header is hand-written WebGL in
  `src/components/HomePageComponents/Header/MetaBallsV2/`; changes to it require
  a real-browser visual check.

## Generated and deployment-sensitive files

- `src/app/sw.ts` is the Serwist service-worker source. The Next.js config emits
  `public/sw.js` and related files, which are generated and gitignored; do not
  edit the generated copies.
- Global security headers and image quality options are configured in
  `next.config.mjs`. Preserve the MDX, Serwist, and analyzer wrappers when
  extending it.
- `NEXT_PUBLIC_FACEBOOK_APP_ID` and `NEXT_PUBLIC_GTM_ID` are optional public
  environment variables used by the root layout. Do not put secrets in either.
- Vercel deployment behavior is configured in `vercel.json`. Public routes are
  statically generated, so content import or `generateStaticParams` errors are
  build-blocking.
