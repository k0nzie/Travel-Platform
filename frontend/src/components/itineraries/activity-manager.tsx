'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  Dialog,
  EmptyState,
  ImageUploader,
  useConfirm,
  useToast,
} from '@/components/ui';
import { api } from '@/lib/api/client';
import { ApiError, errorMessage } from '@/lib/api/errors';
import type { Currency, UploadedImage } from '@/lib/api/types';
import { formatMoney } from '@/lib/format';
import { ActivityDetailsForm, type ActivityCreate, type ActivityUpdate } from './activity-details-form';
import type { Activity, ItineraryDay } from './types';

type ActivityDialog = 'new' | { edit: string } | { photos: string };

export function ActivityManager({
  itineraryId,
  day,
  currencies,
  preferredCurrency,
}: {
  itineraryId: string;
  day: ItineraryDay;
  currencies: Currency[];
  preferredCurrency: string;
}) {
  const confirm = useConfirm();
  const router = useRouter();
  const toast = useToast();
  const locked = useRef(false);
  const [list, setList] = useState(day.activities);
  const [dialog, setDialog] = useState<ActivityDialog | null>(null);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const photoId = dialog && typeof dialog === 'object' && 'photos' in dialog ? dialog.photos : undefined;
  const editId = dialog && typeof dialog === 'object' && 'edit' in dialog ? dialog.edit : undefined;
  const active = list.find(({ id }) => id === (photoId ?? editId));

  function open(next: ActivityDialog | null) {
    if (locked.current) return;
    setMessage(null);
    setErrors({});
    setDialog(next);
  }

  async function run(action: () => Promise<boolean>, success: string, close = false) {
    if (locked.current) return;
    locked.current = true;
    setPending(true);
    setErrors({});
    setMessage(null);
    try {
      if (!(await action())) return;
      if (close) setDialog(null);
      toast.success(success);
      router.refresh();
    } catch (error) {
      const feedback = errorMessage(error);
      if (error instanceof ApiError) setErrors(error.fieldErrors);
      setMessage(feedback);
      toast.error(feedback);
    } finally {
      locked.current = false;
      setPending(false);
    }
  }

  function replace(next: Activity) {
    setList((current) =>
      [...current.filter(({ id }) => id !== next.id), next].sort(
        (first, second) =>
          (first.startTime ?? '99:99').localeCompare(second.startTime ?? '99:99') ||
          (first.createdAt ?? '').localeCompare(second.createdAt ?? ''),
      ),
    );
  }

  function create(body: ActivityCreate) {
    void run(async () => {
      const next = await api.post<Activity>(`/itineraries/${itineraryId}/days/${day.id}/activities`, body);
      replace(next);
      setDialog({ photos: next.id });
      return true;
    }, 'Activity added');
  }

  function update(body: ActivityUpdate) {
    if (!editId) return;
    if (Object.keys(body).length === 0) return open(null);
    void run(
      async () => {
        replace(await api.patch<Activity>(`/activities/${editId}`, body));
        return true;
      },
      'Activity saved',
      true,
    );
  }

  function remove(activity: Activity) {
    void run(async () => {
      if (
        !(await confirm({
          title: `Delete ${activity.title}?`,
          description: 'Its photos and any activity cost will also be removed.',
          confirmLabel: 'Delete activity',
          tone: 'danger',
        }))
      )
        return false;
      await api.delete(`/activities/${activity.id}`);
      setList((current) => current.filter(({ id }) => id !== activity.id));
      return true;
    }, 'Activity deleted');
  }

  async function upload(activity: Activity, files: File[]) {
    await run(async () => {
      const images = await api.upload<UploadedImage[]>(`/activities/${activity.id}/images`, files);
      replace({ ...activity, images: [...activity.images, ...images] });
      return true;
    }, 'Photos uploaded');
  }

  async function removeImage(activity: Activity, image: UploadedImage) {
    await run(async () => {
      if (!(await confirm({ title: 'Remove this photo?', confirmLabel: 'Remove photo', tone: 'danger' }))) return false;
      await api.delete(`/activities/${activity.id}/images/${image.id}`);
      replace({ ...activity, images: activity.images.filter(({ id }) => id !== image.id) });
      return true;
    }, 'Photo removed');
  }

  return (
    <section aria-labelledby="activities-title" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="activities-title" className="font-display text-2xl font-bold">
          Activities
        </h2>
        <Button disabled={pending} onClick={() => open('new')}>
          Add activity
        </Button>
      </div>
      {!dialog && message && <Alert tone="danger">{message}</Alert>}
      {list.length ? (
        <ul className="grid gap-4 md:grid-cols-2">
          {list.map((activity) => (
            <li key={activity.id}>
              <Card className="h-full">
                <CardHeader
                  title={<span className="break-words">{activity.title}</span>}
                  description={
                    activity.startTime || activity.endTime
                      ? [activity.startTime, activity.endTime].filter(Boolean).join(' – ')
                      : undefined
                  }
                  actions={
                    activity.costMinor != null &&
                    activity.costCurrency && (
                      <Badge tone="brand">{formatMoney(activity.costMinor, activity.costCurrency)}</Badge>
                    )
                  }
                />
                <CardBody className="space-y-4">
                  {(activity.location || activity.attraction) && (
                    <p className="break-words text-sm font-medium">
                      {[activity.location, activity.attraction?.name].filter(Boolean).join(' · ')}
                    </p>
                  )}
                  {activity.description && (
                    <p className="whitespace-pre-wrap break-words text-sm text-ink-soft">{activity.description}</p>
                  )}
                  {activity.images.length > 0 && (
                    <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5" aria-label="Activity photos">
                      {activity.images.map((image) => (
                        <li key={image.id} className="aspect-square overflow-hidden rounded-control border border-line">
                          {/* eslint-disable-next-line @next/next/no-img-element -- MediaService serves these same-origin uploads. */}
                          <img src={image.url} alt="" loading="lazy" className="size-full object-cover" />
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={pending}
                      onClick={() => open({ edit: activity.id })}
                    >
                      Edit activity
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={pending}
                      onClick={() => open({ photos: activity.id })}
                    >
                      Manage photos
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-danger"
                      disabled={pending}
                      onClick={() => remove(activity)}
                    >
                      Delete activity
                    </Button>
                  </div>
                </CardBody>
              </Card>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="No activities for this day" description="Add an activity to plan your time and costs." />
      )}
      <Dialog
        open={dialog !== null}
        onClose={() => open(null)}
        size="lg"
        title={photoId ? 'Activity photos' : editId ? 'Edit activity' : 'Add an activity'}
      >
        {photoId && active && (
          <div className="space-y-4">
            <ImageUploader
              existing={active.images}
              max={5}
              disabled={pending}
              onAdd={(files) => upload(active, files)}
              onRemove={(image) => removeImage(active, image)}
            />
            {message && <Alert tone="danger">{message}</Alert>}
            <div className="flex justify-end">
              <Button disabled={pending} onClick={() => open(null)}>
                Done
              </Button>
            </div>
          </div>
        )}
        {(dialog === 'new' || editId) && (
          <ActivityDetailsForm
            key={editId ?? 'new'}
            activity={active}
            day={day}
            currencies={currencies}
            preferredCurrency={preferredCurrency}
            pending={pending}
            errors={errors}
            error={message}
            onCreate={create}
            onUpdate={update}
            onCancel={() => open(null)}
          />
        )}
      </Dialog>
    </section>
  );
}
