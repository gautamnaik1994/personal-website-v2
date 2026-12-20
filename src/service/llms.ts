import siteMetaData from '@/content/staticData/siteMetaData';
import skills from '@/content/staticData/skills';
import socialLinks, {
  emailID,
  socialLinksMap,
} from '@/content/staticData/socialLinks';
import { categories, categoryToSlugMap, getPosts } from '@/service/blog';
import { getProjects } from '@/service/projects';
import { getWorkEx } from '@/service/workex';
import type { Post, Project, WorkExperience } from '@/types';

export async function buildLlmsTxt({ detailed }: { detailed: boolean }) {
  if (detailed) {
    return buildLlmsFullTxt();
  } else {
    return buildLlmsTxtSimple();
  }
}

const baseUrl = siteMetaData.siteUrl;
const blogUrl = `${baseUrl}/blog`;
const projectsUrl = `${baseUrl}/projects`;
const posts: Post[] = await getPosts();
const projects: Project[] = await getProjects();

const intro = `# Gautam Naik

> Personal portfolio and technical blog of Gautam Naik, an AI/ML and Full-Stack Software Engineer at Centric Consulting based in Goa, India (${siteMetaData.totalExperience} years in software engineering, ${siteMetaData.totalAIMLExperience} years in AI/ML and Data Science).

This site hosts technical articles, architecture write-ups, and engineering projects covering AI agents, quantitative trading systems, full-stack web development, and 3D/game simulations.

## Core Pages

- [Home](${baseUrl}/): Portfolio overview, skills, and selected work.
- [Projects](${projectsUrl}): Directory of engineering, AI/ML, and simulation projects.
- [Blog](${blogUrl}): Technical articles and engineering notes.
`;

async function buildLlmsTxtSimple() {
  let postsContent = '';

  posts.forEach((post) => {
    postsContent += `- [${post.title}](${blogUrl}/${post.slug}): ${post.llmsSummary}\n`;
  });

  let projectsContent = '';

  projects.forEach((project) => {
    projectsContent += `- [${project.title}](${projectsUrl}/${project.slug}): ${project.llmsSummary}\n`;
  });

  let template = `${intro}

## Blog Posts

${postsContent}

## Projects

${projectsContent}

## Contact

- Email: gautamnaik1994@gmail.com
- [LinkedIn](${socialLinksMap['LinkedIn']})
- [GitHub](${socialLinksMap['GitHub']})

## Optional

- [llms-full.txt](${baseUrl}/llms-full.txt): Expanded metadata-rich version with every published project, complete skill groups, and post metadata.
- [Streamlit Apps](https://share.streamlit.io/user/gautamnaik1994): Live Gen AI and data science demos.
- [Stack Overflow](https://stackoverflow.com/users/2376317/gautam-naik?tab=profile): Stack Overflow profile.
`;

  return template;
}

async function buildLlmsFullTxt() {
  let postsContent = '';

  posts.forEach((post) => {
    postsContent += `- [${post.title}](${blogUrl}/${post.slug}): ${post.llmsSummary}\n`;
    postsContent += `  - Categories: ${post.categories.join(', ')}\n`;
    // postsContent += `  - Tags: ${post.tags.join(', ')}\n`;
    if (post.keyTakeaways?.length) {
      postsContent += `  - Key Takeaways:\n${post.keyTakeaways
        .map((takeaway) => `    - ${takeaway}`)
        .join('\n')}\n`;
    } else {
      postsContent += `  - Key Takeaways: None\n`;
    }
    postsContent += `  - Keywords: ${post.keywords.join(', ')}\n`;
    postsContent += `  - Difficulty: ${post.difficulty}\n`;
    if (post.prerequisites?.length) {
      postsContent += `  - Prerequisites: ${post.prerequisites.join(', ')}\n`;
    }
    if (post.series) {
      postsContent += `  - Series: ${post.series.name} (Order: ${post.series.order})\n`;
    }
    if (post.relatedPosts?.length) {
      postsContent += `  - Related Posts: ${post.relatedPosts.join(', ')}\n`;
    }
    if (post.relatedProjects?.length) {
      const links = post.relatedProjects.map((slug) => {
        const project = projects.find((project) => project.slug === slug);
        if (!project) {
          throw new Error(
            `Post "${post.slug}" references an unknown or unpublished project: "${slug}"`
          );
        }
        return `[${project.title}](${projectsUrl}/${project.slug})`;
      });

      postsContent += `  - Related Projects: ${links.join(', ')}\n`;
    }
    // keyTakeaways
  });

  let projectsContent = '';

  projects.forEach((project) => {
    projectsContent += `- [${project.title}](${projectsUrl}/${project.slug}): ${project.llmsSummary}\n`;
    projectsContent += `  - Category: ${project.category}\n`;
    projectsContent += `  - Tech Stack: ${project.techStack.join(', ')}\n`;
    let linksContent = project.links
      .map((link) => {
        const url = link.key.includes('Blog Link')
          ? `${baseUrl}${link.value}`
          : link.value;
        return `    - [${link.key}](${url})`;
      })
      .join('\n');
    projectsContent += `  - Links:\n${linksContent}\n`;
  });

  let skillsContent = '';

  skills.forEach((skill) => {
    skillsContent += `- ${skill.title}\n`;
    skill.details.forEach((detail) => {
      skillsContent += `  - ${detail.key}: ${detail.value.join(', ')}\n`;
    });
    skillsContent += `  - Applied In:\n`;
    skill.appliedIn.forEach((applied) => {
      const url =
        applied.linkType === 'internal'
          ? `${baseUrl}${applied.href}`
          : applied.href;
      skillsContent += `    - [${applied.label}](${url})\n`;
    });
  });

  let template = `${intro}

## About

Builds and deploys production AI/ML systems, serverless cloud architectures, and full-stack web applications using Python, FastAPI, LangChain, PyTorch, and AWS (CDK, Lambda, DynamoDB, API Gateway, Docker).

Key outcomes:
- Boosted e-commerce profits by 15% with ML systems for sales forecasting and inventory optimization.
- Reduced bounce rates by 70% using deep-learning text summarization.
- Accelerated recruitment by 60% and cut recruiter workload by 50% with generative AI apps (LangChain, LLMs) for CV evaluation and interview automation.

## Skills

${skillsContent}

## Blog Posts

${postsContent}

## Projects

${projectsContent}


## Contact

- Email: ${emailID}
- [LinkedIn](${socialLinksMap['LinkedIn']})
- [GitHub](${socialLinksMap['GitHub']})

## Optional

- [llms.txt](${baseUrl}/llms.txt): Concise version with summaries of all published posts and projects.
- [Streamlit Apps](https://share.streamlit.io/user/gautamnaik1994): Live Gen AI and data science demos.
- [Stack Overflow](https://stackoverflow.com/users/2376317/gautam-naik?tab=profile): Stack Overflow profile.
`;

  return template;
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
