'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { Button, useConfirm, useToast } from '@/components/ui';
import { api } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errors';

export function DeletePostButton({ id, title }: { id: string; title: string }) {
  const confirm = useConfirm();
  const toast = useToast();
  const router = useRouter();
  const busy = useRef(false);
  const [pending, setPending] = useState(false);

  async function remove() {
    if (busy.current) return;
    busy.current = true;
    try {
      if (
        !(await confirm({
          title: `Delete “${title}”?`,
          description: 'This permanently deletes the post, its images, likes, and comments.',
          confirmLabel: 'Delete post',
          tone: 'danger',
        }))
      )
        return;
      setPending(true);
      await api.delete(`/posts/${id}`);
      toast.success('Post deleted');
      router.replace('/blog/mine');
      router.refresh();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setPending(false);
      busy.current = false;
    }
  }

  return (
    <Button variant="danger" loading={pending} onClick={remove}>
      Delete post
    </Button>
  );
}
