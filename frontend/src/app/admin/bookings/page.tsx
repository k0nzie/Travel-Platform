import type { Metadata } from 'next';
import type { AdminBooking } from '@/components/admin/types';
import {
  Alert,
  Badge,
  BookingStatusBadge,
  Button,
  CalendarIcon,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Pagination,
  Select,
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from '@/components/ui';
import { serverApi } from '@/lib/api/server';
import type { BookingStatus, Page } from '@/lib/api/types';
import { formatDate, formatMoney, pluralize } from '@/lib/format';

export const metadata: Metadata = { title: 'All bookings' };

const STATUSES: Array<{ value: BookingStatus; label: string }> = [
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'pending_payment', label: 'Awaiting payment' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'expired', label: 'Expired' },
];
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Person 6B — ACC-17: every flight and hotel booking on the platform, read-only.
 * Filters: booking type, status, and the date range the booking was created in.
 * Dynamic SSR: private admin data, always fresh; filters live in the URL.
 */
export default async function AdminBookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ type?: string; status?: string; from?: string; to?: string; page?: string }>;
}) {
  const sp = await searchParams;
  const type = sp.type === 'flight' || sp.type === 'hotel' ? sp.type : '';
  const status = STATUSES.find((s) => s.value === sp.status)?.value ?? '';
  const from = sp.from && ISO_DATE.test(sp.from) ? sp.from : '';
  const to = sp.to && ISO_DATE.test(sp.to) ? sp.to : '';
  const page = Math.max(1, Number(sp.page) || 1);
  // Same rule as the backend, checked here so the admin gets a clear message instead of an error page.
  const rangeError = from && to && from > to ? '“From” must be on or before “To”.' : null;

  const bookings = rangeError
    ? null
    : await serverApi<Page<AdminBooking>>('/admin/bookings', { query: { type, status, from, to, page, limit: 10 } });

  const href = (p: number) => {
    const params = new URLSearchParams();
    if (type) params.set('type', type);
    if (status) params.set('status', status);
    if (from) params.set('from', from);
    if (to) params.set('to', to);
    if (p > 1) params.set('page', String(p));
    const query = params.toString();
    return `/admin/bookings${query ? `?${query}` : ''}`;
  };
  const filtered = Boolean(type || status || from || to);

  return (
    <>
      <PageHeader title="All bookings" description="Every flight and hotel booking on the platform. Read-only." />

      <form method="get" className="mb-6 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_auto]">
        <Field label="Type">
          <Select name="type" defaultValue={type}>
            <option value="">Flights and hotels</option>
            <option value="flight">Flights</option>
            <option value="hotel">Hotels</option>
          </Select>
        </Field>
        <Field label="Status">
          <Select name="status" defaultValue={status}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Booked from">
          <Input type="date" name="from" defaultValue={from} />
        </Field>
        <Field label="Booked to">
          <Input type="date" name="to" defaultValue={to} />
        </Field>
        <Button type="submit">Filter</Button>
      </form>

      {rangeError && <Alert tone="danger">{rangeError}</Alert>}

      {bookings &&
        (bookings.items.length ? (
          <>
            <Table>
              <THead>
                <tr>
                  <TH>Reference</TH>
                  <TH>Customer</TH>
                  <TH>Details</TH>
                  <TH>Total</TH>
                  <TH>Status</TH>
                  <TH>Booked</TH>
                </tr>
              </THead>
              <TBody>
                {bookings.items.map((b) => (
                  <TR key={`${b.bookingType}-${b.id}`}>
                    <TD>
                      <span className="font-semibold whitespace-nowrap text-ink">{b.reference}</span>
                      <span className="mt-1 block">
                        <Badge tone={b.bookingType === 'flight' ? 'info' : 'brand'}>{b.bookingType}</Badge>
                      </span>
                    </TD>
                    <TD>
                      {b.userId?.name ?? 'Deleted account'}
                      {b.userId?.email && <span className="block text-xs text-ink-soft">{b.userId.email}</span>}
                    </TD>
                    <TD>
                      <BookingDetails booking={b} />
                    </TD>
                    <TD className="whitespace-nowrap">{formatMoney(b.totalMinor, b.currency)}</TD>
                    <TD>
                      <BookingStatusBadge status={b.status} />
                    </TD>
                    <TD className="whitespace-nowrap">{formatDate(b.createdAt)}</TD>
                  </TR>
                ))}
              </TBody>
            </Table>
            <Pagination page={bookings.page} totalPages={bookings.totalPages} hrefFor={href} />
          </>
        ) : (
          <EmptyState
            icon={<CalendarIcon className="size-6" />}
            title={filtered ? 'No bookings match' : 'No bookings yet'}
            description={filtered ? 'Try different filters.' : 'Bookings will appear here once travellers book.'}
          />
        ))}
    </>
  );
}

function BookingDetails({ booking }: { booking: AdminBooking }) {
  if (booking.bookingType === 'hotel') {
    return (
      <>
        {booking.hotelName}
        <span className="block text-xs text-ink-soft">
          {formatDate(booking.checkIn)} – {formatDate(booking.checkOut)} ·{' '}
          {pluralize(booking.rooms?.length ?? 0, 'room')}
        </span>
      </>
    );
  }
  const legs = booking.legs ?? [];
  if (!legs.length) return <span className="text-ink-soft">—</span>;
  const first = legs[0];
  return (
    <>
      {first.origin.iataCode} → {first.destination.iataCode}
      {legs.length > 1 && <span className="text-xs text-ink-soft"> (round trip)</span>}
      <span className="block text-xs text-ink-soft">
        {first.airlineName} {first.flightNumber} · {formatDate(first.departureAt)}
      </span>
    </>
  );
}
