import { type Category, categories, slugToCategoryMap } from '@/service/blog';

import {
  getPaginatedPostsByCategory,
  getPostsByCategory,
  postsPerPage,
  categoryToSlugMap,
} from '@/service/blog';
import { notFound } from 'next/navigation';
import BlogGrid from '@/components/BlogPageComponents/BlogGrid';
import { Metadata } from 'next/types';
import siteMetaData from '@/content/staticData/siteMetaData';

// Category pages 2..N are prebuilt; anything else is a 404 before rendering.
// Page 1 is redirected to the category root in next.config.mjs.
export const dynamicParams = false;

export default async function Page(props: {
  params: Promise<{ category: Category; pageNumber: number }>;
}) {
  const params = await props.params;
  let { pageNumber } = params;
  const { category } = params;
  const decodedCategory = slugToCategoryMap[category];
  pageNumber = Number(pageNumber);

  if (pageNumber < 1) notFound();


  const { posts, total } = await getPaginatedPostsByCategory({
    category,
    page: pageNumber,
    limit: postsPerPage,
  });

  if (!posts.length) notFound();

  return (
    <>
      {postsPerPage * pageNumber < total && (
        <link
          rel='next'
          href={`${siteMetaData.siteUrl}/blog/category/${category}/page/${pageNumber + 1}`}
        />
      )}
      {pageNumber == 2 && (
        <link
          rel='prev'
          href={`${siteMetaData.siteUrl}/blog/category/${category}`}
        />
      )}

      {pageNumber > 2 && (
        <link
          rel='prev'
          href={`${siteMetaData.siteUrl}/blog/category/${category}/page/${pageNumber - 1}`}
        />
      )}

      <main>
        <BlogGrid
          posts={posts}
          title={decodedCategory}
          baseUrl={`/blog/category/${category}/page`}
          pageNumber={pageNumber}
          total={total}
        />
      </main>
    </>
  );
}

export async function generateStaticParams() {
  const paths = await Promise.all(
    categories.map(async (category) => {
      // getPostsByCategory expects the slug, not the display name.
      const posts = await getPostsByCategory({
        category: categoryToSlugMap[category],
      });
      // Page 1 redirects to the category root, so only pages >= 2 are real.
      const extraPages = Math.max(
        Math.ceil(posts.length / postsPerPage) - 1,
        0
      );
      return [...Array(extraPages)].map((_, i) => ({
        category: categoryToSlugMap[category],
        pageNumber: `${i + 2}`,
      }));
    })
  );
  return paths.flat();
}

type Props = {
  params: Promise<{ category: string; pageNumber: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category, pageNumber } = await params;

  // Self-referencing canonical: page N is a distinct page in the sitemap.
  return {
    alternates: {
      canonical: `/blog/category/${category}/page/${pageNumber}`,
    },
  };
}
