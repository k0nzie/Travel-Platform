import type { Metadata } from 'next';
import { Container, PageSection } from '@/components/layout/container';
import { PostCard } from '@/components/blog/post-card';
import type { BlogPostSummary } from '@/components/blog/types';
import { Alert, ButtonLink, EmptyState, PageHeader, Pagination } from '@/components/ui';
import { serverApi } from '@/lib/api/server';
import { buildQuery } from '@/lib/api/query';
import type { Page } from '@/lib/api/types';
import { RequireAuth } from '@/lib/auth/require-auth';

export const metadata: Metadata = { title: 'My posts', robots: { index: false } };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function MyPostsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <RequireAuth roles={['user']}>
      <MyPosts searchParams={searchParams} />
    </RequireAuth>
  );
}

async function MyPosts({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const pageNumber = Number(params.page);
  const page = Number.isSafeInteger(pageNumber) && pageNumber > 0 ? pageNumber : 1;
  let posts: Page<BlogPostSummary> | null = null;
  let error: unknown;
  try {
    posts = await serverApi<Page<BlogPostSummary>>('/posts/mine', { query: { page, limit: 10 } });
  } catch (reason) {
    error = reason;
  }

  return (
    <Container>
      <PageSection>
        <PageHeader
          title="My posts"
          description="Manage published stories and drafts, including their engagement."
          back={{ href: '/blog', label: 'Travel stories' }}
          actions={<ButtonLink href="/blog/new">Write a story</ButtonLink>}
        />
        {error ? (
          <Alert tone="danger" title="Could not load your posts">
            {error instanceof Error ? error.message : 'Please try again.'}
          </Alert>
        ) : posts?.items.length ? (
          <>
            <p className="mb-4 text-sm text-ink-soft">{posts.total} {posts.total === 1 ? 'post' : 'posts'}</p>
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {posts.items.map((post) => <li key={post.id}><PostCard post={post} /></li>)}
            </ul>
            <Pagination page={posts.page} totalPages={posts.totalPages} hrefFor={(target) => `/blog/mine${buildQuery({ page: target > 1 ? target : undefined })}`} />
          </>
        ) : (
          <EmptyState title="You haven't written a post yet" description="Start with a story, destination guide, or travel tip." action={<ButtonLink href="/blog/new">Write your first post</ButtonLink>} />
        )}
      </PageSection>
    </Container>
  );
}
