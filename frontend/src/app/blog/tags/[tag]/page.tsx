import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PostCard } from '@/components/blog/post-card';
import type { BlogPostSummary } from '@/components/blog/types';
import { Container, PageSection } from '@/components/layout/container';
import { Alert, ButtonLink, EmptyState, PageHeader, Pagination } from '@/components/ui';
import { serverApi } from '@/lib/api/server';
import { buildQuery } from '@/lib/api/query';
import type { Page } from '@/lib/api/types';
import { ApiError } from '@/lib/api/errors';

type Params = Promise<{ tag: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function readTag(params: Params) {
  const tag = decodeURIComponent((await params).tag).trim().toLowerCase();
  if (!tag || tag.length > 30) notFound();
  return tag;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return { title: `#${await readTag(params)} stories`, description: `Travel stories tagged ${await readTag(params)}.` };
}

export default async function BlogTagPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const tag = await readTag(params);
  const query = await searchParams;
  const requestedPage = Number(query.page);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  let posts: Page<BlogPostSummary> | null = null;
  let error: unknown;
  try {
    posts = await serverApi<Page<BlogPostSummary>>(`/tags/${encodeURIComponent(tag)}/posts`, {
      auth: false,
      query: { page, limit: 10 },
    });
  } catch (reason) {
    if (reason instanceof ApiError && reason.status === 404) notFound();
    error = reason;
  }

  return (
    <Container>
      <PageSection>
        <PageHeader title={`#${tag}`} description="Stories from the community with this tag." back={{ href: '/blog', label: 'All stories' }} />
        {error ? (
          <Alert tone="danger" title="Could not load stories">{error instanceof Error ? error.message : 'Please try again.'}</Alert>
        ) : posts?.items.length ? (
          <>
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {posts.items.map((post) => <li key={post.id}><PostCard post={post} /></li>)}
            </ul>
            <Pagination page={posts.page} totalPages={posts.totalPages} hrefFor={(target) => `/blog/tags/${encodeURIComponent(tag)}${buildQuery({ page: target > 1 ? target : undefined })}`} />
          </>
        ) : (
          <EmptyState title="No stories with this tag" description="Try another tag or explore all travel stories." action={<ButtonLink href="/blog" variant="secondary">Explore stories</ButtonLink>} />
        )}
      </PageSection>
    </Container>
  );
}
