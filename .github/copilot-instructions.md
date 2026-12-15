# Copilot instructions

## Stack and commands

- This is a Next.js 16 App Router site using React 19, strict TypeScript, Sass
  modules, Markdown/MDX, Serwist, and Vercel deployment.
- Use Node.js 26 from `.nvmrc` and pnpm with `pnpm-lock.yaml`.
- Run commands from the repository root. Content services use repository-relative
  paths such as `src/content/blog`.

```bash
pnpm install --frozen-lockfile
pnpm dev
pnpm lint
pnpm verify-types
pnpm build
pnpm start
pnpm analyze
```

`pnpm build` uses webpack. The `analyze` script is the build with the Next.js
bundle analyzer enabled. `format` formats TypeScript/JavaScript under `src`;
`format-md` formats Markdown and MDX.

There is no automated test runner or `test` script. Use lint, type checking, and
a production build to validate changes. A build is especially important after
content changes because it exercises MD/MDX imports and static route generation.

## Required Next.js context

Read `AGENTS.md` and the relevant guide in `node_modules/next/dist/docs/`
before changing App Router, MDX, metadata, PWA, or framework configuration.
This installed Next.js version has breaking changes and is the source of truth
over older examples. Preserve the generated Next.js guidance blocks in
`AGENTS.md`, and follow upgrade reminders emitted by `next dev` or `next build`.

In route pages and `generateMetadata`, treat App Router `params` as a promise:
await it before reading dynamic segment values. Dynamic blog, category, and
pagination routes are prerendered with `generateStaticParams`; keep the returned
keys aligned with the bracketed segment names.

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
- Blog, project, painting, and work-experience entries do not have a central
  registry. Their services scan their content directories and dynamic-import
  the matching Markdown/MDX files and colocated assets.
- `next.config.mjs` is the content build pipeline. It enables `.md` and `.mdx`,
  exports YAML frontmatter, calculates reading time and TOCs, generates heading
  slugs, highlights code, imports media, converts Mermaid fences, and composes
  the Serwist and bundle-analyzer wrappers.
- `src/mdx-components.tsx` maps Markdown/MDX HTML and custom tags to the site's
  shared components. Register new MDX-only components there; do not add ad hoc
  imports to every article.

## Content and route conventions

### Blog

- Each post is a directory at `src/content/blog/<slug>/index.mdx`, with its
  images and diagrams colocated in that directory. The directory name becomes
  the URL slug; `frontmatter.slug` does not control the route.
- `src/service/blog.ts` sorts posts by `date` descending and controls the
  nine-post page size, category filtering, featured posts, and circular
  previous/next links. Current behavior includes every blog directory; only the
  project and painting loaders filter `publish`.
- Blog `bannerImage` must name a file in the same post directory. The services
  dynamically import the banner as a static Next.js image object.
- Category labels in frontmatter must exactly match the `Category` values in
  `src/service/blog.ts`. Adding or renaming a category requires updating the
  `categories`, `slugToCategoryMap`, and `categoryToSlugMap` definitions together.
- The MDX pipeline exports `frontmatter`, `readingTime`, and `toc`. The content
  contract is in `src/types.ts`; keep article frontmatter aligned with
  `Frontmatter`.
- Mermaid code fences are rewritten by `src/utils/remarkMermaid.mjs` into the
  client-side `Mermaid` component. Use fenced `mermaid` blocks and keep the
  flowchart-only Mermaid bundle in mind when changing diagram support.

### Projects, paintings, and work experience

- Project entries are `.md` files in `src/content/projects/`. They are filtered
  by `publish`, ordered by descending `order`, and grouped into the exact
  `AI & Machine Learning` and `Software Engineering` categories.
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
consider its navigation entry, page metadata, JSON-LD, sitemap, and PWA manifest
shortcut. Blog metadata and sitemap entries are derived from the content
services, while core route links in `src/app/sitemap.ts` and
`src/app/manifest.ts` are explicit.

`src/content/staticData/siteMetaData.tsx` is the source for the canonical site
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

## Generated and deployment-sensitive files

- `src/app/sw.ts` is the Serwist service-worker source. The Next.js config emits
  `public/sw.js` and related files, which are generated and gitignored; do not
  edit the generated copies.
- Global security headers and image quality options are configured in
  `next.config.mjs`. Preserve the MDX, Serwist, and analyzer wrappers when
  extending it.
- Vercel deployment behavior is configured in `vercel.json`. Public routes are
  statically generated, so content import or `generateStaticParams` errors are
  build-blocking.
