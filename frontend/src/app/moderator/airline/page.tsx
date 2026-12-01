import type { Metadata } from 'next';
import Link from 'next/link';
import { FlightStatusBadge } from '@/components/flights/flight-status-badge';
import { loadAssignedAirline, NoAirlineAssigned } from '@/components/flights/moderator/assigned-airline';
import type { Flight } from '@/components/flights/types';
import {
  Alert,
  Badge,
  ButtonLink,
  Card,
  CardBody,
  EmptyState,
  PageHeader,
  PlaneIcon,
  PlusIcon,
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from '@/components/ui';
import { serverApi } from '@/lib/api/server';
import type { Page } from '@/lib/api/types';
import { formatDateTime, pluralize } from '@/lib/format';

export const metadata: Metadata = { title: 'Your airline' };

/** Person 2: airline moderator overview (Dynamic SSR). */
export default async function AirlineDashboardPage() {
  const airline = await loadAssignedAirline();
  if (!airline) return <NoAirlineAssigned />;

  const [upcoming, all] = await Promise.all([
    serverApi<Page<Flight>>(`/airlines/${airline.id}/flights`, { query: { status: 'Scheduled', limit: 5 } }),
    serverApi<Page<Flight>>(`/airlines/${airline.id}/flights`, { query: { limit: 1 } }),
  ]);
  const missing = [
    !airline.baggagePolicy && 'a baggage policy',
    !airline.cancellationTiers.length && 'cancellation tiers',
  ].filter(Boolean);

  return (
    <>
      <PageHeader
        title={airline.name}
        description={`Airline code ${airline.code} · ${airline.countryCode}`}
        actions={
          <ButtonLink href="/moderator/airline/flights/new" icon={<PlusIcon className="size-4" />}>
            New flight
          </ButtonLink>
        }
      />

      <div className="flex flex-col gap-6">
        {airline.status === 'inactive' && (
          <Alert tone="danger" title="Your airline is deactivated">
            An administrator has deactivated it. Its flights are hidden from search and cannot be booked.
          </Alert>
        )}
        {missing.length > 0 && (
          <Alert
            tone="signal"
            title="Finish your policies"
            action={
              <ButtonLink href="/moderator/airline/policies" variant="secondary" size="sm">
                Set policies
              </ButtonLink>
            }
          >
            Travellers see your rules before they book. You have not set {missing.join(' or ')} yet.
          </Alert>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { label: 'Upcoming flights', value: upcoming.total },
            { label: 'All flights', value: all.total },
            { label: 'Refund tiers', value: airline.cancellationTiers.length },
          ].map((stat) => (
            <Card key={stat.label}>
              <CardBody>
                <p className="text-sm text-ink-soft">{stat.label}</p>
                <p className="mt-1 font-display text-3xl font-bold text-ink">{stat.value}</p>
              </CardBody>
            </Card>
          ))}
        </div>

        <section aria-labelledby="next-departures">
          <div className="mb-3 flex items-end justify-between gap-4">
            <div>
              <h2 id="next-departures" className="text-lg font-semibold text-ink">
                Next departures
              </h2>
              <p className="text-sm text-ink-soft">Seats left across all cabins.</p>
            </div>
            <Link href="/moderator/airline/flights" className="text-sm font-semibold text-brand hover:underline">
              All flights
            </Link>
          </div>
          {upcoming.items.length ? (
            <Table>
              <THead>
                <tr>
                  <TH>Flight</TH>
                  <TH>Route</TH>
                  <TH>Departs (local)</TH>
                  <TH>Seats left</TH>
                  <TH>Status</TH>
                </tr>
              </THead>
              <TBody>
                {upcoming.items.map((f) => (
                  <TR key={f.id}>
                    <TD>
                      <Link
                        href={`/moderator/airline/flights/${f.id}`}
                        className="font-semibold text-brand hover:underline"
                      >
                        {f.flightNumber}
                      </Link>
                    </TD>
                    <TD>
                      {f.origin} → {f.destination}
                    </TD>
                    <TD>{formatDateTime(f.departureAt, f.originTimezone)}</TD>
                    <TD>
                      {pluralize(
                        f.cabins.reduce((sum, c) => sum + c.available, 0),
                        'seat',
                      )}
                    </TD>
                    <TD>
                      <FlightStatusBadge status={f.status} />
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          ) : (
            <EmptyState
              icon={<PlaneIcon className="size-6" />}
              title="No upcoming flights"
              description="Create a flight with its cabins, prices and seats to start selling."
              action={<ButtonLink href="/moderator/airline/flights/new">Create a flight</ButtonLink>}
            />
          )}
        </section>

        <p className="text-sm text-ink-soft">
          Status:{' '}
          <Badge tone={airline.status === 'active' ? 'success' : 'danger'}>
            {airline.status === 'active' ? 'Active' : 'Deactivated'}
          </Badge>
        </p>
      </div>
    </>
  );
}
