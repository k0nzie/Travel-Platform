import type { Metadata } from 'next';
import { loadAssignedAirline, NoAirlineAssigned } from '@/components/flights/moderator/assigned-airline';
import { FlightForm } from '@/components/flights/moderator/flight-form';
import type { Flight } from '@/components/flights/types';
import { PageHeader } from '@/components/ui';
import { serverApi } from '@/lib/api/server';
import type { Page } from '@/lib/api/types';

export const metadata: Metadata = { title: 'New flight' };

/** The backend's default platform currency (PAY-04), used until the airline has a flight to copy it from. */
const DEFAULT_CURRENCY = 'USD';

/** Person 2: create a flight (FLT-03, FLT-04). */
export default async function NewFlightPage() {
  const airline = await loadAssignedAirline();
  if (!airline) return <NoAirlineAssigned />;

  // No endpoint exposes the platform currency; every existing flight is priced in it.
  const latest = await serverApi<Page<Flight>>(`/airlines/${airline.id}/flights`, { query: { limit: 1 } });
  const currency = latest.items[0]?.currency ?? DEFAULT_CURRENCY;

  return (
    <>
      <PageHeader
        back={{ href: '/moderator/airline/flights', label: 'Flights' }}
        title="New flight"
        description={`A scheduled direct flight for ${airline.name}. It appears in search as soon as it is created.`}
      />
      <FlightForm airlineId={airline.id} airlineCode={airline.code} currency={currency} />
    </>
  );
}
