/**
 * Build-time index of the files in `src/content`.
 *
 * webpack resolves these contexts while bundling, so the lists ship inside the
 * bundle and nothing here touches the filesystem. This keeps the services
 * independent of `fs` and the working directory: `src/content` is a build-time
 * source and is not deployed with the server functions.
 *
 * Only `.keys()` is used; with `mode: 'lazy'` no module is loaded here.
 */
const blog = import.meta.webpackContext('../content/blog', {
  recursive: true,
  regExp: /^\.\/[^/]+\/index\.mdx$/,
  mode: 'lazy',
});
const projects = import.meta.webpackContext('../content/projects', {
  recursive: false,
  regExp: /\.md$/,
  mode: 'lazy',
});
const workExperience = import.meta.webpackContext('../content/workExperience', {
  recursive: false,
  regExp: /\.md$/,
  mode: 'lazy',
});
const paintings = import.meta.webpackContext('../content/paintings', {
  recursive: false,
  regExp: /\.md$/,
  mode: 'lazy',
});

/** Keys relative to the context directory, without the leading `./`. */
const relativeKeys = (ctx: WebpackContext): string[] => [
  ...new Set(
    ctx
      .keys()
      .filter((key) => key.startsWith(`./`))
      .map((key) => key.slice(2))
  ),
];

/** Blog post folder names, e.g. `llm-fine-tuning`. */
export const blogSlugs = (): string[] =>
  relativeKeys(blog).map((key) => key.split(`/`)[0]);

/** Markdown file names, e.g. `project-mwell.md`. */
export const projectFiles = (): string[] => relativeKeys(projects);
export const workExperienceFiles = (): string[] => relativeKeys(workExperience);
export const paintingFiles = (): string[] => relativeKeys(paintings);
