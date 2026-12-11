'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useRef, useState } from 'react';
import { Alert, Button, Dialog, Field, Input, useToast } from '@/components/ui';
import { api } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errors';
import type { components } from '@/lib/api/schema';
import { useAuth, useRequireLogin } from '@/lib/auth/auth-context';
import { useSubmit } from '@/lib/hooks/use-submit';
import type { ItineraryDetail } from './types';

type CloneItineraryInput = components['schemas']['CloneItineraryDto'];

/**
 * "Copy to my trips" (ITN-20). A guest is sent to log in and comes back with ?clone=1, which reopens
 * the dialog. The parameter is read here in the browser, so the public trip page itself can stay
 * cached (ISR). Render it inside <Suspense>.
 */
export function CloneItineraryButton({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const resume = useSearchParams().get('clone') === '1';
  const toast = useToast();
  const { status, user } = useAuth();
  const requireLogin = useRequireLogin();
  const [requested, setRequested] = useState(resume);
  const sending = useRef(false);
  const detailPath = '/itineraries/explore/' + id;
  const originPath = '/itineraries/' + id;

  const { submit, pending, fieldErrors, formError, reset } = useSubmit(async (body: CloneItineraryInput) => {
    try {
      return await api.post<ItineraryDetail>(originPath + '/clone', body);
    } catch (error) {
      toast.error(errorMessage(error));
      throw error;
    }
  });

  if (user && user.role !== 'user') return null;
  const open = requested && status === 'authenticated';

  function close() {
    if (sending.current || !requested) return;
    setRequested(false);
    reset();
    if (resume) router.replace(detailPath, { scroll: false });
  }

  return (
    <>
      <Button
        disabled={status === 'loading'}
        onClick={() => {
          if (requireLogin(detailPath + '?clone=1')) setRequested(true);
        }}
      >
        Copy to my trips
      </Button>
      <Dialog
        title="Copy to my trips"
        description="The copy keeps the original author’s credit."
        open={open}
        onClose={close}
        footer={
          <>
            <Button variant="secondary" disabled={pending} onClick={close}>
              Cancel
            </Button>
            <Button type="submit" form="clone-itinerary" loading={pending}>
              Create private copy
            </Button>
          </>
        }
      >
        <form
          id="clone-itinerary"
          className="space-y-4"
          onSubmit={async (event) => {
            event.preventDefault();
            if (sending.current) return;
            const data = new FormData(event.currentTarget);
            const newTitle = String(data.get('title') ?? '').trim();
            const startDate = String(data.get('startDate') ?? '');
            sending.current = true;
            try {
              const copy = await submit({ title: newTitle || undefined, startDate: startDate || undefined });
              if (copy) {
                setRequested(false);
                toast.success('Private itinerary copied');
                router.replace('/itineraries/' + copy.id);
              }
            } finally {
              sending.current = false;
            }
          }}
        >
          <Field label="Title" error={fieldErrors.title}>
            <Input name="title" defaultValue={title} maxLength={100} disabled={pending} />
          </Field>
          <Field label="Start date" hint="Leave blank to keep the original date." error={fieldErrors.startDate}>
            <Input name="startDate" type="date" min={new Date().toISOString().slice(0, 10)} disabled={pending} />
          </Field>
          {formError && <Alert tone="danger">{formError}</Alert>}
        </form>
      </Dialog>
    </>
  );
}
