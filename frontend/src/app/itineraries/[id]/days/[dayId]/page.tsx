import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ActivityManager } from '@/components/itineraries/activity-manager';
import { getItinerary } from '@/components/itineraries/private-data';
import { Container, PageSection } from '@/components/layout/container';
import { ButtonLink, PageHeader } from '@/components/ui';
import { getCurrentUser, serverApi } from '@/lib/api/server';
import type { Currency } from '@/lib/api/types';
import { RequireAuth } from '@/lib/auth/require-auth';
import { formatDate } from '@/lib/format';

export const metadata: Metadata = { title: 'Day activities', robots: { index: false } };

export default async function ItineraryDayPage({ params }: { params: Promise<{ id: string; dayId: string }> }) {
  return (
    <RequireAuth roles={['user']}>
      <DayActivities {...await params} />
    </RequireAuth>
  );
}

async function DayActivities({ id, dayId }: { id: string; dayId: string }) {
  const [trip, user, currencies] = await Promise.all([
    getItinerary(id),
    getCurrentUser(),
    serverApi<Currency[]>('/reference/currencies', { auth: false, revalidate: 86_400 }),
  ]);
  const day = trip.days.find((item) => item.id === dayId);
  if (!day) notFound();
  if (!user) return null;

  return (
    <Container>
      <PageSection>
        <PageHeader
          title={`Day ${day.dayNumber} · ${day.cityName}`}
          description={formatDate(day.date)}
          back={{ href: `/itineraries/${id}/edit`, label: 'Plan itinerary' }}
          actions={
            <ButtonLink href={`/itineraries/${id}/budget`} variant="secondary">
              Trip budget
            </ButtonLink>
          }
        />
        <ActivityManager
          key={dayId}
          itineraryId={id}
          day={day}
          currencies={currencies}
          preferredCurrency={user.preferredCurrency}
        />
      </PageSection>
    </Container>
  );
}
