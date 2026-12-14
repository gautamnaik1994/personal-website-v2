<div align="center">
  <img src="./public/img/logo.svg" alt="Gautam Naik logo" width="96" />

# Gautam Naik

**Personal portfolio and technical blog for software engineering, data
science, and AI/ML work.**

[Visit the website](https://www.gautamnaik.com) ·
[Projects](https://www.gautamnaik.com/projects) ·
[Blog](https://www.gautamnaik.com/blog) ·
[LinkedIn](https://www.linkedin.com/in/gautamnaik1994/)

![Next.js](https://img.shields.io/badge/Next.js-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![MDX](https://img.shields.io/badge/MDX-1B1F24?style=flat-square&logo=mdx&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-5A0FC8?style=flat-square&logo=pwa&logoColor=white)

</div>

This repository powers my online portfolio. It brings together selected
projects, technical writing, professional experience, skills, and creative
work in one place, with a focus on explaining the engineering and AI/ML work
behind each outcome.

> [!NOTE]
> **AI-generated README:** This file was generated with AI assistance from the
> repository's source and configuration. The source code and live website are
> the authoritative references for current details.

## What is included

| Area | Details |
| --- | --- |
| Portfolio | Professional profile, experience, skills, career timeline, featured work, and contact information |
| Projects | AI/ML and software engineering projects with descriptions, technologies, and external links |
| Technical blog | Case studies and articles on machine learning, data science, deep learning, software engineering, and Vim |
| Digital artwork | A gallery of published digital paintings |
| Content discovery | Category pages, pagination, related reading, generated tables of contents, and featured posts |
| Rich publishing | MDX, syntax-highlighted code, Mermaid diagrams, local media, zoomable images, alerts, and expandable content |
| Progressive web app | Web app manifest, service worker, precaching, offline support, and installable icons |
| SEO and sharing | Route metadata, Open Graph, Twitter cards, JSON-LD, robots configuration, and a generated sitemap |

## Site highlights

- Built with the Next.js App Router and statically generated content routes.
- Uses a responsive dark theme, blueprint-inspired visuals, Sass modules, and
  accessible reduced-motion behavior.
- Includes an interactive WebGL Metaball header with pointer interaction.
- Loads projects, work history, paintings, and blog posts from Markdown or MDX
  alongside their media.
- Generates blog reading time, heading IDs, table-of-contents navigation, and
  previous/next post links at build time.
- Separates content loading into type-safe services and keeps client-only
  behavior behind client component boundaries.

## Technology

| Layer | Stack |
| --- | --- |
| Framework | Next.js 16, React 19, App Router |
| Language | Strict TypeScript |
| Styling | Sass modules, global design tokens, responsive mixins |
| Content | MDX, Markdown, Remark, Rehype, local static assets |
| Blog enhancements | Shiki code highlighting, Mermaid diagrams, reading time, generated TOC |
| PWA | Serwist service worker and web app manifest |
| Discovery | Next.js metadata, JSON-LD, sitemap, robots, Open Graph |
| Observability | Vercel Speed Insights and optional Google Tag Manager |
| Hosting | Vercel |

## Project structure

```text
src/
├── app/                    # Routes, layouts, metadata, sitemap, and PWA worker
├── components/             # Reusable UI and page-specific components
├── content/
│   ├── blog/               # One folder per MDX blog route, with colocated media
│   ├── projects/           # Markdown project entries and images
│   ├── paintings/          # Digital artwork entries and images
│   ├── workExperience/     # Work-history entries
│   └── staticData/         # Site metadata, skills, social links, and profile
├── service/                # Typed content loaders and ordering rules
├── styles/                 # Global Sass, design tokens, and mixinss
├── mdx-components.tsx      # Shared MDX component mappings
└── types.ts                # Content contracts
public/                     # Icons, fonts, images, and static assets
```

Blog folder names become URL slugs, so articles require no central route list.
Project, painting, and work-experience entries are discovered from their
content directories at build time.

## Local development

Use Node.js 26 from [`.nvmrc`](./.nvmrc) and pnpm. The short setup is:

```bash
pnpm install --frozen-lockfile
pnpm dev
```

Then open `http://localhost:3000`. On POSIX shells, `pnpm dev` is the available
convenience script.

Before publishing changes, run:

```bash
pnpm lint
pnpm verify-types
pnpm build
```

## Contact

- [Website](https://www.gautamnaik.com)
- [GitHub](https://github.com/gautamnaik1994)
- [LinkedIn](https://www.linkedin.com/in/gautamnaik1994/)
- [Stack Overflow](https://stackoverflow.com/users/2376317/gautam-naik?tab=profile)
- [Streamlit](https://share.streamlit.io/user/gautamnaik1994)
- [Email](mailto:gautamnaik1994@gmail.com)
