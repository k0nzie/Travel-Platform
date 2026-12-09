'use client';

import { useParams } from 'next/navigation';
import { Checkout } from '@/components/checkout';

export default function SharedCheckoutPage() {
  const params = useParams<{ bookingType: string; bookingId: string }>();
  if (params.bookingType !== 'flight' && params.bookingType !== 'hotel')
    return (
      <div className="shell">
        <div className="alert alert-error">Unknown booking type.</div>
      </div>
    );
  return (
    <div className="shell">
      <Checkout bookingType={params.bookingType} bookingId={params.bookingId} />
    </div>
  );
}
