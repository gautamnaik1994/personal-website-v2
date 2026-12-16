import siteMetaData from '@/content/staticData/siteMetaData';
import type { Project } from '@/types';

interface ProjectLDProps {
  project: Project;
}

export default function ProjectLD({ project }: ProjectLDProps) {
  const url = `${siteMetaData.siteUrl}/project/${project.slug}`;
  const image = project.banner
    ? `${siteMetaData.siteUrl}${project.banner.src}`
    : siteMetaData.ogImage;
  const sameAs = [project.mainLink, project.repoUrl, project.liveUrl].filter(
    (value): value is string => Boolean(value)
  );

  const data = {
    '@context': `https://schema.org`,
    '@type': `WebPage`,
    name: project.title,
    description: project.description,
    url,
    mainEntity: {
      '@type': `CreativeWork`,
      name: project.title,
      description: project.description,
      url,
      image,
      keywords: project.techStack,
      sameAs: [...new Set(sameAs)],
    },
    publisher: {
      '@type': `Organization`,
      name: siteMetaData.title,
      url: siteMetaData.siteUrl,
      logo: {
        '@type': `ImageObject`,
        url: siteMetaData.ogImage,
      },
    },
  };

  return (
    //eslint-disable-next-line @next/next/no-before-interactive-script-outside-document
    <script
      async={true}
      id='projectLD'
      type='application/ld+json'
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
