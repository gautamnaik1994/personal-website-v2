import { Category } from '@/service/blog';
import { ComponentType, ElementType } from 'react';

export interface ImageData {
  src: string;
  height: number;
  width: number;
  blurDataURL: string;
  blurWidth: number;
  blurHeight: number;
}
export type BlogDifficulty = `beginner` | `intermediate` | `advanced`;

export interface BlogSeries {
  name: string;
  order: number;
}
export interface Frontmatter {
  title: string;
  date: string;
  slug: string;
  updatedDate: string;
  description: string;
  publish: boolean;
  featuredPost: boolean;
  tags: string[];
  categories: Category[];
  keywords: string[];
  bannerImage: string;
  llmsSummary: string;
  keyTakeaways: string[];
  llmsExclude: boolean;
  series: BlogSeries | null;
  relatedPosts: string[] | null;
  /** Slugs from published project frontmatter, not project filenames. */
  relatedProjects: string[] | null;
  difficulty: BlogDifficulty;
  prerequisites: string[] | null;
}

export interface ReadingTime {
  text: string;
  minutes: number;
  time: number;
  words: number;
}

export interface Post extends Frontmatter {
  slug: string;
  bannerPath: ImageData;
  readingTime: ReadingTime;
}

export interface TOCItem {
  depth: number;
  value: string;
  attributes: Record<string, string>;
  children: TOCItem[];
  slug: string;
}

export interface PostContent {
  content: ElementType;
  frontmatter: Frontmatter;
  bannerPath: ImageData;
  toc: TOCItem[];
  readingTime: ReadingTime;
  nextPost?: {
    slug: string;
    title: string;
  };
  prevPost?: {
    slug: string;
    title: string;
  };
}

export interface PostContentLite {
  frontmatter: Frontmatter;
  bannerPath: ImageData;
}

export interface SocialLink {
  key: string;
  value: string;
  iconClassName: string;
}

export interface SkillDetail {
  key: string;
  value: Array<string>;
  description?: string;
}

export interface Skill {
  title: string;
  value: number;
  publish: boolean;
  // badge: string;
  details: SkillDetail[];
  content?: ComponentType;
  accent: string;
  appliedIn: Array<{
    label: string;
    href: string;
    linkType: `internal` | `external`;
  }>;
}

export interface ProjectDetails {
  key: string;
  value: string;
}

export interface ProjectLinks {
  key: string;
  value: string;
}

export type ProjectStatus = `active` | `maintained` | `archived`;

export interface Project {
  title: string;
  slug: string;
  banner?: ImageData;
  order: number;
  publish: boolean;
  homepage: boolean;
  externalProject: boolean;
  projectColor: string;
  category: string;
  companyName?: string;
  details: ProjectDetails[];
  links: ProjectLinks[];
  content: ElementType;
  description: string;
  llmsSummary: string;
  techStack: string[];
  role: string | null;
  status: ProjectStatus | null;
  startDate: string | null;
  endDate: string | null;
  outcomes: string[] | null;
  relatedPosts: string[] | null;
  repoUrl: string | null;
  liveUrl: string | null;
  mainLink: string;
}

export type WorkExperience = {
  title: string;
  role: string;
  timeRange: string;
  startDate: string | null;
  endDate?: string | null;
  order: number;
  status: string;
  companyUrl: string;
  /** One-line plain-text summary, used by /llms.txt (the body is compiled MDX). */
  summary: string | null;
  highlights: string[] | null;
  technologies: string[] | null;
  location: string | null;
  employmentType: string | null;
  content: ElementType;
};

export interface Painting {
  title: string;
  image: ImageData;
  toolUsed: string;
  order: number;
  publish: boolean;
  description: string;
}
