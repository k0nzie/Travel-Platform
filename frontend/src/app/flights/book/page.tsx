import type { Metadata } from 'next';
import { Suspense } from 'react';
import { FlightBookingForm } from '@/components/flight-booking-form';
import { Container, PageSection } from '@/components/layout/container';
import { LoadingState } from '@/components/ui';
import { RequireAuth } from '@/lib/auth/require-auth';

export const metadata: Metadata = { title: 'Passenger details', robots: { index: false } };

/** Person 3: passengers and booking summary before the seat hold (FLT-19, FLT-21). */
export default function FlightBookingPage() {
  return (
    <RequireAuth roles={['user']}>
      <Container>
        <PageSection className="mx-auto max-w-4xl">
          <Suspense fallback={<LoadingState />}>
            <FlightBookingForm />
          </Suspense>
        </PageSection>
      </Container>
    </RequireAuth>
  );
}
