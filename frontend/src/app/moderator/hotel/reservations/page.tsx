import type { Metadata } from 'next';
import Link from 'next/link';
import { getAssignedHotelId, NoHotelAssigned } from '@/components/hotels/moderator/assigned-hotel';
import type { StaffReservation } from '@/components/hotels/types';
import {
  BookingStatusBadge,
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
import type { BookingStatus, Page } from '@/lib/api/types';
import { cn } from '@/lib/cn';
import { formatDate, formatMoney, pluralize } from '@/lib/format';

export const metadata: Metadata = { title: 'Reservations' };

const FILTERS: Array<{ value: BookingStatus | ''; label: string }> = [
  { value: '', label: 'All' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'pending_payment', label: 'Awaiting payment' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'expired', label: 'Expired' },
];

/** Person 4, HTL-22: every reservation at the assigned hotel, newest first. */
export default async function HotelReservationsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; page?: string }>;
}) {
  const hotelId = await getAssignedHotelId();
  if (!hotelId) return <NoHotelAssigned />;
  const sp = await searchParams;
  const status = FILTERS.find((f) => f.value && f.value === sp.status)?.value ?? '';
  const page = Math.max(1, Number(sp.page) || 1);
  const reservations = await serverApi<Page<StaffReservation>>(`/hotels/${hotelId}/reservations`, {
    query: { status, page, limit: 15 },
  });
  const href = (q: { status?: string; page?: number }) => {
    const params = new URLSearchParams();
    const s = q.status ?? status;
    if (s) params.set('status', s);
    if (q.page && q.page > 1) params.set('page', String(q.page));
    const query = params.toString();
    return `/moderator/hotel/reservations${query ? `?${query}` : ''}`;
  };

  return (
    <>
      <PageHeader title="Reservations" description="Who is staying, when, and in which rooms." />

      <nav aria-label="Filter by status" className="mb-5 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f.label}
            href={href({ status: f.value })}
            aria-current={f.value === status ? 'page' : undefined}
            className={cn(
              'rounded-full border px-3 py-1 text-sm font-semibold',
              f.value === status
                ? 'border-brand bg-brand-soft text-brand-ink'
                : 'border-line text-ink-soft hover:border-line-strong hover:text-ink',
            )}
          >
            {f.label}
          </Link>
        ))}
      </nav>

      {reservations.items.length ? (
        <div className="flex flex-col gap-4">
          <Table>
            <THead>
              <tr>
                <TH>Reference</TH>
                <TH>Guest</TH>
                <TH>Stay</TH>
                <TH>Rooms</TH>
                <TH>Total</TH>
                <TH>Status</TH>
              </tr>
            </THead>
            <TBody>
              {reservations.items.map((r) => (
                <TR key={r.id}>
                  <TD>
                    <span className="font-semibold whitespace-nowrap text-ink">{r.reference}</span>
                    <span className="block text-xs text-ink-soft">Booked {formatDate(r.createdAt)}</span>
                  </TD>
                  <TD>
                    {r.guest.name ?? 'Unknown guest'}
                    {r.guest.email && <span className="block text-xs text-ink-soft">{r.guest.email}</span>}
                  </TD>
                  <TD>
                    {formatDate(r.checkIn)} – {formatDate(r.checkOut)}
                    <span className="block text-xs text-ink-soft">{pluralize(r.guestCount, 'guest')}</span>
                  </TD>
                  <TD>
                    <ul>
                      {r.rooms.map((room) => (
                        <li key={room.roomId}>
                          {room.roomLabel}
                          <span className="text-xs text-ink-soft">
                            {' · '}
                            {pluralize(room.adults, 'adult')}
                            {room.childrenAges.length > 0 &&
                              `, ${pluralize(room.childrenAges.length, 'child', 'children')}`}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </TD>
                  <TD>{formatMoney(r.totalMinor, r.currency)}</TD>
                  <TD>
                    <BookingStatusBadge status={r.status} />
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
          <Pagination
            page={reservations.page}
            totalPages={reservations.totalPages}
            hrefFor={(p) => href({ page: p })}
          />
        </div>
      ) : (
        <EmptyState
          icon={<InboxIcon className="size-6" />}
          title={status ? 'No reservations with this status' : 'No reservations yet'}
          description={status ? 'Try another status.' : 'Bookings for your hotel will appear here.'}
        />
      )}
    </>
  );
}
