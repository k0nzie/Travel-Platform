'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { Button, useConfirm, useToast } from '@/components/ui';
import { api } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errors';

export function DeleteTrip({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const confirm = useConfirm();
  const toast = useToast();
  const busy = useRef(false);
  const [pending, setPending] = useState(false);

  async function remove() {
    if (busy.current) return;
    busy.current = true;
    try {
      if (
        !(await confirm({
          title: `Delete ${title}?`,
          description: 'This permanently deletes the trip, its days, activities, and budget entries.',
          confirmLabel: 'Delete trip',
          tone: 'danger',
        }))
      )
        return;
      setPending(true);
      await api.delete(`/itineraries/${id}`);
      toast.success('Trip deleted');
      router.replace('/itineraries');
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
      Delete trip
    </Button>
  );
}
