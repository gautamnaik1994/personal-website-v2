import { MetadataRoute } from 'next';
import siteMetaData from '@/content/staticData/siteMetaData';
import {
  getPosts,
  postsPerPage,
  categories,
  categoryToSlugMap,
} from '@/service/blog';
import { getProjects } from '@/service/projects';
import { Post } from '@/types';

type SitemapEntry = MetadataRoute.Sitemap[number];

const CHANGE_FREQUENCY_MONTHLY = `monthly` as const;

/** Last-modified date of a post, taken from frontmatter (YYYY-MM-DD). */
const postDate = (post: Post): string => post.updatedDate || post.date;

/** Most recent last-modified date among `posts` (ISO date strings sort lexically). */
const latestDate = (posts: Post[]): string | undefined =>
  posts.map(postDate).sort().at(-1);

/**
 * URLs for pages 2..N of a paginated listing. Page 1 is skipped because it
 * redirects to the listing root (see the `[pageNumber]` pages).
 */
const paginationEntries = (baseUrl: string, total: number): SitemapEntry[] => {
  const pageCount = Math.ceil(total / postsPerPage);
  return Array.from({ length: Math.max(pageCount - 1, 0) }, (_, i) => ({
    url: `${baseUrl}/page/${i + 2}`,
    changeFrequency: CHANGE_FREQUENCY_MONTHLY,
    priority: 0.6,
  }));
};

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [posts, projects] = await Promise.all([getPosts(), getProjects()]);
  const baseUrl = siteMetaData.siteUrl;
  const blogUrl = `${baseUrl}/blog`;
  const newestPostDate = latestDate(posts);

  // lastModified uses real frontmatter dates, never `new Date()`: a value
  // that changes on every build teaches crawlers to ignore it. Pages with no
  // meaningful date (projects, paintings, pagination) leave it out.
  const staticPages: SitemapEntry[] = [
    {
      // The homepage lists featured posts, so it changes when posts do.
      url: baseUrl,
      lastModified: newestPostDate,
      changeFrequency: CHANGE_FREQUENCY_MONTHLY,
      priority: 1,
    },
    {
      url: blogUrl,
      lastModified: newestPostDate,
      changeFrequency: CHANGE_FREQUENCY_MONTHLY,
      priority: 0.8,
    },
    {
      url: `${baseUrl}/projects`,
      changeFrequency: CHANGE_FREQUENCY_MONTHLY,
      priority: 0.8,
    },
    {
      url: `${baseUrl}/paintings`,
      changeFrequency: CHANGE_FREQUENCY_MONTHLY,
      priority: 0.8,
    },
  ];

  const postPages: SitemapEntry[] = posts.map((post) => ({
    url: `${blogUrl}/${post.slug}`,
    lastModified: postDate(post),
    changeFrequency: CHANGE_FREQUENCY_MONTHLY,
    priority: 0.9,
  }));

  const projectPages: SitemapEntry[] = projects.map((project) => ({
    url: `${baseUrl}/projects/${project.slug}`,
    changeFrequency: CHANGE_FREQUENCY_MONTHLY,
    priority: 0.8,
  }));

  // Category root + its pagination, derived from the closed category list in
  // service/blog.ts. Posts store display names ("Data Science"), URLs use slugs.
  const categoryPages: SitemapEntry[] = categories.flatMap((category) => {
    const categoryPosts = posts.filter((post) =>
      post.categories.includes(category)
    );
    if (!categoryPosts.length) return [];

    const categoryUrl = `${blogUrl}/category/${categoryToSlugMap[category]}`;
    return [
      {
        url: categoryUrl,
        lastModified: latestDate(categoryPosts),
        changeFrequency: CHANGE_FREQUENCY_MONTHLY,
        priority: 0.8,
      },
      ...paginationEntries(categoryUrl, categoryPosts.length),
    ];
  });

  return [
    ...staticPages,
    ...paginationEntries(blogUrl, posts.length),
    ...postPages,
    ...projectPages,
    ...categoryPages,
  ];
}
