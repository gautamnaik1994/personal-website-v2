import { WorkExperience } from '@/types';
import { workExperienceFiles } from './contentIndex';

export async function getWorkEx(): Promise<WorkExperience[]> {
  const mdFiles = workExperienceFiles();

  const workex = await Promise.all(
    mdFiles.map(async (file) => {
      const { frontmatter, default: content } = await import(
        `@/content/workExperience/${file}`
      );

      return {
        ...frontmatter,
        content,
      };
    })
  );
  return workex.sort((a, b) => b.order - a.order);
}
