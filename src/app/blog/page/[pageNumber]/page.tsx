import { getPaginatedPosts, getPosts, postsPerPage } from '@/service/blog';
import { notFound } from 'next/navigation';
import BlogGrid from '@/components/BlogPageComponents/BlogGrid';
import { Metadata } from 'next/types';
import siteMetaData from '@/content/staticData/siteMetaData';

// Pages 2..N are prebuilt; anything else is a 404 before rendering.
// Page 1 is redirected to /blog in next.config.mjs.
export const dynamicParams = false;

// Each paginated page is its own canonical URL (it's listed in the sitemap).
// Pointing page N at /blog would tell crawlers to ignore it.
export async function generateMetadata({
  params,
}: {
  params: Promise<{ pageNumber: string }>;
}): Promise<Metadata> {
  const { pageNumber } = await params;
  return {
    alternates: {
      canonical: `/blog/page/${pageNumber}`,
    },
  };
}

export default async function Page(props: {
  params: Promise<{ pageNumber: number }>;
}) {
  const params = await props.params;
  let { pageNumber } = params;
  pageNumber = Number(pageNumber);

  if (pageNumber < 1) notFound();

  const { posts, total } = await getPaginatedPosts({
    page: pageNumber,
    limit: postsPerPage,
  });

  if (!posts.length) notFound();

  return (
    <>
      <link
        rel='next'
        href={`${siteMetaData.siteUrl}/blog/page/${pageNumber + 1}`}
      />
      {pageNumber == 2 && (
        <link rel='prev' href={`${siteMetaData.siteUrl}/blog`} />
      )}
      {pageNumber > 2 && (
        <link
          rel='prev'
          href={`${siteMetaData.siteUrl}/blog/page/${pageNumber - 1}`}
        />
      )}
      <main>
        <BlogGrid
          posts={posts}
          baseUrl='/blog/page'
          pageNumber={pageNumber}
          total={total}
        />
      </main>
    </>
  );
}

export async function generateStaticParams() {
  const posts = await getPosts();
  // Page 1 is redirected to /blog in next.config.mjs, so only pages >= 2.
  const extraPages = Math.max(Math.ceil(posts.length / postsPerPage) - 1, 0);
  return [...Array(extraPages)].map((_, i) => ({ pageNumber: `${i + 2}` }));
}
