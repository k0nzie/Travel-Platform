import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Checkout } from '@/components/checkout';
import { Container, PageSection } from '@/components/layout/container';

export const metadata: Metadata = { title: 'Checkout', robots: { index: false } };

/**
 * Person 3: the shared checkout (/checkout/flight/:id and /checkout/hotel/:id).
 * Flights arrive here after the seat hold, hotels after the room hold (FLT-22, HTL-18).
 */
export default async function CheckoutPage({
  params,
}: {
  params: Promise<{ bookingType: string; bookingId: string }>;
}) {
  const { bookingType, bookingId } = await params;
  if ((bookingType !== 'flight' && bookingType !== 'hotel') || !/^[a-f\d]{24}$/i.test(bookingId)) notFound();
  return (
    <Container>
      <PageSection>
        <Checkout bookingType={bookingType} bookingId={bookingId} />
      </PageSection>
    </Container>
  );
}
