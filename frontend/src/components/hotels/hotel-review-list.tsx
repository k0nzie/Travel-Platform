import { ReportButton } from '@/components/blog/report-button';
import { Avatar, Badge, Card, CardBody, EmptyState, Pagination, PenIcon } from '@/components/ui';
import { formatDate } from '@/lib/format';
import type { HotelReviewsPage } from './types';

/** HTL-24: a hotel's reviews, newest first, 10 per page (GEN-05). Each review can be reported (GEN-09). */
export function HotelReviewList({
  reviews,
  hrefFor,
}: {
  reviews: HotelReviewsPage;
  hrefFor: (page: number) => string;
}) {
  if (!reviews.total) {
    return (
      <EmptyState
        icon={<PenIcon className="size-6" />}
        title="No reviews yet"
        description="Guests can rate the hotel after a completed stay."
      />
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-3">
        {reviews.items.map((r) => (
          <li key={r.id}>
            <Card>
              <CardBody className="flex gap-3">
                <Avatar name={r.author.name} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="font-semibold text-ink">{r.author.name}</span>
                    <Badge tone="brand">
                      {r.rating}
                      <span className="sr-only"> out of 5</span>
                      <span aria-hidden="true"> / 5</span>
                    </Badge>
                    <span className="text-sm text-ink-soft">
                      {formatDate(r.createdAt)}
                      {r.updatedAt && r.updatedAt !== r.createdAt ? ' (edited)' : ''}
                    </span>
                    <span className="ml-auto">
                      <ReportButton type="review" id={r.id} />
                    </span>
                  </div>
                  {r.review ? (
                    <p className="mt-2 whitespace-pre-line text-ink-soft">{r.review}</p>
                  ) : (
                    <p className="mt-2 text-sm italic text-ink-faint">Rating only, no written review.</p>
                  )}
                </div>
              </CardBody>
            </Card>
          </li>
        ))}
      </ul>
      <Pagination page={reviews.page} totalPages={reviews.totalPages} hrefFor={hrefFor} />
    </div>
  );
}
