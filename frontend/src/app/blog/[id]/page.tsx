import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PostInteractions } from '@/components/blog/post-interactions';
import type { BlogPost } from '@/components/blog/types';
import { Container, PageSection } from '@/components/layout/container';
import { PostOwnerActions } from '@/components/blog/post-owner-actions';
import { Alert, Avatar, Badge, ButtonLink, Card, CardBody, PageHeader } from '@/components/ui';
import { ApiError } from '@/lib/api/errors';
import { serverApi } from '@/lib/api/server';
import { formatDate } from '@/lib/format';

export const revalidate = 60;

type Params = Promise<{ id: string }>;

async function getPost(id: string) {
  try {
    return await serverApi<BlogPost>(`/posts/${id}`, { auth: false, revalidate: 60 });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  try {
    const post = await getPost((await params).id);
    return {
      title: post.title,
      description: post.content.slice(0, 160),
      openGraph: { title: post.title, description: post.content.slice(0, 160), type: 'article' },
    };
  } catch {
    return { title: 'Travel story' };
  }
}

export default async function BlogPostPage({ params }: { params: Params }) {
  let post: BlogPost;
  try {
    post = await getPost((await params).id);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    return (
      <Container><PageSection>
        <Alert tone="danger" title="Could not load this story">
          {error instanceof Error ? error.message : 'Please try again later.'}
        </Alert>
      </PageSection></Container>
    );
  }

  return (
    <Container narrow>
      <PageSection>
        <PageHeader
          back={{ href: '/blog', label: 'All stories' }}
          title={post.title}
          description={
            <span className="flex flex-wrap items-center gap-2">
              <Avatar name={post.author.name} className="size-7" />
              {post.author.id ? (
                <Link href={`/authors/${post.author.id}`} className="font-semibold text-ink hover:text-brand">
                  {post.author.name}
                </Link>
              ) : <span className="font-semibold text-ink">{post.author.name}</span>}
              <span aria-hidden="true">·</span>
              <time dateTime={post.publishedAt ?? post.createdAt}>{formatDate(post.publishedAt ?? post.createdAt)}</time>
            </span>
          }
          actions={
            <>
              <PostOwnerActions post={post} />
            </>
          }
        />

        <div className="mb-5 flex flex-wrap gap-2">
          {post.tags.map((tag) => (
            <Link key={tag} href={`/blog/tags/${encodeURIComponent(tag)}`}>
              <Badge tone="brand" className="hover:bg-brand hover:text-white">#{tag}</Badge>
            </Link>
          ))}
        </div>

        {post.images.length > 0 && (
          <div className="mb-8 grid gap-3 sm:grid-cols-2">
            {post.images.map((image, index) => (
              <figure key={image.id} className="overflow-hidden rounded-card border border-line bg-sunken">
                {/* eslint-disable-next-line @next/next/no-img-element -- image URLs are served by the backend media service */}
                <img src={image.url} alt={`${post.title} — photo ${index + 1}`} className="max-h-[28rem] w-full object-cover" />
              </figure>
            ))}
          </div>
        )}

        <Card className="mb-8">
          <CardBody className="prose max-w-none whitespace-pre-wrap leading-8 text-ink">
            {post.content}
          </CardBody>
        </Card>

        <PostInteractions post={post} />
        <div className="mt-8">
          <ButtonLink href="/blog" variant="secondary">Back to stories</ButtonLink>
        </div>
      </PageSection>
    </Container>
  );
}
