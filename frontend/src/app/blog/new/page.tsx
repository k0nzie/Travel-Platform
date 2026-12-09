import type { Metadata } from 'next';
import { PostEditor } from '@/components/blog/post-editor';
import { Container, PageSection } from '@/components/layout/container';
import { PageHeader } from '@/components/ui';
import { RequireAuth } from '@/lib/auth/require-auth';

export const metadata: Metadata = { title: 'Write a story', robots: { index: false } };

export default function NewPostPage() {
  return (
    <RequireAuth roles={['user']}>
      <Container narrow>
        <PageSection>
          <PageHeader title="Write a story" description="Share a useful tip, a memorable moment, or a guide for fellow travellers." back={{ href: '/blog', label: 'All stories' }} />
          <PostEditor />
        </PageSection>
      </Container>
    </RequireAuth>
  );
}
