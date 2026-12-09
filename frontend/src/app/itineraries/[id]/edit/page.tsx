import type { Metadata } from 'next';
import { DayEditor } from '@/components/itineraries/day-editor';
import { getItinerary } from '@/components/itineraries/private-data';
import { Container, PageSection } from '@/components/layout/container';
import { ButtonLink, PageHeader } from '@/components/ui';
import { RequireAuth } from '@/lib/auth/require-auth';

export const metadata: Metadata = { title: 'Plan itinerary', robots: { index: false } };

export default async function ItineraryEditorPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <RequireAuth roles={['user']}>
      <Editor id={(await params).id} />
    </RequireAuth>
  );
}

async function Editor({ id }: { id: string }) {
  const trip = await getItinerary(id);
  return (
    <Container>
      <PageSection>
        <PageHeader
          title="Plan itinerary"
          description={trip.title}
          back={{ href: `/itineraries/${id}`, label: 'Trip overview' }}
          actions={
            <ButtonLink href={`/itineraries/${id}/settings`} variant="secondary">
              Trip settings
            </ButtonLink>
          }
        />
        <DayEditor key={`${trip.id}:${trip.updatedAt}`} initial={trip} />
      </PageSection>
    </Container>
  );
}
