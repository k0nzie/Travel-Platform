import type { Metadata } from 'next';
import Link from 'next/link';
import { Container, PageSection } from '@/components/layout/container';
import { PostCard } from '@/components/blog/post-card';
import type { BlogPostSummary } from '@/components/blog/types';
import { Alert, Button, ButtonLink, Card, CardBody, EmptyState, Field, Input, PageHeader, Pagination } from '@/components/ui';
import { serverApi } from '@/lib/api/server';
import { buildQuery } from '@/lib/api/query';
import type { Page } from '@/lib/api/types';

export const metadata: Metadata = {
  title: 'Travel stories',
  description: 'Travel stories, destination guides, and practical tips from the community.',
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function BlogPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const read = (key: string) => {
    const value = params[key];
    return (Array.isArray(value) ? value[0] : value)?.trim() ?? '';
  };
  const q = read('q').slice(0, 100);
  const tag = read('tag').slice(0, 30).toLowerCase();
  const requestedPage = Number(read('page'));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  let posts: Page<BlogPostSummary> | null = null;
  let error: unknown;

  try {
    posts = await serverApi<Page<BlogPostSummary>>(q ? '/posts/search' : '/posts', {
      auth: false,
      query: { q: q || undefined, tag: !q ? tag || undefined : undefined, page, limit: 10 },
    });
  } catch (reason) {
    error = reason;
  }

  const pageHref = (nextPage: number) => `/blog${buildQuery({ q: q || undefined, tag: tag || undefined, page: nextPage > 1 ? nextPage : undefined })}`;

  return (
    <Container>
      <PageSection>
        <PageHeader
          title="Travel stories"
          description="Find inspiration, honest advice, and local tips shared by travellers."
          actions={
            <>
              <ButtonLink href="/blog/mine" variant="secondary">My posts</ButtonLink>
              <ButtonLink href="/blog/new">Write a story</ButtonLink>
            </>
          }
        />
        <Card className="mb-7">
          <CardBody>
            <div className="grid gap-5 md:grid-cols-2">
              <form action="/blog" className="flex items-end gap-3">
                <Field label="Search stories" className="min-w-0 flex-1">
                  <Input name="q" type="search" defaultValue={q} maxLength={100} placeholder="Title, tag, or author" />
                </Field>
                <Button type="submit">Search</Button>
              </form>
              <form action="/blog" className="flex items-end gap-3">
                <Field label="Browse by tag" className="min-w-0 flex-1">
                  <Input name="tag" defaultValue={tag} maxLength={30} placeholder="e.g. food, beaches" />
                </Field>
                <Button type="submit" variant="secondary">Filter</Button>
              </form>
            </div>
            {(q || tag) && (
              <p className="mt-4 text-sm text-ink-soft">
                Showing {q ? <>search results for <strong>{q}</strong></> : <>stories tagged <strong>#{tag}</strong></>}
                {' · '}
                <Link href="/blog" className="font-semibold text-brand hover:underline">Clear filters</Link>
              </p>
            )}
          </CardBody>
        </Card>

        {error ? (
          <Alert tone="danger" title="Could not load stories">
            {error instanceof Error ? error.message : 'Please try again.'}
          </Alert>
        ) : posts?.items.length ? (
          <>
            <p className="mb-4 text-sm text-ink-soft">{posts.total} {posts.total === 1 ? 'story' : 'stories'}</p>
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {posts.items.map((post) => <li key={post.id}><PostCard post={post} /></li>)}
            </ul>
            <Pagination page={posts.page} totalPages={posts.totalPages} hrefFor={pageHref} />
          </>
        ) : (
          <EmptyState
            title={q || tag ? 'No results' : 'No stories yet'}
            description={q || tag ? 'Try another search or tag.' : 'Be the first to share a travel story with the community.'}
            action={q || tag ? <ButtonLink href="/blog" variant="secondary">Clear filters</ButtonLink> : <ButtonLink href="/blog/new">Write a story</ButtonLink>}
          />
        )}
      </PageSection>
    </Container>
  );
}
