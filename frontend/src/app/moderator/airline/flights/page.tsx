import type { Metadata } from 'next';
import Link from 'next/link';
import { FlightStatusBadge } from '@/components/flights/flight-status-badge';
import { getAssignedAirlineId, NoAirlineAssigned } from '@/components/flights/moderator/assigned-airline';
import { CancelFlightButton } from '@/components/flights/moderator/cancel-flight-button';
import { FLIGHT_STATUSES, type Flight, type FlightStatus } from '@/components/flights/types';
import {
  ButtonLink,
  EmptyState,
  PageHeader,
  Pagination,
  PlaneIcon,
  PlusIcon,
  Table,
  Tabs,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from '@/components/ui';
import { serverApi } from '@/lib/api/server';
import type { Page } from '@/lib/api/types';
import { formatDateTime, formatDuration } from '@/lib/format';

export const metadata: Metadata = { title: 'Flights' };

type Filter = FlightStatus | 'all';

/** Person 2: the airline's flights (FLT-03, FLT-05, FLT-06, FLT-30). Dynamic SSR, filters in the URL. */
export default async function AirlineFlightsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const airlineId = await getAssignedAirlineId();
  if (!airlineId) return <NoAirlineAssigned />;

  const raw = await searchParams;
  const statusParam = String(raw.status ?? '');
  const status: Filter = (FLIGHT_STATUSES as readonly string[]).includes(statusParam)
    ? (statusParam as FlightStatus)
    : 'all';
  const page = Math.max(1, Number(raw.page) || 1);

  const flights = await serverApi<Page<Flight>>(`/airlines/${airlineId}/flights`, {
    query: { status: status === 'all' ? undefined : status, page, limit: 10 },
  });

  const href = (s: Filter, p = 1) => {
    const params = new URLSearchParams();
    if (s !== 'all') params.set('status', s);
    if (p > 1) params.set('page', String(p));
    const qs = params.toString();
    return `/moderator/airline/flights${qs ? `?${qs}` : ''}`;
  };
  const now = Date.now();

  return (
    <>
      <PageHeader
        title="Flights"
        description="Times are local to each airport. Flights become Departed automatically at departure."
        actions={
          <ButtonLink href="/moderator/airline/flights/new" icon={<PlusIcon className="size-4" />}>
            New flight
          </ButtonLink>
        }
      />

      <Tabs<Filter>
        label="Flight status"
        value={status}
        hrefFor={(s) => href(s)}
        items={[{ value: 'all', label: 'All' }, ...FLIGHT_STATUSES.map((s) => ({ value: s as Filter, label: s }))]}
      />

      {flights.items.length ? (
        <>
          <Table>
            <THead>
              <tr>
                <TH>Flight</TH>
                <TH>Route</TH>
                <TH>Departs (local)</TH>
                <TH>Arrives (local)</TH>
                <TH>Seats left</TH>
                <TH>Status</TH>
                <TH className="text-right">Actions</TH>
              </tr>
            </THead>
            <TBody>
              {flights.items.map((f) => {
                const capacity = f.cabins.reduce((sum, c) => sum + c.capacity, 0);
                const left = f.cabins.reduce((sum, c) => sum + c.available, 0);
                const editable = f.status === 'Scheduled' && new Date(f.departureAt).getTime() > now;
                return (
                  <TR key={f.id}>
                    <TD>
                      <Link
                        href={`/moderator/airline/flights/${f.id}`}
                        className="font-semibold text-brand hover:underline"
                      >
                        {f.flightNumber}
                      </Link>
                    </TD>
                    <TD className="whitespace-nowrap">
                      {f.origin} → {f.destination}
                      <span className="block text-xs text-ink-soft">{formatDuration(f.durationMinutes)}</span>
                    </TD>
                    <TD className="whitespace-nowrap">{formatDateTime(f.departureAt, f.originTimezone)}</TD>
                    <TD className="whitespace-nowrap">{formatDateTime(f.arrivalAt, f.destinationTimezone)}</TD>
                    <TD className="whitespace-nowrap">{f.status === 'Scheduled' ? `${left} of ${capacity}` : '—'}</TD>
                    <TD>
                      <FlightStatusBadge status={f.status} />
                    </TD>
                    <TD>
                      <div className="flex justify-end gap-2">
                        <ButtonLink href={`/moderator/airline/flights/${f.id}/bookings`} variant="secondary" size="sm">
                          Bookings
                        </ButtonLink>
                        {editable && (
                          <>
                            <ButtonLink href={`/moderator/airline/flights/${f.id}`} variant="secondary" size="sm">
                              Edit
                            </ButtonLink>
                            <CancelFlightButton flightId={f.id} flightNumber={f.flightNumber} />
                          </>
                        )}
                      </div>
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
          <Pagination page={flights.page} totalPages={flights.totalPages} hrefFor={(p) => href(status, p)} />
        </>
      ) : (
        <EmptyState
          icon={<PlaneIcon className="size-6" />}
          title={status === 'all' ? 'No flights yet' : `No ${status.toLowerCase()} flights`}
          description={
            status === 'all'
              ? 'Create your first flight with its cabins, prices and seats.'
              : 'Flights with this status will appear here.'
          }
          action={
            status === 'all' ? (
              <ButtonLink href="/moderator/airline/flights/new">Create a flight</ButtonLink>
            ) : undefined
          }
        />
      )}
    </>
  );
}
