import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { BlogPostSummary, PublicAuthorPage } from '@/components/blog/types';
import { PostCard } from '@/components/blog/post-card';
import { Container, PageSection } from '@/components/layout/container';
import { Alert, Avatar, ButtonLink, Card, CardBody, EmptyState, PageHeader, Pagination } from '@/components/ui';
import { ApiError } from '@/lib/api/errors';
import { serverApi } from '@/lib/api/server';
import { buildQuery } from '@/lib/api/query';
import { formatDate } from '@/lib/format';
import type { Page } from '@/lib/api/types';

type Params = Promise<{ id: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

async function getAuthor(id: string, page: number) {
  try {
    return await serverApi<PublicAuthorPage>(`/authors/${id}`, {
      auth: false,
      revalidate: 60,
      query: { page, limit: 10 },
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  try {
    const data = await getAuthor((await params).id, 1);
    return {
      title: `${data.author.name} — travel stories`,
      description: `Travel stories and public trip plans shared by ${data.author.name}.`,
    };
  } catch {
    return { title: 'Traveller profile' };
  }
}

export default async function AuthorPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const { id } = await params;
  const query = await searchParams;
  const requestedPage = Number(query.page);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  let data: PublicAuthorPage;
  try {
    data = await getAuthor(id, page);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    return (
      <Container><PageSection>
        <Alert tone="danger" title="Could not load this profile">
          {error instanceof Error ? error.message : 'Please try again later.'}
        </Alert>
      </PageSection></Container>
    );
  }

  const posts: Page<BlogPostSummary> = data.posts;
  return (
    <Container>
      <PageSection>
        <PageHeader
          title={data.author.name}
          description={<span className="inline-flex items-center gap-2"><Avatar name={data.author.name} /> Traveller since {formatDate(data.author.joinedAt)}</span>}
          back={{ href: '/blog', label: 'Travel stories' }}
        />
        <section aria-labelledby="author-posts-title">
          <h2 id="author-posts-title" className="mb-4 font-display text-2xl font-bold">Published stories</h2>
          {posts.items.length ? (
            <>
              <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {posts.items.map((post) => <li key={post.id}><PostCard post={post} /></li>)}
              </ul>
              <Pagination page={posts.page} totalPages={posts.totalPages} hrefFor={(target) => `/authors/${id}${buildQuery({ page: target > 1 ? target : undefined })}`} />
            </>
          ) : (
            <EmptyState title="No published stories yet" description="This traveller hasn't shared a blog post yet." />
          )}
        </section>

        {data.publicItineraries.items.length > 0 && (
          <section aria-labelledby="author-itineraries-title" className="mt-10">
            <h2 id="author-itineraries-title" className="mb-4 font-display text-2xl font-bold">Public itineraries</h2>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.publicItineraries.items.map((trip) => (
                <li key={trip.id}>
                  <Card className="h-full">
                    <CardBody className="flex h-full flex-col gap-3">
                      <h3 className="font-display text-xl font-bold">
                        <Link href={`/itineraries/explore/${trip.id}`} className="hover:text-brand hover:underline">{trip.title}</Link>
                      </h3>
                      <p className="text-sm text-ink-soft">{trip.dayCount} {trip.dayCount === 1 ? 'day' : 'days'} · starts {formatDate(trip.startDate)}</p>
                      <ButtonLink className="mt-auto self-start" href={`/itineraries/explore/${trip.id}`} variant="secondary" size="sm">View itinerary</ButtonLink>
                    </CardBody>
                  </Card>
                </li>
              ))}
            </ul>
          </section>
        )}
      </PageSection>
    </Container>
  );
}
