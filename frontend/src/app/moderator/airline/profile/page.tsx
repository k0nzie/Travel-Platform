import type { Metadata } from 'next';
import { loadAssignedAirline, NoAirlineAssigned } from '@/components/flights/moderator/assigned-airline';
import { AirlineProfileForm } from '@/components/flights/moderator/airline-profile-form';
import { PageHeader } from '@/components/ui';

export const metadata: Metadata = { title: 'Airline profile' };

/** Person 2: FLT-01 airline profile and logo (Dynamic SSR + Client Component form). */
export default async function AirlineProfilePage() {
  const airline = await loadAssignedAirline();
  if (!airline) return <NoAirlineAssigned />;

  return (
    <>
      <PageHeader title="Airline profile" description="Your airline as travellers see it." />
      <AirlineProfileForm airline={airline} />
    </>
  );
}
