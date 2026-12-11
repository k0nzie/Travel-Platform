import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Checkout } from '@/components/checkout';
import { Container, PageSection } from '@/components/layout/container';

export const metadata: Metadata = { title: 'Checkout', robots: { index: false } };

/** Person 3's shared checkout, reached by both flight and hotel holds. */
export default async function CheckoutPage({ params }: { params: Promise<{ type: string; id: string }> }) {
  const { type, id } = await params;
  if ((type !== 'flight' && type !== 'hotel') || !/^[a-f\d]{24}$/i.test(id)) notFound();

  return (
    <Container>
      <PageSection>
        <Checkout bookingType={type} bookingId={id} />
      </PageSection>
    </Container>
  );
}
