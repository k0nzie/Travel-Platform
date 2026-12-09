import { Suspense } from 'react';
import { Container, PageSection } from '@/components/layout/container';
import { FlightBookingForm } from '@/components/flight-booking-form';
import { RequireAuth } from '@/lib/auth/require-auth';

export default function FlightBookingPage() {
  return (
    <RequireAuth roles={['user']}>
      <Container className="person3">
        <PageSection>
          <Suspense fallback={<p>Loading booking details…</p>}>
            <FlightBookingForm />
          </Suspense>
        </PageSection>
      </Container>
    </RequireAuth>
  );
}
