# llms.txt / llms-full.txt Roadmap

Plan for making `/llms.txt` and `/llms-full.txt` easier to generate and richer in content. It builds on the current implementation in `src/service/llms.ts`, which assembles both files from `siteMetaData`, `skills`, `socialLinks`, and the blog, project and work-experience services.

## 0. Current state and the core problem

| Area | What the generator uses today | Limitation |
| --- | --- | --- |
| Blog | frontmatter (`title`, `description`, `date`, `updatedDate`, `categories`, `tags`, `keywords`) and `readingTime` | The body is a compiled MDX component, so no post text can be included. |
| Projects | `title`, `description`, `category`, `details[]`, `links[]`, `mainLink` | `details` is free-form key/value, so there is no typed tech stack or outcomes. `description` is shared with the UI. |
| Work experience | `role`, `title`, `timeRange`, `companyUrl`, optional `summary` | "Current role" is detected with a `/present/` regex on a display string. Jobs without `summary` are silently dropped. |
| Skills | `title`, `tagline`, `details`, `impact`, `appliedIn` | `value` is a UI meter number. `appliedIn` is free text, so it is not validated. |
| Site | `siteMetaData.profile` | Section order, limits and the "Optional" links are hard-coded in the generator. |
| Paintings | not used | It is undecided whether they are intentionally excluded. |

The root cause is that the content is mostly **display-oriented**. It is either compiled MDX or UI-tuned strings. The fix is to add **plain-text, typed, LLM-oriented fields** next to the display ones. Every new field below should be optional first, then promoted to required once the content is backfilled. The generator already throws on missing values, which will help enforce that.

Conventions used in this doc:

- "Generator" means `src/service/llms.ts`.
- Types go in `src/types.ts`.
- New fields are optional unless marked **required**.

---

## 1. Cross-cutting foundation (do first)

### 1.1 Shared `LlmsMeta` type

Add a mixin that every content type extends, so the generator can handle all modules uniformly.

```ts
// src/types.ts
export interface LlmsMeta {
  /** 1-2 sentence plain-text summary written for retrieval (not SEO copy). */
  llmsSummary?: string;
  /** Leave this item out of llms.txt / llms-full.txt entirely. */
  llmsExclude?: boolean;
  /** Higher = listed earlier / kept in the compact file. Default 0. */
  llmsPriority?: number;
}
```

Extend `Frontmatter`, `Project`, `WorkExperience`, `Skill` and `Painting` with it.

Generator changes:

- A single `selectForLlms(items)` helper filters out `llmsExclude`, sorts by `llmsPriority` descending (then the existing order), and is used by every section.
- A single `summaryOf(item)` helper returns `llmsSummary ?? description`. This is the fallback chain for every section.

### 1.2 Central `llms` config block

Move hard-coded decisions into `siteMetaData.ts`:

```ts
llms: {
  sectionOrder: ['about', 'skills', 'experience', 'projects', 'blog', 'faq', 'contact', 'optional'],
  compact: { maxPosts: 15, maxProjects: 6 },
  full:    { postBodyWordLimit: 400 /* 0 = metadata only, Infinity = whole post */ },
  language: 'en',
  author: 'Gautam Naik',
  availability: 'Open to AI/ML engineering roles and consulting',
  externalLinks: [
    { label: 'Snips & Tips', url: 'https://gautamnaik1994.gitbook.io/snippets', description: 'Quick code snippets, engineering notes, and practical tips.' },
    // Streamlit, Stack Overflow, etc. would move here too
  ],
}
```

Then `buildLlmsTxt` becomes a loop over `sectionOrder` that dispatches to section builders. This replaces the hard-coded array and the Gitbook URL in `optionalSection`.

### 1.3 Build-time validation (extend the existing "throw on missing")

Add a `validateLlms(output)` step that runs in the route handler at build time:

- Warn when the estimated size is over ~10k tokens for `llms.txt` (use `chars / 4` as an estimate).
- Check that every absolute internal URL maps to a known route (blog slugs, category slugs, `/projects`, and so on).
- Fail on duplicate slugs and on empty sections.
- Check that every `relatedPosts` / `relatedProjects` slug resolves (see the sections below).

---

## 2. Blog posts (highest value)

### 2.1 Plain-text body export

**Goal:** include real post text in `llms-full.txt` and serve per-post markdown.

1. Write `src/utils/remarkPlainText.mjs`. It walks the mdast and produces clean markdown or plain text. Drop `mdxjsEsm` (imports and exports), `mdxJsxFlowElement` and `mdxJsxTextElement` (except for known components such as `Mermaid`, which become a one-line placeholder), and images (keep the alt text). Keep headings, paragraphs, lists, code blocks and tables.
2. Register it in `next.config.mjs` after the existing frontmatter and TOC plugins. Export it the same way `readingTime` is exported:

   ```js
   export const plainText = "...";
   ```

3. Extend `service/blog.ts` so `getPosts()` (or a new `getPostsWithText()`) returns `plainText`. Keep the lightweight loader unchanged so listing pages do not pay for it.
4. The generator then applies `full.postBodyWordLimit` and truncates at a paragraph boundary (never mid-sentence or mid-code-block).

Caveats:

- Code blocks make bodies large, so add `postBodyIncludeCode: boolean` to the config.
- Mermaid is rewritten to `<Mermaid chart="..." />` by `remarkMermaid`. Decide whether to emit the diagram source as a fenced `mermaid` block (useful to an LLM) or drop it. Run the plain-text plugin **before** `remarkMermaid`, or read the `chart` prop.
- `rehype-mdx-import-media` turns image paths into imports. The plain-text plugin should run on the mdast, before that, so it sees the original paths.

### 2.2 New frontmatter fields

| Field | Type | Purpose |
| --- | --- | --- |
| `llmsSummary` | `string` | 1–2 sentences written for retrieval. `description` is SEO-tuned and often vague. |
| `keyTakeaways` | `string[]` | 3–6 bullets. Cheap to write, very useful for models. |
| `llmsExclude` | `boolean` | Fixes the "`publish` is never read" gap for LLM output without changing site behaviour. |
| `series` | `{ name: string; order: number } \| null` | Groups multi-part posts. |
| `relatedPosts` | `string[] \| null` (folder slugs) | "Read next" links and cross-references. |
| `relatedProjects` | `string[] \| null` (project filename stems) | Ties a post to the project it describes. |
| `difficulty` | `'beginner' \| 'intermediate' \| 'advanced'` | Helps a model choose a post for the audience. |
| `prerequisites` | `string[] \| null` | Concepts the reader is assumed to know. |
| `canonicalUrl` | `string \| null` | Only for cross-posted articles. |

The blog backfill is stricter than the roadmap's optional-first convention: every indexed post contains all nine keys. Use YAML `null` when a nullable field does not apply. `relatedPosts` uses indexed `src/content/blog/<folder>` names, while `relatedProjects` uses the matching `src/content/projects/*.md` filename without `.md`.

This metadata-only phase does not change `llms.txt` output. The generator must consume these fields in a later implementation step.

Also add an `outline` that is derived, not authored. The `toc` export already exists, so list the H2 headings per post in `llms-full.txt`:

```
Outline: Problem → Architecture → Routing logic → Evaluation → Lessons
```

### 2.3 Per-post markdown route

The llms.txt convention is to link to clean markdown, not HTML.

- Add `src/app/blog/[slug]/llms.txt/route.ts` (or `/blog/[slug].md`). Check the Next.js docs in `node_modules/next/dist/docs/` first for dynamic route handlers with file extensions in this version.
- It must use `generateStaticParams` with `blogSlugs()` so it is fully static. This matters because `src/content` is not available at request time.
- Output: title, URL, dates, categories, `keyTakeaways`, then `plainText`.
- Then `llms.txt` can link `[Post title](/blog/<slug>/llms.txt)` instead of the HTML page, or link both.
- Add `<link rel="alternate" type="text/markdown" href="...">` in the post metadata so crawlers can discover it.

### 2.4 Draft handling

`publish` is typed but ignored for blog posts. Do not fix that implicitly. Decide on one of these:

- Keep ignoring it, and use `llmsExclude` for LLM output only; or
- Make `getPosts` honour `publish` (a site-wide behaviour change that also affects sitemap and routes).

At minimum, make the generator filter on `publish !== false && !llmsExclude`, so drafts never leak to LLM output even if they leak to the site.

---

## 3. Projects

New fields on the project frontmatter and `Project`:

| Field | Type | Purpose |
| --- | --- | --- |
| `llmsSummary` | `string` | One line, plain text. `description` is shared with the UI. |
| `techStack` | `string[]` | Typed list instead of a "Tech" row hidden in `details`. |
| `role` | `string` | For example "Sole developer" or "Tech lead". |
| `status` | `'active' \| 'maintained' \| 'archived'` | |
| `startDate` / `endDate` | ISO date | Same format that `date()` already validates. |
| `outcomes` | `string[]` | Measurable results, for example "−40% latency". |
| `relatedPosts` | `string[]` (slugs) | Cross-reference to blog posts. |
| `repoUrl` / `liveUrl` | `string` | Split these out of the generic `links[]` so they have unambiguous meaning. |

Other changes:

- Clarify `externalProject` against `mainLink`. `projectUrl()` treats internal and external links the same. If `externalProject` is false, the link should be the site's own page for the project.
- In the generator, render `techStack` as `- **Tech:** a, b, c` and `outcomes` as bullets. Keep `details` as the fallback.
- The `homepage` flag currently selects the compact file's projects. Let `llmsPriority` override it, so compact selection is independent of homepage layout.

---

## 4. Work experience

| Field | Type | Purpose |
| --- | --- | --- |
| `startDate` | ISO `YYYY-MM` or `YYYY-MM-DD` | **required** (replaces parsing `timeRange`). |
| `endDate` | ISO or omitted | Omitted means current. Replaces the `/\bpresent\b/` regex in `header()`. |
| `summary` | `string` | Promote to **required**. Right now jobs without it are silently dropped by `hasLlmsSummary`. |
| `highlights` | `string[]` | 3–5 achievement bullets for `llms-full.txt`. |
| `technologies` | `string[]` | |
| `location` / `employmentType` | `string` | For example "Remote" or "Full-time". |

Generator changes:

- Keep `timeRange` for display. Generate the LLM version from dates (`Jan 2023 – Present`), so the two cannot drift.
- Compact file: `summary` only. Full file: summary, then highlights and technologies.
- Replace the silent filter with an explicit rule: a job is excluded only if `llmsExclude` is true. A missing summary is a build error.

---

## 5. Skills

| Field | Type | Purpose |
| --- | --- | --- |
| `yearsOfExperience` | `number` | Semantic value. `value` is only a UI meter. |
| `proficiency` | `'working' \| 'proficient' \| 'expert'` | Plain-language level for output. |
| `relatedProjects` / `relatedPosts` | `string[]` (slugs) | Replaces free-text `appliedIn` labels with validated references. Keep `appliedIn` for display, or derive it from the slugs. |
| `llmsSummary` | `string` | Optional replacement for `tagline` in output. |

Optional refactor: split the UI-only fields (`accent`, `value`, `content`) from the content fields (`tagline`, `details`, `impact`), for example into `SkillDisplay` and `SkillContent`. This is not needed for llms.txt, but it makes it obvious which fields are safe to use in generated text.

---

## 6. Site-level static data

- **`AboutMe` as plain text.** `aboutSection` builds prose from `profile.*` fields while `AboutMe.mdx` holds a separate display version. Run the same plain-text plugin on `AboutMe.mdx` and use it for the full file, so the two stop drifting. Keep the `profile` fields for the compact bullets.
- **FAQ block.** Add `staticData/faq.ts` with `{ question, answer }[]` and a new `faq` section. Questions like "What is his primary stack?", "Is he open to new roles?" and "Where is he based?" answer retrieval queries directly. Optionally reuse the same data for `FAQPage` JSON-LD on the site.
- **Metadata:** add `lastUpdated` (derived at build time from the newest `updatedDate` across content), `language` and `author`, and render them in the header.
- **`now` / `availability` line.** A single sentence that is cheap to keep current.
- **Social links:** `socialUrl()` looks up by key string (`'Linkedin'`, `'Streamlit'`). Add a typed key union, or an `id` field to `SocialLink`, so a typo fails type-checking instead of build time.

---

## 7. Paintings

Decide explicitly:

- **Exclude:** add `llmsExclude: true` handling and omit the section (current behaviour, but make it a documented choice).
- **Include:** add `alt`, `medium` and `year` to `Painting`, and render a short "Art" section. Models cannot see images, so the `description` and `alt` are the only usable content.

---

## 8. Output format improvements

- **Spec conformance.** Per llmstxt.org: an H1, a blockquote summary, optional prose, then H2 sections that contain link lists (`- [name](url): notes`). The H2 "Optional" section is the spec's way of marking skippable content. Keep it that way, and add a snapshot check that the structure stays valid.
- **Stable ordering and deterministic output.** The output should be byte-identical across builds when the content has not changed. Sort explicitly, and avoid anything time-dependent except `lastUpdated`.
- **Split files** if `llms-full.txt` grows too large for one model context:
  - `/llms-blog.txt`, `/llms-projects.txt`, `/llms-experience.txt`
  - `llms-full.txt` becomes an index plus the concatenation.
  - Build each from the same section functions, so there is no new logic.
- **Caching headers.** Add `ETag` (hash of the body) and a `Last-Modified` from `lastUpdated`. `llmsResponse` already sets `Cache-Control`. Consider `s-maxage` plus `stale-while-revalidate` for the Vercel CDN.
- **`robots.txt`.** Add an explicit comment or allow rule for the llms files and for known AI crawlers (GPTBot, ClaudeBot, PerplexityBot, Google-Extended), according to your policy. Also decide whether you want an `X-Robots-Tag` on the llms routes.
- **JSON companion (optional).** A `/llms.json` (or `/profile.json`) with the same data in a structured form. The data is already typed, so this is almost free, and it suits agents that want structured data instead of markdown.
- **Link rel discovery.** Add `<link rel="alternate" type="text/plain" href="/llms.txt" title="LLM-readable site summary">` in the root layout metadata (`alternates.types`).

---

## 9. Testing and tooling (there is no test suite today)

- Add one small script, `scripts/check-llms.ts`, run after `pnpm build` (or from a route test), that fetches the built output and checks:
  - the H1 and blockquote exist, and sections appear in `sectionOrder` order;
  - there are no `undefined` / `null` / `[object Object]` strings;
  - all links are absolute and well-formed, and internal links match known routes;
  - the size is within budget.
- Wire it as `pnpm verify-llms`.
- Add a golden-file snapshot of the compact output and review diffs during PRs. This is the cheapest regression guard for a text generator.
- Document the authoring rules (below) in `CLAUDE.md` once the fields exist, so future content follows them.

---

## 10. Content authoring guidelines

- Write `llmsSummary` as a standalone sentence: what it is, the key technology, and the result. Do not use pronouns that rely on the title ("This post…").
- Prefer concrete numbers and named technologies over adjectives.
- Keep one fact per bullet in `keyTakeaways`, `highlights` and `outcomes`.
- Use ISO dates everywhere. Keep display formatting in the UI layer.
- Avoid markdown or HTML inside summary fields. They are inserted into list lines and normalised to a single line by `text()`.

---

## 11. Suggested implementation order

| Step | Work | Unlocks |
| --- | --- | --- |
| 1 | `LlmsMeta` type, `selectForLlms` / `summaryOf` helpers, `llms` config block (§1) | Uniform generator, no hard-coded section order. |
| 2 | `remarkPlainText` plugin and `plainText` export for blog and `AboutMe` (§2.1, §6) | Full-content output, per-post markdown. |
| 3 | `llmsSummary`, `llmsExclude`, `keyTakeaways` on blog and projects; backfill existing content (§2.2, §3) | Higher-quality summaries. |
| 4 | Structured dates, `highlights` and `technologies` on work experience (§4) | Removes the regex and silent drop. |
| 5 | Per-post markdown route and alternate links (§2.3, §8) | Spec-style links to clean markdown. |
| 6 | Validation and `verify-llms` script, snapshot (§1.3, §9) | Guards against regressions. |
| 7 | Skills and project cross-references, FAQ, JSON companion, split files (§3–§8) | Polish and scale. |

Each step should end with `pnpm verify-types` and `pnpm build` (Node from `.nvmrc`), since MDX and `generateStaticParams` errors only surface in the build.

## 12. Risks and things to watch

- **Build time and memory.** Importing every post body for `plainText` in the generator loads all post modules. The listing pages should keep using the light loader. Measure `pnpm build` before and after.
- **Request-time access.** Do not read `src/content` with `fs` in any new route. Use the `contentIndex.ts` contexts and `generateStaticParams`.
- **Content drift.** Any field that duplicates display content (`llmsSummary` vs. `description`) can go stale. The `summaryOf` fallback and the validation step limit the damage.
- **Privacy.** Everything in these files is public and crawled. Do not include details, such as an email or location, that you do not want indexed (the email is currently included via `emailID`; confirm that is intended).
- **Next.js 16 conventions.** Route handler and file-extension routing details may differ from older versions. Read `node_modules/next/dist/docs/` before adding the new routes.
