import { projectFiles } from './contentIndex';
import { Project } from '@/types';

export const categories = [`AI & Machine Learning`, `Software Engineering`];

const projectSlugFromFile = (file: string): string =>
  file.replace(/^project-/, ``).replace(/\.md$/, ``);

export async function getProjects(): Promise<Project[]> {
  const mdFiles = projectFiles();

  let projects = await Promise.all(
    mdFiles.map(async (file) => {
      let banner = null;
      const { frontmatter, default: content } = await import(
        `@/content/projects/${file}`
      );

      let slug = frontmatter.slug;

      if (frontmatter.image) {
        banner = await import(`@/content/projects/${frontmatter.image}`);
        banner = banner.default;
      }

      return {
        ...frontmatter,
        content,
        slug,
        banner,
      };
    })
  );
  projects = projects.filter((project) => project.publish);
  return projects.sort((a, b) => b.order - a.order);
}

export async function getProjectBySlug({
  slug,
}: {
  slug: string;
}): Promise<Project | null> {
  const projects = await getProjects();
  return projects.find((project) => project.slug === slug) ?? null;
}

export async function getProjectsByCategory({
  category,
}: {
  category: string;
}): Promise<Project[]> {
  const allProjects = await getProjects();
  const projects = allProjects.filter(
    (project) => project.category === category
  );

  return projects;
}

export async function getFeaturedProjects(): Promise<Project[]> {
  const allProjects = await getProjects();
  const featuredProjects = allProjects.filter((project) => project.homepage);

  return featuredProjects.sort((a, b) => b.order - a.order);
}
