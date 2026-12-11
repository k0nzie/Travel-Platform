import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BookingDetails } from '@/components/booking-details';
import { Container, PageSection } from '@/components/layout/container';

export const metadata: Metadata = { title: 'Booking confirmed', robots: { index: false } };

/** Person 3: the confirmation page after payment (FLT-23, HTL-17). */
export default async function ConfirmationPage({
  params,
}: {
  params: Promise<{ bookingType: string; bookingId: string }>;
}) {
  const { bookingType, bookingId } = await params;
  if ((bookingType !== 'flight' && bookingType !== 'hotel') || !/^[a-f\d]{24}$/i.test(bookingId)) notFound();
  return (
    <Container>
      <PageSection>
        <BookingDetails bookingType={bookingType} bookingId={bookingId} confirmation />
      </PageSection>
    </Container>
  );
}
