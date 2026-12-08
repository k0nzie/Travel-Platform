import type { Metadata } from 'next';
import { Container, PageSection } from '@/components/layout/container';
import { MyBookings } from '@/components/my-bookings';

export const metadata: Metadata = { title: 'My bookings' };

/** Person 3: flight bookings and hotel reservations, Upcoming / Past / Cancelled (dynamic SSR). */
export default function BookingsPage() {
  return (
    <Container>
      <PageSection>
        <MyBookings />
      </PageSection>
    </Container>
  );
}
