'use client';

import { useParams } from 'next/navigation';
import { BookingDetails } from '@/components/booking-details';

export default function ConfirmationPage() {
  const params = useParams<{ bookingType: string; bookingId: string }>();
  if (params.bookingType !== 'flight' && params.bookingType !== 'hotel')
    return (
      <div className="shell">
        <div className="alert alert-error">Unknown booking type.</div>
      </div>
    );
  return <BookingDetails bookingType={params.bookingType} bookingId={params.bookingId} confirmation />;
}
