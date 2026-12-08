import type { Metadata } from 'next';
import { DeleteTrip } from '@/components/itineraries/delete-trip';
import { getCountries, getItinerary } from '@/components/itineraries/private-data';
import { TripForm } from '@/components/itineraries/trip-form';
import { Container, PageSection } from '@/components/layout/container';
import { Card, CardBody, CardHeader, PageHeader } from '@/components/ui';
import { RequireAuth } from '@/lib/auth/require-auth';

export const metadata: Metadata = { title: 'Trip settings', robots: { index: false } };

export default async function TripSettingsPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <RequireAuth roles={['user']}>
      <TripSettings id={(await params).id} />
    </RequireAuth>
  );
}

async function TripSettings({ id }: { id: string }) {
  const [itinerary, countries] = await Promise.all([getItinerary(id), getCountries()]);
  return (
    <Container narrow>
      <PageSection>
        <PageHeader
          title="Trip settings"
          description={itinerary.title}
          back={{ href: `/itineraries/${id}`, label: 'Trip overview' }}
        />
        <Card>
          <CardBody>
            <TripForm countries={countries} itinerary={itinerary} />
          </CardBody>
        </Card>
        <Card className="mt-8 border-danger/30">
          <CardHeader
            title="Delete trip"
            description="Your itinerary and everything added to it will be permanently removed."
          />
          <CardBody>
            <DeleteTrip id={id} title={itinerary.title} />
          </CardBody>
        </Card>
      </PageSection>
    </Container>
  );
}
