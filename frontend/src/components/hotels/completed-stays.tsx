'use client';

import Link from 'next/link';
import { useState } from 'react';
import {
  BedIcon,
  Button,
  ButtonLink,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  ErrorState,
  LoadingState,
  Pagination,
} from '@/components/ui';
import type { Page } from '@/lib/api/types';
import { useApiQuery } from '@/lib/hooks/use-api-query';
import { formatDate, pluralize } from '@/lib/format';
import { StayReview } from './stay-review';
import type { HotelBooking } from './types';

/** HTL-23: the traveller's completed hotel stays, each with its one review. */
export function CompletedStays() {
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useApiQuery<Page<HotelBooking>>('/hotel-bookings', {
    status: 'completed',
    page,
    limit: 10,
  });

  if (loading && !data) return <LoadingState label="Loading your stays…" />;
  if (error) {
    return (
      <ErrorState
        message={error.message}
        action={
          <Button variant="secondary" onClick={reload}>
            Try again
          </Button>
        }
      />
    );
  }
  if (!data?.items.length) {
    return (
      <EmptyState
        icon={<BedIcon className="size-6" />}
        title="No completed stays yet"
        description="After your check-out date has passed, the stay shows here and you can rate the hotel."
        action={<ButtonLink href="/hotels">Find a hotel</ButtonLink>}
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-4">
        {data.items.map((booking) => (
          <li key={booking.id}>
            <Card>
              <CardHeader
                title={
                  <Link href={`/hotels/${booking.hotelId}`} className="hover:text-brand hover:underline">
                    {booking.hotelName}
                  </Link>
                }
                description={`${formatDate(booking.checkIn)} to ${formatDate(booking.checkOut)} · ${pluralize(booking.nights, 'night')} · ${pluralize(booking.rooms.length, 'room')} · ref. ${booking.reference}`}
              />
              <CardBody>
                <StayReview bookingId={booking.id} />
              </CardBody>
            </Card>
          </li>
        ))}
      </ul>
      <Pagination page={data.page} totalPages={data.totalPages} onPageChange={setPage} />
    </div>
  );
}
