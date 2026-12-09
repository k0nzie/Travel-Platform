import type { Metadata } from 'next';
import { getCountries } from '@/components/itineraries/private-data';
import { TripForm } from '@/components/itineraries/trip-form';
import { Container, PageSection } from '@/components/layout/container';
import { Card, CardBody, PageHeader } from '@/components/ui';
import { RequireAuth } from '@/lib/auth/require-auth';

export const metadata: Metadata = { title: 'Create trip', robots: { index: false } };

export default function CreateTripPage() {
  return (
    <RequireAuth roles={['user']}>
      <CreateTrip />
    </RequireAuth>
  );
}

async function CreateTrip() {
  const countries = await getCountries();
  return (
    <Container narrow>
      <PageSection>
        <PageHeader title="Create a trip" back={{ href: '/itineraries', label: 'My trips' }} />
        <Card>
          <CardBody>
            <TripForm countries={countries} />
          </CardBody>
        </Card>
      </PageSection>
    </Container>
  );
}
