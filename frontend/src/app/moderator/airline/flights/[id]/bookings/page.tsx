import type { Metadata } from 'next';
import { Suspense } from 'react';
import { FlightStatusBadge } from '@/components/flights/flight-status-badge';
import { FlightBookingsFilters } from '@/components/flights/moderator/flight-bookings-filters';
import { loadOwnFlight } from '@/components/flights/moderator/load-own-flight';
import { BOOKING_FILTER_KEYS, type FlightBookingRow } from '@/components/flights/types';
import {
  BookingStatusBadge,
  Card,
  CardBody,
  EmptyState,
  InboxIcon,
  PageHeader,
  Pagination,
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from '@/components/ui';
import { serverApi } from '@/lib/api/server';
import type { Page } from '@/lib/api/types';
import { formatDate, formatDateTime } from '@/lib/format';

export const metadata: Metadata = { title: 'Flight bookings' };

/**
 * Person 2: FLT-29 bookings for one flight: seats left per cabin, the passenger list with filters,
 * and a CSV export. Passports and dates of birth are never sent to this page.
 */
export default async function FlightBookingsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const raw = await searchParams;
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) || undefined;
  const filters = Object.fromEntries(BOOKING_FILTER_KEYS.map((k) => [k, first(raw[k])]));
  const page = Math.max(1, Number(first(raw.page)) || 1);

  const flight = await loadOwnFlight(id);
  const bookings = await serverApi<Page<FlightBookingRow>>(`/flights/${id}/bookings`, {
    query: { ...filters, page, limit: 10 },
  });

  const hrefFor = (p: number) => {
    const next = new URLSearchParams(Object.entries(filters).filter((entry): entry is [string, string] => !!entry[1]));
    next.set('page', String(p));
    return `/moderator/airline/flights/${id}/bookings?${next.toString()}`;
  };
  const filtered = Object.values(filters).some(Boolean);

  return (
    <>
      <PageHeader
        back={{ href: `/moderator/airline/flights/${id}`, label: flight.flightNumber }}
        title="Bookings"
        description={`${flight.flightNumber} · ${flight.origin} → ${flight.destination} · ${formatDateTime(
          flight.departureAt,
          flight.originTimezone,
        )} local time`}
        actions={<FlightStatusBadge status={flight.status} />}
      />

      <section aria-labelledby="seats-heading" className="mb-8">
        <h2 id="seats-heading" className="mb-3 text-lg font-semibold text-ink">
          Seats left per cabin
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {flight.cabins.map((c) => (
            <Card key={c.id}>
              <CardBody>
                <p className="text-sm font-semibold text-ink">{c.cabin}</p>
                <p className="mt-1 font-display text-3xl font-bold text-ink">
                  {c.available}
                  <span className="text-base font-normal text-ink-soft"> / {c.capacity}</span>
                </p>
                <p className="mt-1 text-xs text-ink-soft">
                  {c.booked} booked · {c.held} on hold
                </p>
              </CardBody>
            </Card>
          ))}
        </div>
      </section>

      <Suspense>
        <FlightBookingsFilters flightId={flight.id} flightNumber={flight.flightNumber} />
      </Suspense>

      {bookings.items.length ? (
        <>
          <Table>
            <THead>
              <tr>
                <TH>Reference</TH>
                <TH>Passengers</TH>
                <TH>Cabin</TH>
                <TH>Seats</TH>
                <TH>Status</TH>
                <TH>Booked on</TH>
              </tr>
            </THead>
            <TBody>
              {bookings.items.map((b) => (
                <TR key={b.id}>
                  <TD className="font-mono font-semibold">{b.reference}</TD>
                  <TD>
                    <ul>
                      {b.passengerNames.map((name, i) => (
                        <li key={`${name}-${i}`}>{name}</li>
                      ))}
                    </ul>
                  </TD>
                  <TD>{b.cabin}</TD>
                  <TD>{b.seats}</TD>
                  <TD>
                    <BookingStatusBadge status={b.status} />
                  </TD>
                  <TD className="whitespace-nowrap">{formatDate(b.createdAt)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
          <Pagination page={bookings.page} totalPages={bookings.totalPages} hrefFor={hrefFor} />
        </>
      ) : (
        <EmptyState
          icon={<InboxIcon className="size-6" />}
          title={filtered ? 'No bookings match these filters' : 'No bookings yet'}
          description={
            filtered
              ? 'Try another reference, status, cabin or date range.'
              : 'Confirmed, completed and cancelled bookings for this flight will appear here.'
          }
        />
      )}
    </>
  );
}
