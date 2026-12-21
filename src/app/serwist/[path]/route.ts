import { createSerwistRoute } from '@serwist/turbopack';

// Builds src/app/sw.ts with esbuild and serves it at /serwist/sw.js
// (prerendered at build time). Registered by <SerwistProvider> in layout.tsx.
export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } =
  createSerwistRoute({
    swSrc: 'src/app/sw.ts',
    useNativeEsbuild: true,
  });
