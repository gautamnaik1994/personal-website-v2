import Image from 'next/image';
import { notFound } from 'next/navigation';
import './index.scss';
import type { Metadata } from 'next';
import {
  getPostBySlug_v2,
  getPostBySlug,
  postExists,
  categoryToSlugMap,
} from '@/service/blog';
import { PostContent, PostContentLite } from '@/types';
import Link from 'next/link';
import { H1 } from '@/components/MDComponents/TextC';
import TableOfContents from '@/components/BlogPageComponents/TableOfContents';
import TableOfContentsWrapper from '@/components/BlogPageComponents/TOCWrapper';
import styles from './index.module.scss';
import Container from '@/components/Container';
import { format } from 'date-fns';
import siteMetaData from '@/content/staticData/siteMetaData';
import DecorativeGrid from '@/components/DecorativeGrid';
import { blogSlugs } from '@/service/contentIndex';

// Every post is prebuilt; any other slug is a 404 before rendering.
export const dynamicParams = false;

export default async function Page({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const slug = (await params).slug;
  const post = await getPostBySlug_v2({ slug });
  if (!post) notFound();
  const {
    content: BlogPost,
    frontmatter,
    bannerPath,
    readingTime,
    toc,
    nextPost,
    prevPost,
  }: PostContent = post;

  return (
    <main className='blog-page-main'>
      <div className={styles[`dot-pattern`]}></div>
      <article className={`${styles.article} blog-article`}>
        <div className={styles.headerImageWrapper}>
          <Image
            className='headerImage'
            src={bannerPath}
            alt={frontmatter.title}
            width={1140}
            height={599}
            placeholder='blur'
            quality={100}
            priority={true}
          />
        </div>
        <div className={`${styles[`category-holder`]} text-center`}>
          {frontmatter.categories.map((item) => (
            <Link
              key={item}
              className={styles[`category-link`]}
              title={`Go to ${item}`}
              href={`/blog/category/${categoryToSlugMap[item]}`}
            >
              {item}
            </Link>
          ))}
        </div>
        <H1>{frontmatter.title}</H1>
        <div className={`${styles.meta} text-center`}>
          <span>{format(frontmatter.date, `MMM dd, yyyy`)}</span>
          <span>&nbsp;&nbsp;•&nbsp;&nbsp;</span>
          <span>{readingTime.text}</span>
        </div>
        <TableOfContents items={toc} className={styles.toc} />
        <div className={styles.postParent}>
          <BlogPost />
        </div>
      </article>

      <Container>
        <div className={styles.PaginationWrapper}>
          {prevPost && (
            <Link
              href={`/blog/${prevPost.slug}`}
              rel='prev'
              className={styles.prev}
              title={prevPost.title}
            >
              <small>Previous</small>
              <div>{prevPost.title}</div>
            </Link>
          )}
          {nextPost && (
            <Link
              href={`/blog/${nextPost.slug}`}
              rel='next'
              className={styles.next}
              title={nextPost.title}
            >
              <small>Next</small>
              <div>{nextPost.title}</div>
            </Link>
          )}
        </div>
      </Container>
      <DecorativeGrid />
      <TableOfContentsWrapper items={toc} />
    </main>
  );
}

export async function generateStaticParams() {
  return blogSlugs().map((slug) => ({ slug }));
}

type Props = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).slug;
  if (!postExists(slug)) notFound();
  const { frontmatter, bannerPath }: PostContentLite = await getPostBySlug({
    slug,
  });

  return {
    title: `${frontmatter.title} | ${siteMetaData.title}`,
    description: frontmatter.description,
    keywords: frontmatter.keywords || [],
    openGraph: {
      type: `article`,
      locale: `en_IN`,
      url: `${siteMetaData.siteUrl}/blog/${slug}`,
      siteName: siteMetaData.title,
      title: `${frontmatter.title} | ${siteMetaData.title}`,
      description: frontmatter.description,
      publishedTime: frontmatter.date,
      modifiedTime: frontmatter.updatedDate,
      section: frontmatter.categories.join(`, `),
      images: [
        {
          url: `${siteMetaData.siteUrl}${bannerPath.src}`,
          width: 1200,
          height: 630,
          alt: frontmatter.title,
        },
      ],
    },
    twitter: {
      title: `${frontmatter.title} | ${siteMetaData.title}`,
      description: frontmatter.description,
      images: [
        {
          url: `${siteMetaData.siteUrl}${bannerPath.src}`,
          width: 1200,
          height: 630,
          alt: frontmatter.title,
        },
      ],
    },
  };
}
