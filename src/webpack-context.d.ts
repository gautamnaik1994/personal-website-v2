// Minimal typing for webpack's build-time directory context
// (https://webpack.js.org/api/module-variables/#importmetawebpackcontext).
// @types/webpack-env is not installed and tsconfig restricts `types`.
interface WebpackContext {
  keys(): string[];
}

interface ImportMeta {
  webpackContext(
    request: string,
    options?: {
      recursive?: boolean;
      regExp?: RegExp;
      mode?: 'sync' | 'eager' | 'weak' | 'lazy' | 'lazy-once';
    }
  ): WebpackContext;
}
