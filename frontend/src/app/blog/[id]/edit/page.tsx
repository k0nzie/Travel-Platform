import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PostEditor } from '@/components/blog/post-editor';
import type { BlogPost } from '@/components/blog/types';
import { Container, PageSection } from '@/components/layout/container';
import { PageHeader } from '@/components/ui';
import { ApiError } from '@/lib/api/errors';
import { serverApi } from '@/lib/api/server';
import { RequireAuth } from '@/lib/auth/require-auth';

export const metadata: Metadata = { title: 'Edit story', robots: { index: false } };

type Params = Promise<{ id: string }>;

export default function EditPostPage({ params }: { params: Params }) {
  return (
    <RequireAuth roles={['user']}>
      <EditPost params={params} />
    </RequireAuth>
  );
}

async function EditPost({ params }: { params: Params }) {
  let post: BlogPost;
  const { id } = await params;
  try {
    post = await serverApi<BlogPost>(`/posts/${id}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }

  return (
    <Container narrow>
      <PageSection>
        <PageHeader title="Edit story" description="Update your story, tags, visibility, or photos." back={{ href: `/blog/${post.id}`, label: 'View story' }} />
        <PostEditor initialPost={post} />
      </PageSection>
    </Container>
  );
}
