import siteMetaData from '@/content/staticData/siteMetaData';
import { skills } from '@/content/staticData/skills';
import socialLinks, { emailID } from '@/content/staticData/socialLinks';
import { categories, categoryToSlugMap, getPosts } from '@/service/blog';
import { getProjects } from '@/service/projects';
import { getWorkEx } from '@/service/workex';
import type { Post, Project } from '@/types';

/**
 * Shared builders for /llms.txt and /llms-full.txt (https://llmstxt.org).
 * Everything is derived from the same content services the site renders,
 * so these files stay in sync without manual edits.
 */

const siteUrl = siteMetaData.siteUrl;
const blogUrl = `${siteUrl}/blog`;
const totalAIMLExperience = siteMetaData.totalAIMLExperience;
const totalSoftwareEngineeringExperience =
  siteMetaData.totalSoftwareEngineeringExperience;

/** Collapse YAML block scalars / stray whitespace into a single line. */
const oneLine = (text?: string) => (text ?? ``).replace(/\s+/g, ` `).trim();

/** Make site-relative links absolute. */
const absolute = (href: string) =>
  href.startsWith(`/`) ? `${siteUrl}${href}` : href;

const formatDate = (date?: string) =>
  date ? new Date(date).toISOString().slice(0, 10) : ``;

const socialUrl = (key: string) =>
  socialLinks.find((link) => link.key.toLowerCase() === key.toLowerCase())
    ?.value;

export async function loadLlmsData() {
  const [posts, projects, workEx] = await Promise.all([
    getPosts(),
    getProjects(),
    getWorkEx(),
  ]);
  // Only real jobs that have a plain-text summary (skips the "Your Company"
  // placeholder and the education entries).
  const jobs = workEx.filter((job) => job.summary && job.companyUrl !== `#`);
  return { posts, projects, jobs };
}

type LlmsData = Awaited<ReturnType<typeof loadLlmsData>>;

export function header({ jobs }: LlmsData) {
  const current = jobs[0];
  const currentRole = current
    ? `He currently works as ${current.role} at ${current.title}. `
    : ``;
  return `# Gautam Naik - Software Engineer, Data Scientist & AI/ML Engineer

> ${oneLine(siteMetaData.description)}

This is the portfolio and technical blog of Gautam Naik (${siteUrl}). ${currentRole}He has ${totalSoftwareEngineeringExperience}+ years of software engineering experience, including ${totalAIMLExperience}+ years focused on AI/ML and Data Science: Generative AI and multi-agent systems, MLOps, cloud-native microservices, and full-stack development. The site contains his work history, projects, and in-depth engineering blog posts. Contact: ${emailID}.`;
}

export function aboutSection({ detailed }: { detailed: boolean }) {
  const short = `## About

- Machine Learning Engineer bridging software engineering and AI: builds and deploys scalable, production-ready AI/ML systems end to end.
- Key results: +15% e-commerce profit (ML sales forecasting & inventory optimisation), -70% bounce rate (deep-learning text summarisation), +60% faster hiring and -50% recruiter workload (Gen AI CV evaluation and interview automation).`;

  if (!detailed) return short;

  return `## About

Machine Learning Engineer with ${totalAIMLExperience}+ years of dedicated AI/ML and Data Science expertise, backed by ${totalSoftwareEngineeringExperience}+ years of overall software engineering experience. Strong foundation in supervised and unsupervised learning, deep learning, natural language processing and MLOps, complemented by cloud architecture (AWS Lambda, CDK, Docker) and backend development (Python, FastAPI, DynamoDB) to build and deploy scalable, production-ready AI/ML systems.

Key achievements include boosting e-commerce profits by 15% through AI/ML systems for sales forecasting and inventory optimisation, reducing bounce rate by 70% with deep-learning text summarisation, accelerating recruitment by 60% and reducing recruiter workload by 50% with Generative AI applications (LangChain, LLMs) for CV evaluation and interview automation — all on cost-effective serverless microservices on AWS (CDK, Lambda, DynamoDB, API Gateway).

Passionate about applying ML and Data Science to drive impactful, scalable solutions and bridging the gap between software engineering and AI-driven innovation.`;
}

export function skillsSection({ detailed }: { detailed: boolean }) {
  const published = skills.filter((skill) => skill.publish);

  if (!detailed) {
    const lines = published.map((skill) => {
      const tech = skill.details
        .flatMap((detail) => detail.value)
        .slice(0, 12)
        .join(`, `);
      return `- **${skill.title}** (${skill.badge}): ${oneLine(skill.tagline)}. ${tech}.`;
    });
    return `## Core Expertise\n\n${lines.join(`\n`)}`;
  }

  const blocks = published.map((skill) => {
    const details = skill.details
      .map((detail) => `- **${detail.key}:** ${detail.value.join(`, `)}`)
      .join(`\n`);
    const appliedIn = skill.appliedIn
      .map((item) =>
        item.href ? `[${item.label}](${absolute(item.href)})` : item.label
      )
      .join(`, `);
    return `### ${skill.title} (${skill.badge})

${oneLine(skill.tagline)}.

${details}
- **Impact:** ${oneLine(skill.impact)}
- **Applied in:** ${appliedIn}`;
  });
  return `## Core Expertise\n\n${blocks.join(`\n\n`)}`;
}

export function experienceSection({ jobs }: LlmsData) {
  const lines = jobs.map(
    (job) =>
      `- **${job.role} at ${job.title}** (${job.timeRange}): ${oneLine(job.summary)}`
  );
  return `## Work Experience\n\n${lines.join(`\n`)}`;
}

const projectUrl = (project: Project) =>
  project.mainLink ? absolute(project.mainLink) : `${siteUrl}/projects`;

export function projectsSection(
  projects: Project[],
  { detailed }: { detailed: boolean }
) {
  if (!detailed) {
    const lines = projects
      .filter((project) => project.homepage)
      .map(
        (project) =>
          `- [${project.title}](${projectUrl(project)}): ${oneLine(project.description)} (${project.category})`
      );
    return `## Featured Projects\n\n${lines.join(`\n`)}`;
  }

  const blocks = projects.map((project) => {
    const details = (project.details ?? []).map(
      (detail) => `- **${detail.key}:** ${oneLine(detail.value)}`
    );
    const links = (project.links ?? []).map(
      (link) => `- **${link.key}:** ${absolute(link.value)}`
    );
    return [
      `### [${project.title}](${projectUrl(project)})`,
      ``,
      oneLine(project.description),
      ``,
      `- **Category:** ${project.category}`,
      ...details,
      ...links,
    ].join(`\n`);
  });
  return `## Projects\n\n${blocks.join(`\n\n`)}`;
}

export function blogSection(
  posts: Post[],
  { detailed }: { detailed: boolean }
) {
  const postLine = (post: Post) =>
    `- [${oneLine(post.title)}](${blogUrl}/${post.slug}): ${oneLine(post.description)} (${formatDate(post.date)})`;

  if (!detailed) {
    const groups = categories
      .map((category) => {
        // A post is listed under its first category only, to avoid repeats.
        const inCategory = posts.filter(
          (post) => post.categories?.[0] === category
        );
        if (!inCategory.length) return null;
        return `### ${category}\n\n${inCategory.map(postLine).join(`\n`)}`;
      })
      .filter(Boolean);
    return `## Blog Posts by Category\n\n${groups.join(`\n\n`)}`;
  }

  const blocks = posts.map((post) => {
    const meta = [
      `- **URL:** ${blogUrl}/${post.slug}`,
      `- **Published:** ${formatDate(post.date)}`,
      post.updatedDate && `- **Updated:** ${formatDate(post.updatedDate)}`,
      post.categories?.length &&
        `- **Categories:** ${post.categories.join(`, `)}`,
      post.tags?.length && `- **Tags:** ${post.tags.join(`, `)}`,
      post.keywords?.length && `- **Keywords:** ${post.keywords.join(`, `)}`,
      post.readingTime?.text && `- **Reading time:** ${post.readingTime.text}`,
    ].filter(Boolean);
    return `### ${oneLine(post.title)}\n\n${oneLine(post.description)}\n\n${meta.join(`\n`)}`;
  });
  return `## Blog Posts\n\n${blocks.join(`\n\n`)}`;
}

export function contactSection() {
  return `## Contact

- Email: ${emailID}
- [LinkedIn](${socialUrl(`Linkedin`)})
- [GitHub](${socialUrl(`Github`)})`;
}

export function optionalSection({ detailed }: { detailed: boolean }) {
  const categoryLinks = categories.map(
    (category) =>
      `- [${category} posts](${blogUrl}/category/${categoryToSlugMap[category]}): All blog posts in the ${category} category.`
  );
  return [
    `## Optional`,
    ``,
    ...(detailed
      ? []
      : [
          `- [llms-full.txt](${siteUrl}/llms-full.txt): Expanded version of this file with all projects, full skill lists and post metadata.`,
        ]),
    `- [All Projects](${siteUrl}/projects): Every software engineering and AI/ML project.`,
    `- [All Blog Posts](${blogUrl}): Complete archive of engineering articles and deep dives.`,
    ...categoryLinks,
    `- [Snips & Tips](https://gautamnaik1994.gitbook.io/snippets): Quick code snippets, engineering notes, and practical tips.`,
    `- [Streamlit Apps](${socialUrl(`Streamlit`)}): Live Gen AI and data science demos.`,
    `- [Stack Overflow](${socialUrl(`Stack Overflow`)}): Q&A profile.`,
  ].join(`\n`);
}

export async function buildLlmsTxt({ detailed }: { detailed: boolean }) {
  const data = await loadLlmsData();
  const sections = [
    header(data),
    aboutSection({ detailed }),
    skillsSection({ detailed }),
    experienceSection(data),
    projectsSection(data.projects, { detailed }),
    blogSection(data.posts, { detailed }),
    contactSection(),
    optionalSection({ detailed }),
  ];
  return `${sections.join(`\n\n`)}\n`;
}

export function llmsResponse(content: string) {
  return new Response(content, {
    headers: {
      'Content-Type': `text/plain; charset=utf-8`,
      'Cache-Control': `public, max-age=3600, must-revalidate`,
      'Access-Control-Allow-Origin': '*',
      'X-Robots-Tag': 'noindex',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
