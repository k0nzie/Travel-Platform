import type { Metadata } from 'next';
import { loadAssignedAirline, NoAirlineAssigned } from '@/components/flights/moderator/assigned-airline';
import { BaggagePolicyForm } from '@/components/flights/moderator/baggage-policy-form';
import { CancellationTiersForm } from '@/components/flights/moderator/cancellation-tiers-form';
import { PageHeader } from '@/components/ui';

export const metadata: Metadata = { title: 'Baggage and cancellation' };

/** Person 2: FLT-08 baggage policy and FLT-09 cancellation tiers (Dynamic SSR + Client Component forms). */
export default async function AirlinePoliciesPage() {
  const airline = await loadAssignedAirline();
  if (!airline) return <NoAirlineAssigned />;

  return (
    <>
      <PageHeader
        title="Baggage and cancellation"
        description="Rules for all your flights. Travellers accept them before paying; existing bookings keep the rules they accepted."
      />
      <div className="flex flex-col gap-6">
        <BaggagePolicyForm airline={airline} />
        <CancellationTiersForm airline={airline} />
      </div>
    </>
  );
}
