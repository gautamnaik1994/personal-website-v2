/**
 * Build-time index of the files in `src/content`.
 *
 * Turbopack resolves these `import.meta.glob` patterns while bundling, so the
 * lists ship inside the bundle and nothing here touches the filesystem. This
 * keeps the services independent of `fs` and the working directory:
 * `src/content` is a build-time source and is not deployed with the server
 * functions.
 *
 * Only the keys are used; globs are lazy by default, so no module is loaded
 * here.
 */
const blog = import.meta.glob('../content/blog/*/index.mdx');
const projects = import.meta.glob('../content/projects/*.md');
const workExperience = import.meta.glob('../content/workExperience/*.md');
const paintings = import.meta.glob('../content/paintings/*.md');

/** Last path segment of each glob key, e.g. `project-mwell.md`. */
const fileNames = (glob: Record<string, unknown>): string[] =>
  Object.keys(glob).map((key) => key.split(`/`).at(-1)!);

/** Blog post folder names, e.g. `llm-fine-tuning`. */
export const blogSlugs = (): string[] =>
  Object.keys(blog).map((key) => key.split(`/`).at(-2)!);

/** Markdown file names, e.g. `project-mwell.md`. */
export const projectFiles = (): string[] => fileNames(projects);
export const workExperienceFiles = (): string[] => fileNames(workExperience);
export const paintingFiles = (): string[] => fileNames(paintings);
