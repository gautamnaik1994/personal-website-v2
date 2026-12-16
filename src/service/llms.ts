import siteMetaData from '@/content/staticData/siteMetaData';
import { skills } from '@/content/staticData/skills';
import socialLinks, { emailID } from '@/content/staticData/socialLinks';
import { categories, categoryToSlugMap, getPosts } from '@/service/blog';
import { getProjects } from '@/service/projects';
import { getWorkEx } from '@/service/workex';
import type { Post, Project, WorkExperience } from '@/types';

/** Shared builders for /llms.txt and /llms-full.txt. */
const { profile } = siteMetaData;
const siteUrl = siteMetaData.siteUrl;

type DetailOption = { detailed: boolean };
type LlmsJob = WorkExperience & { summary: string };

const text = (value: string | undefined, label = `content`) => {
  const normalized = (value ?? ``).replace(/\s+/g, ` `).trim();
  if (!normalized) throw new Error(`Missing ${label}`);
  return normalized;
};

const values = (items: string[] | undefined, label: string) => {
  if (!items?.length) throw new Error(`Missing ${label}`);
  return items.map((item) => text(item, label));
};

const block = (value: string) => {
  const normalized = value.trim();
  if (!normalized) throw new Error(`Missing section content`);
  return normalized;
};

const absolute = (href: string | undefined, label = `URL`) => {
  const candidate = text(href, label);
  let url: URL;

  try {
    url = new URL(candidate, `${siteUrl}/`);
  } catch {
    throw new Error(`Invalid ${label}: ${candidate}`);
  }

  if (![`http:`, `https:`].includes(url.protocol)) {
    throw new Error(`Unsupported ${label} protocol: ${url.protocol}`);
  }
  return url.toString();
};

const link = (label: string | undefined, href: string | undefined) =>
  `[${text(label, `link label`)}](${absolute(href, `${text(label, `link label`)} URL`)})`;

const date = (value: string | undefined) => {
  const normalized = text(value, `date`);
  const parsed = /^\d{4}-\d{2}-\d{2}$/.test(normalized)
    ? new Date(`${normalized}T00:00:00Z`)
    : null;

  if (
    !parsed ||
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== normalized
  ) {
    throw new Error(`Invalid date: ${normalized}`);
  }
  return normalized;
};

const field = (label: string, value: string) =>
  `- **${text(label)}:** ${text(value)}`;

const section = (title: string, body: string) =>
  `## ${text(title)}\n\n${block(body)}`;

const socialUrl = (key: string) => {
  const social = socialLinks.find(
    (item) => item.key.toLowerCase() === key.toLowerCase()
  );
  return absolute(social?.value, `${key} URL`);
};

const blogUrl = absolute(`/blog`, `blog URL`);
const postUrl = (post: Post) => absolute(`/blog/${post.slug}`, `post URL`);
const projectUrl = (project: Project) =>
  absolute(`/project/${project.slug}`, `${project.title} project URL`);

const hasLlmsSummary = (job: WorkExperience): job is LlmsJob => {
  if (typeof job.summary !== `string`) return false;
  text(job.summary, `${job.title} summary`);
  return true;
};

async function loadLlmsData() {
  const [posts, projects, workEx] = await Promise.all([
    getPosts(),
    getProjects(),
    getWorkEx(),
  ]);

  return { posts, projects, jobs: workEx.filter(hasLlmsSummary) };
}

type LlmsData = Awaited<ReturnType<typeof loadLlmsData>>;

const achievements = Object.values(profile.achievements);
const compactAchievement = (achievement: (typeof achievements)[number]) =>
  `${achievement.direction === `increase` ? `+` : `-`}${achievement.percent}% ${achievement.shortSubject} (${achievement.method})`;
const detailedAchievement = (achievement: (typeof achievements)[number]) =>
  `a ${achievement.percent}% ${achievement.direction} in ${achievement.subject} through ${achievement.method}`;

function header({ jobs }: LlmsData) {
  const current = jobs.find((job) => /\bpresent\b/i.test(job.timeRange));
  const currentRole = current
    ? `He currently works as ${text(current.role)} at ${text(current.title)}. `
    : ``;

  return `# ${text(siteMetaData.title)} - ${text(profile.headline)}

> ${text(siteMetaData.description)}

This is the portfolio and technical blog of ${text(siteMetaData.title)} (${absolute(`/`, `site URL`)}). ${currentRole}He has ${siteMetaData.totalSoftwareEngineeringExperience}+ years of software engineering experience, including ${siteMetaData.totalAIMLExperience}+ years focused on AI/ML and Data Science: ${values(profile.focusAreas, `profile focus areas`).join(`, `)}. The site contains his work history, projects, and in-depth engineering blog posts. Contact: ${text(emailID, `contact email`)}.`;
}

function aboutSection({ detailed }: DetailOption) {
  const impact = achievements
    .map(detailed ? detailedAchievement : compactAchievement)
    .join(detailed ? `; ` : `, `);

  if (!detailed) {
    return section(
      `About`,
      `- ${text(profile.role)} ${text(profile.shortSummary)}.\n- Key results: ${impact}.`
    );
  }

  return section(
    `About`,
    `${text(profile.role)} with ${siteMetaData.totalAIMLExperience}+ years of dedicated AI/ML and Data Science expertise, backed by ${siteMetaData.totalSoftwareEngineeringExperience}+ years of overall software engineering experience. Strong foundation in ${text(profile.foundations)}, complemented by cloud architecture (${text(profile.cloudArchitecture)}) and backend development (${text(profile.backendDevelopment)}) to build and deploy scalable, production-ready AI/ML systems.

Key achievements include ${impact}.

${text(profile.closing)}`
  );
}

function skillsSection({ detailed }: DetailOption) {
  const published = skills.filter((skill) => skill.publish);
  if (!published.length) throw new Error(`No published skills`);

  if (!detailed) {
    const lines = published.map((skill) => {
      const technologies = skill.details
        .flatMap((detail) => detail.value.slice(0, 4))
        .slice(0, 12);
      return `- **${text(skill.title)}**: ${text(skill.tagline)}. ${values(technologies, `${skill.title} technologies`).join(`, `)}.`;
    });
    return section(`Core Expertise`, lines.join(`\n`));
  }

  const blocks = published.map((skill) => {
    const details = skill.details.map((detail) =>
      field(detail.key, values(detail.value, `${detail.key} values`).join(`, `))
    );
    const appliedIn = skill.appliedIn
      .map((item) =>
        item.href ? link(item.label, item.href) : text(item.label)
      )
      .join(`, `);

    return `### ${text(skill.title)}

${text(skill.tagline)}.

${details.join(`\n`)}
${field(`Impact`, skill.impact)}
${field(`Applied in`, appliedIn)}`;
  });
  return section(`Core Expertise`, blocks.join(`\n\n`));
}

function experienceSection({ jobs }: LlmsData) {
  if (!jobs.length) throw new Error(`No work experience summaries`);
  const lines = jobs.map(
    (job) =>
      `- **${link(`${text(job.role)} at ${text(job.title)}`, job.companyUrl)}** (${text(job.timeRange)}): ${text(job.summary)}`
  );
  return section(`Work Experience`, lines.join(`\n`));
}

function projectsSection(projects: Project[], { detailed }: DetailOption) {
  if (!projects.length) throw new Error(`No published projects`);

  if (!detailed) {
    const featured = projects.filter((project) => project.homepage);
    if (!featured.length) throw new Error(`No featured projects`);
    const lines = featured.map(
      (project) =>
        `- ${link(project.title, projectUrl(project))}: ${text(project.description)} (${text(project.category)})`
    );
    return section(`Featured Projects`, lines.join(`\n`));
  }

  const blocks = projects.map((project) => {
    const details = project.details.map((detail) =>
      field(detail.key, detail.value)
    );
    const links = project.links.map((item) => link(item.key, item.value));
    return [
      `### ${link(project.title, projectUrl(project))}`,
      ``,
      text(project.description),
      ``,
      field(`Category`, project.category),
      ...details,
      field(`Links`, links.join(`, `)),
    ].join(`\n`);
  });
  return section(`Projects`, blocks.join(`\n\n`));
}

function blogSection(posts: Post[], { detailed }: DetailOption) {
  if (!posts.length) throw new Error(`No blog posts`);

  if (!detailed) {
    const lines = posts.map(
      (post) =>
        `- ${link(post.title, postUrl(post))}: ${text(post.description)} (${date(post.date)}; ${values(post.categories, `${post.title} categories`).join(`, `)})`
    );
    return section(`Blog Posts`, lines.join(`\n`));
  }

  const blocks = posts.map((post) => {
    const meta = [
      field(`URL`, postUrl(post)),
      field(`Published`, date(post.date)),
      field(`Updated`, date(post.updatedDate)),
      field(
        `Categories`,
        values(post.categories, `${post.title} categories`).join(`, `)
      ),
      field(`Tags`, values(post.tags, `${post.title} tags`).join(`, `)),
      field(
        `Keywords`,
        values(post.keywords, `${post.title} keywords`).join(`, `)
      ),
      field(`Reading time`, post.readingTime.text),
    ];
    return `### ${link(post.title, postUrl(post))}

${text(post.description)}

${meta.join(`\n`)}`;
  });
  return section(`Blog Posts`, blocks.join(`\n\n`));
}

function contactSection() {
  return section(
    `Contact`,
    [
      `- Email: ${text(emailID, `contact email`)}`,
      `- ${link(`LinkedIn`, socialUrl(`Linkedin`))}`,
      `- ${link(`GitHub`, socialUrl(`Github`))}`,
    ].join(`\n`)
  );
}

function optionalSection({ detailed }: DetailOption) {
  const categoryLinks = categories.map(
    (category) =>
      `- ${link(`${category} posts`, `/blog/category/${text(categoryToSlugMap[category], `${category} category slug`)}`)}: All blog posts in the ${category} category.`
  );

  const fullLink = detailed
    ? []
    : [
        `- ${link(`llms-full.txt`, `/llms-full.txt`)}: Expanded metadata-rich version with every published project, complete skill groups, and post metadata.`,
      ];

  return section(
    `Optional`,
    [
      ...fullLink,
      `- ${link(`All Projects`, `/projects`)}: Every software engineering and AI/ML project.`,
      `- ${link(`All Blog Posts`, blogUrl)}: Complete archive of engineering articles and deep dives.`,
      ...categoryLinks,
      `- ${link(`Snips & Tips`, `https://gautamnaik1994.gitbook.io/snippets`)}: Quick code snippets, engineering notes, and practical tips.`,
      `- ${link(`Streamlit Apps`, socialUrl(`Streamlit`))}: Live Gen AI and data science demos.`,
      `- ${link(`Stack Overflow`, socialUrl(`Stack Overflow`))}: Q&A profile.`,
    ].join(`\n`)
  );
}

export async function buildLlmsTxt({ detailed }: DetailOption) {
  const data = await loadLlmsData();
  return `${[
    header(data),
    aboutSection({ detailed }),
    skillsSection({ detailed }),
    experienceSection(data),
    projectsSection(data.projects, { detailed }),
    blogSection(data.posts, { detailed }),
    contactSection(),
    optionalSection({ detailed }),
  ].join(`\n\n`)}\n`;
}

export function llmsResponse(content: string) {
  return new Response(content, {
    headers: {
      'Content-Type': `text/plain; charset=utf-8`,
      'Cache-Control': `public, max-age=3600, must-revalidate`,
      'Access-Control-Allow-Origin': '*',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
