import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Checkout, type CheckoutBookingType } from '@/components/checkout/checkout';
import { Container, PageSection } from '@/components/layout/container';
import { PageHeader } from '@/components/ui';
import { RequireAuth } from '@/lib/auth/require-auth';

export const metadata: Metadata = { title: 'Checkout', robots: { index: false } };

const TYPES: CheckoutBookingType[] = ['flight', 'hotel'];

/**
 * Person 3's shared checkout route (/checkout/flight/:id, /checkout/hotel/:id). Hotels send the
 * held reservation here (HTL-18). The <Checkout> inside is a stand-in until Person 3's lands.
 */
export default async function CheckoutPage({ params }: { params: Promise<{ type: string; id: string }> }) {
  const { type, id } = await params;
  if (!TYPES.includes(type as CheckoutBookingType) || !/^[a-f\d]{24}$/i.test(id)) notFound();
  const bookingType = type as CheckoutBookingType;

  return (
    <RequireAuth roles={['user']}>
      <Container>
        <PageSection>
          <PageHeader title="Checkout" description="Read the policies, then pay to confirm your booking." />
          <Checkout bookingType={bookingType} bookingId={id} />
        </PageSection>
      </Container>
    </RequireAuth>
  );
}
