'use client';

import { ButtonLink } from '@/components/ui';
import { useAuth } from '@/lib/auth/auth-context';
import type { BlogPost } from './types';
import { DeletePostButton } from './delete-post-button';

export function PostOwnerActions({ post }: { post: BlogPost }) {
  const { user } = useAuth();
  if (!user || user.id !== post.author.id) return null;

  return (
    <>
      <ButtonLink href={`/blog/${post.id}/edit`} variant="secondary">Edit</ButtonLink>
      <DeletePostButton id={post.id} title={post.title} />
    </>
  );
}
