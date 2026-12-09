'use client';

import { useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Field,
  PenIcon,
  Skeleton,
  Textarea,
  TrashIcon,
  useConfirm,
  useToast,
} from '@/components/ui';
import { api } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errors';
import { useApiQuery } from '@/lib/hooks/use-api-query';
import { useSubmit } from '@/lib/hooks/use-submit';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/format';
import type { BookingReviewState, HotelReview } from './types';

const MAX_LENGTH = 1000;
const LABELS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];

/** 1-5 as a radio group, keyboard friendly. */
function RatingInput({ value, onChange, error }: { value: number; onChange: (n: number) => void; error?: string }) {
  return (
    <fieldset>
      <legend className="text-sm font-medium text-ink">Your rating</legend>
      <div className="mt-1 flex flex-wrap gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <label
            key={n}
            className={cn(
              'flex cursor-pointer items-center gap-1 rounded-control border px-3 py-1.5 text-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand',
              value === n ? 'border-brand bg-brand-soft text-brand-ink' : 'border-line text-ink-soft hover:bg-sunken',
            )}
          >
            <input
              type="radio"
              name="rating"
              value={n}
              checked={value === n}
              onChange={() => onChange(n)}
              className="sr-only"
            />
            <span aria-hidden="true">★</span> {n}
            <span className="sr-only"> out of 5, {LABELS[n]}</span>
          </label>
        ))}
      </div>
      {value > 0 && <p className="mt-1 text-sm text-ink-soft">{LABELS[value]}</p>}
      {error && (
        <p className="mt-1 text-sm text-danger" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}

function ReviewForm({
  bookingId,
  existing,
  onSaved,
  onCancel,
}: {
  bookingId: string;
  existing: HotelReview | null;
  onSaved: (review: HotelReview) => void;
  onCancel?: () => void;
}) {
  const toast = useToast();
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [text, setText] = useState(existing?.review ?? '');
  const [ratingError, setRatingError] = useState<string>();

  const { submit, pending, fieldErrors, formError } = useSubmit(async () => {
    const body = { rating, review: text.trim() };
    const saved = existing
      ? await api.patch<HotelReview>(`/hotel-reviews/${existing.id}`, body)
      : await api.post<HotelReview>(`/hotel-bookings/${bookingId}/review`, body);
    toast.success(existing ? 'Review updated' : 'Review published');
    onSaved(saved);
  });

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (rating < 1) {
          setRatingError('Choose a rating from 1 to 5.');
          return;
        }
        setRatingError(undefined);
        void submit();
      }}
    >
      {formError && <Alert tone="danger">{formError}</Alert>}
      <RatingInput
        value={rating}
        onChange={(n) => {
          setRating(n);
          setRatingError(undefined);
        }}
        error={ratingError ?? fieldErrors.rating}
      />
      <Field
        label="Your review (optional)"
        hint={`${text.length} / ${MAX_LENGTH} characters`}
        error={fieldErrors.review}
      >
        <Textarea
          rows={4}
          maxLength={MAX_LENGTH}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="What was good, and what could be better?"
        />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={pending}>
          {existing ? 'Save review' : 'Publish review'}
        </Button>
        {onCancel && (
          <Button variant="ghost" disabled={pending} onClick={onCancel}>
            Keep current review
          </Button>
        )}
      </div>
    </form>
  );
}

/**
 * HTL-23: write, edit or delete the one review of a completed reservation. Self-contained, so
 * Person 3 can also put it on the hotel booking details page: <StayReview bookingId={id} />.
 */
export function StayReview({ bookingId }: { bookingId: string }) {
  const toast = useToast();
  const confirm = useConfirm();
  const { data, setData, error, loading, reload } = useApiQuery<BookingReviewState>(
    `/hotel-bookings/${bookingId}/review`,
  );
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (loading) return <Skeleton className="h-24" />;
  if (error || !data) {
    return (
      <Alert
        tone="danger"
        action={
          <Button size="sm" variant="secondary" onClick={reload}>
            Try again
          </Button>
        }
      >
        {error?.message ?? 'Your review could not be loaded.'}
      </Alert>
    );
  }

  const review = data.review;
  const saved = (next: HotelReview) => {
    setData({ ...data, review: next });
    setEditing(false);
  };

  async function remove() {
    if (!review || !data) return;
    const ok = await confirm({
      title: 'Delete your review?',
      description:
        'Your rating and text are removed and the hotel rating is recalculated. You can write a new one later.',
      confirmLabel: 'Delete review',
      tone: 'danger',
    });
    if (!ok) return;
    setDeleting(true);
    try {
      await api.delete(`/hotel-reviews/${review.id}`);
      setData({ ...data, review: null });
      toast.success('Review deleted');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setDeleting(false);
    }
  }

  if (!review && !data.canReview) {
    return <p className="text-sm text-ink-soft">You can rate this hotel once your stay is completed.</p>;
  }
  if (!review || editing) {
    return (
      <ReviewForm
        bookingId={bookingId}
        existing={review}
        onSaved={saved}
        onCancel={review ? () => setEditing(false) : undefined}
      />
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="brand">
          {review.rating}
          <span aria-hidden="true"> / 5</span>
          <span className="sr-only"> out of 5</span>
        </Badge>
        <span className="text-sm text-ink-soft">
          Reviewed {formatDate(review.createdAt)}
          {review.updatedAt !== review.createdAt ? `, edited ${formatDate(review.updatedAt)}` : ''}
        </span>
      </div>
      {review.review ? (
        <p className="whitespace-pre-line text-ink-soft">{review.review}</p>
      ) : (
        <p className="text-sm italic text-ink-faint">Rating only, no written review.</p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" icon={<PenIcon className="size-4" />} onClick={() => setEditing(true)}>
          Edit review
        </Button>
        <Button size="sm" variant="ghost" icon={<TrashIcon className="size-4" />} loading={deleting} onClick={remove}>
          Delete review
        </Button>
      </div>
    </div>
  );
}
