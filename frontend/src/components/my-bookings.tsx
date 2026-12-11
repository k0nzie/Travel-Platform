'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  BedIcon,
  BookingStatusBadge,
  Button,
  ButtonLink,
  EmptyState,
  ErrorState,
  Field,
  LoadingState,
  PageHeader,
  Pagination,
  PlaneIcon,
  Select,
  Tabs,
  Ticket,
} from '@/components/ui';
import { api } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errors';
import type { BookingStatus, Page } from '@/lib/api/types';
import { formatDate, formatMoney, pluralize } from '@/lib/format';

/**
 * Person 3: My bookings (FLT-25, HTL-20). Flights and hotel stays together, split into
 * Upcoming / Past / Cancelled by the backend's `scope`, 10 per page (GEN-05).
 */

type Scope = 'upcoming' | 'past' | 'cancelled';
type Kind = 'all' | 'flights' | 'stays';
type Flight = {
  id: string;
  reference: string;
  status: BookingStatus;
  totalMinor: number;
  currency: string;
  departureAt: string;
  legs: {
    flightNumber: string;
    origin: { iataCode: string; cityName: string };
    destination: { iataCode: string; cityName: string };
  }[];
};
type Hotel = {
  id: string;
  reference: string;
  status: BookingStatus;
  totalMinor: number;
  currency: string;
  hotelName: string;
  checkIn: string;
  checkOut: string;
  guestCount: number;
};
type Row = { type: 'flight'; item: Flight; date: string } | { type: 'hotel'; item: Hotel; date: string };

const PAGE_SIZE = 10;
const EMPTY: Record<Scope, string> = {
  upcoming: 'No upcoming trips',
  past: 'No past trips yet',
  cancelled: 'No cancelled bookings',
};

export function MyBookings() {
  const [scope, setScope] = useState<Scope>('upcoming');
  const [kind, setKind] = useState<Kind>('all');
  const [page, setPage] = useState(1);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [hotels, setHotels] = useState<Hotel[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    setBusy(true);
    setError('');
    const query = { scope, page: 1, limit: 100 };
    Promise.all([
      api.get<Page<Flight>>('/flight-bookings', { query }),
      api.get<Page<Hotel>>('/hotel-bookings', { query }),
    ])
      .then(([flightPage, hotelPage]) => {
        if (!active) return;
        setFlights(flightPage.items ?? []);
        setHotels(hotelPage.items ?? []);
      })
      .catch((reason) => active && setError(errorMessage(reason)))
      .finally(() => active && setBusy(false));
    return () => {
      active = false;
    };
  }, [scope, version]);

  const rows = useMemo<Row[]>(() => {
    const all: Row[] = [
      ...(kind !== 'stays' ? flights.map((item) => ({ type: 'flight' as const, item, date: item.departureAt })) : []),
      ...(kind !== 'flights' ? hotels.map((item) => ({ type: 'hotel' as const, item, date: item.checkIn })) : []),
    ];
    return all.sort((a, b) => (scope === 'upcoming' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)));
  }, [flights, hotels, kind, scope]);

  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const visible = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <>
      <PageHeader
        title="My bookings"
        description="Your flights and hotel stays in one place."
        actions={
          <>
            <ButtonLink href="/flights" variant="secondary" icon={<PlaneIcon className="size-4" />}>
              Search flights
            </ButtonLink>
            <ButtonLink href="/hotels" variant="secondary" icon={<BedIcon className="size-4" />}>
              Search hotels
            </ButtonLink>
          </>
        }
      />

      <div className="flex flex-wrap items-end justify-between gap-x-6">
        <Tabs
          label="Booking status"
          className="flex-1"
          value={scope}
          onChange={(v) => {
            setScope(v);
            setPage(1);
          }}
          items={[
            { value: 'upcoming', label: 'Upcoming' },
            { value: 'past', label: 'Past' },
            { value: 'cancelled', label: 'Cancelled' },
          ]}
        />
        <Field label="Show" hideLabel className="mb-6 w-40">
          <Select
            value={kind}
            onChange={(e) => {
              setKind(e.target.value as Kind);
              setPage(1);
            }}
          >
            <option value="all">Flights and stays</option>
            <option value="flights">Flights only</option>
            <option value="stays">Stays only</option>
          </Select>
        </Field>
      </div>

      {busy ? (
        <LoadingState label="Loading your bookings…" />
      ) : error ? (
        <ErrorState message={error} action={<Button onClick={() => setVersion((v) => v + 1)}>Try again</Button>} />
      ) : !rows.length ? (
        <EmptyState
          title={EMPTY[scope]}
          description={
            scope === 'upcoming'
              ? 'Book a flight or a hotel and it will appear here.'
              : 'Bookings move here when the trip is over or cancelled.'
          }
          action={scope === 'upcoming' && <ButtonLink href="/flights">Find a flight</ButtonLink>}
        />
      ) : (
        <>
          <ul className="flex flex-col gap-4">
            {visible.map((row) => (
              <li key={`${row.type}-${row.item.id}`}>
                <BookingTicket row={row} />
              </li>
            ))}
          </ul>
          <Pagination page={page} totalPages={totalPages} onPageChange={setPage} />
        </>
      )}
    </>
  );
}

function BookingTicket({ row }: { row: Row }) {
  const { item } = row;
  const isFlight = row.type === 'flight';
  return (
    <Ticket
      stub={
        <div className="flex h-full flex-col items-start gap-2">
          <p className="text-sm text-ink-soft">Reference</p>
          <p className="font-display text-2xl font-bold tracking-wide">{item.reference}</p>
          <BookingStatusBadge status={item.status} />
          <p className="mt-auto pt-2 text-lg font-semibold">{formatMoney(item.totalMinor, item.currency)}</p>
          <ButtonLink href={`/bookings/${row.type}/${item.id}`} size="sm" variant="secondary">
            View details
          </ButtonLink>
        </div>
      }
    >
      <p className="flex items-center gap-2 text-sm text-ink-soft">
        {isFlight ? <PlaneIcon className="size-4" /> : <BedIcon className="size-4" />}
        {isFlight ? 'Flight' : 'Hotel stay'}
      </p>
      {row.type === 'flight' ? (
        <>
          <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1">
            {row.item.legs.map((leg, i) => (
              <p key={`${leg.flightNumber}-${i}`} className="font-display text-3xl font-bold">
                {leg.origin.iataCode} → {leg.destination.iataCode}
              </p>
            ))}
          </div>
          <p className="mt-1 text-ink-soft">
            {row.item.legs.map((l) => `${l.origin.cityName} to ${l.destination.cityName}`).join(', then ')}
          </p>
          <p className="mt-3 text-sm text-ink-soft">
            Departs {formatDate(row.item.departureAt)}. {row.item.legs.length === 2 ? 'Round trip' : 'One way'},{' '}
            {row.item.legs.map((l) => l.flightNumber).join(' and ')}.
          </p>
        </>
      ) : (
        <>
          <p className="mt-2 text-2xl font-semibold">{row.item.hotelName}</p>
          <p className="mt-3 text-sm text-ink-soft">
            {formatDate(row.item.checkIn)} to {formatDate(row.item.checkOut)}, {pluralize(row.item.guestCount, 'guest')}
          </p>
        </>
      )}
    </Ticket>
  );
}
