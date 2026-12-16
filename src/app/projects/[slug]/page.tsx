import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ProjectLD from '@/components/JsonLD/projectLD';
import siteMetaData from '@/content/staticData/siteMetaData';
import { getProjectBySlug, getProjects } from '@/service/projects';
import type { Project } from '@/types';

type Props = {
  params: Promise<{ slug: string }>;
};

export const dynamicParams = false;

const projectUrl = (project: Project) =>
  `${siteMetaData.siteUrl}/project/${project.slug}`;

const projectImage = (project: Project) =>
  project.banner
    ? `${siteMetaData.siteUrl}${project.banner.src}`
    : siteMetaData.ogImage;

export default async function ProjectPage({ params }: Props) {
  const { slug } = await params;
  const project = await getProjectBySlug({ slug });
  if (!project) notFound();

  const ProjectContent = project.content;

  return (
    <>
      <ProjectLD project={project} />
      <main>
        <article>
          <h1>{project.title}</h1>

          <section aria-labelledby='project-tech-stack'>
            <h2 id='project-tech-stack'>Tech stack</h2>
            <ul>
              {project.techStack.map((technology) => (
                <li key={technology}>{technology}</li>
              ))}
            </ul>
          </section>

          <section aria-label='Project content'>
            <ProjectContent />
          </section>

          <section aria-labelledby='project-details'>
            <h2 id='project-details'>Details</h2>
            <dl>
              {project.details.map(({ key, value }) => (
                <div key={key}>
                  <dt>{key}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </section>
        </article>
      </main>
    </>
  );
}

export async function generateStaticParams() {
  const projects = await getProjects();
  return projects.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const project = await getProjectBySlug({ slug });
  if (!project) notFound();

  const url = projectUrl(project);
  const image = projectImage(project);

  return {
    title: project.title,
    description: project.description,
    keywords: [project.category, ...project.techStack],
    alternates: {
      canonical: url,
    },
    openGraph: {
      type: `website`,
      locale: `en_IN`,
      url,
      siteName: siteMetaData.title,
      title: project.title,
      description: project.description,
      images: [
        {
          url: image,
          width: 1200,
          height: 630,
          alt: project.title,
        },
      ],
    },
    twitter: {
      title: project.title,
      description: project.description,
      images: [
        {
          url: image,
          width: 1200,
          height: 630,
          alt: project.title,
        },
      ],
    },
  };
}
