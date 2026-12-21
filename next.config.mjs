import createMDX from '@next/mdx';
import { fileURLToPath } from 'node:url';
import { withSerwist } from '@serwist/turbopack';

const mixinsPath = fileURLToPath(
  new URL('./src/styles/_mixins.scss', import.meta.url)
);

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Configure pageExtensions to support MDX
  pageExtensions: ['js', 'jsx', 'mdx', 'ts', 'tsx', 'md'],
  sassOptions: {
    // Injected into every SCSS file. Absolute path: Turbopack's Sass worker
    // resolves neither root-relative `@use` paths nor relative includePaths.
    additionalData: `@use "${mixinsPath}" as *;`,
  },
  images: {
    qualities: [100, 75],
    minimumCacheTTL: 60 * 60 * 24 * 10, // 10 days
    remotePatterns: [
      // {
      //   protocol: 'https',
      //   hostname: 'stackoverflow.com',
      //   pathname: '/users/flair/**',
      // },
    ],
  },
  turbopack: {
    rules: {
      // .d2 diagram sources sit next to blog images and can be matched by the
      // template `import()`s in service/blog.ts; load them as inert strings.
      '*.d2': { type: 'raw' },
    },
  },
  async headers() {
    return [
      // {
      //   source: '/:file(llms\\.txt|llms-full\\.txt)',
      //   headers: [
      //     {
      //       key: 'Content-Type',
      //       value: 'text/plain; charset=utf-8',
      //     },
      //     {
      //       key: 'Cache-Control',
      //       value: 'public, max-age=3600, must-revalidate',
      //     },
      //     {
      //       key: 'Access-Control-Allow-Origin',
      //       value: '*',
      //     },
      //     {
      //       key: 'X-Robots-Tag',
      //       value: 'noindex',
      //     },
      //     {
      //       key: 'X-Content-Type-Options',
      //       value: 'nosniff',
      //     },
      //   ],
      // },
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },

          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self' *",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' *",
              "worker-src 'self' blob:",
              "style-src 'self' 'unsafe-inline' *",
              "img-src 'self' data: blob: *",
              "font-src 'self' data: *",
              "connect-src 'self' *",
              "media-src 'self' *",
            ].join('; '),
          },
        ],
      },
      {
        // Service worker served by src/app/serwist/[path]/route.ts
        source: '/serwist/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'no-cache, no-store, must-revalidate',
          },
        ],
      },
    ];
  },
  // Page 1 of a paginated listing is the listing root. Redirecting here
  // returns a real 308 before routing, so the [pageNumber] pages only need to
  // prebuild pages 2..N (and dynamicParams = false 404s everything else).
  async redirects() {
    return [
      {
        source: '/blog/page/1',
        destination: '/blog',
        permanent: true,
      },
      {
        source: '/blog/category/:category/page/1',
        destination: '/blog/category/:category',
        permanent: true,
      },
    ];
  },
};

/** @type {import('rehype-pretty-code').Options} */
const rehypePrettyCodeOptions = {
  theme: 'catppuccin-mocha',
  // inline: true,
  // fallbackLanguage: 'plaintext',
  // addLanguageClass: true,
  defaultLang: {
    block: 'plaintext',
    inline: 'plaintext',
  },
  bypassInlineCode: true,
  // grid: false,
};

/** @type {import('rehype-slug').Options} */
const rehypeSlugOptions = {
  prefix: 'c-h-',
};

// Plugins are given as module names/paths (not functions) so Turbopack can
// pass them to the MDX loader; their options must be serializable.
const withMDX = createMDX({
  extension: /\.(md|mdx)$/,
  options: {
    remarkPlugins: [
      '@altano/remark-mdx-toc-with-slugs',
      'remark-reading-time',
      'remark-reading-time/mdx.js',
      'remark-frontmatter',
      'remark-mdx-frontmatter',
      // Absolute path: the loader's require.resolve can't resolve `./` paths.
      fileURLToPath(new URL('./src/utils/remarkMermaid.mjs', import.meta.url)),
    ],
    rehypePlugins: [
      'rehype-unwrap-images',
      ['rehype-pretty-code', rehypePrettyCodeOptions],
      ['rehype-slug', rehypeSlugOptions],
      'rehype-mdx-import-media',
    ],
  },
});

export default withSerwist(withMDX(nextConfig));
