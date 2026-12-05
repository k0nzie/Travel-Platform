import type { Metadata } from 'next';
import { CompletedStays } from '@/components/hotels/completed-stays';
import { Container, PageSection } from '@/components/layout/container';
import { PageHeader } from '@/components/ui';
import { RequireAuth } from '@/lib/auth/require-auth';

export const metadata: Metadata = { title: 'Your hotel stays', robots: { index: false } };

/** Person 4: rate, edit or delete the one review of each completed stay (HTL-23). */
export default function HotelStaysPage() {
  return (
    <RequireAuth roles={['user']}>
      <Container narrow>
        <PageSection>
          <PageHeader
            back={{ href: '/hotels', label: 'Hotels' }}
            title="Your hotel stays"
            description="Rate each completed stay once. You can edit or delete your review later."
          />
          <CompletedStays />
        </PageSection>
      </Container>
    </RequireAuth>
  );
}
