import type { Metadata } from 'next';
import Link from 'next/link';
import { addDays, formatRating } from '@/components/hotels/format';
import { StarClass } from '@/components/hotels/hotel-bits';
import { AddRoomButton } from '@/components/hotels/moderator/add-room-button';
import { loadAssignedHotel, NoHotelAssigned } from '@/components/hotels/moderator/assigned-hotel';
import type { ManagedRoom, RoomStatusPage, StaffReservation } from '@/components/hotels/types';
import {
  Alert,
  BookingStatusBadge,
  ButtonLink,
  Card,
  CardBody,
  EmptyState,
  InboxIcon,
  PageHeader,
  Table,
  TBody,
  TD,
  TH,
  THead,
  TR,
} from '@/components/ui';
import { serverApi } from '@/lib/api/server';
import type { Page } from '@/lib/api/types';
import { formatDate, pluralize, todayIso } from '@/lib/format';

export const metadata: Metadata = { title: 'Your hotel' };

/** Person 4: hotel moderator overview — what needs doing and the latest confirmed reservations. */
export default async function HotelDashboardPage() {
  const hotel = await loadAssignedHotel();
  if (!hotel) return <NoHotelAssigned />;

  const today = todayIso();
  const [rooms, confirmed, tonight] = await Promise.all([
    serverApi<Page<ManagedRoom>>(`/hotels/${hotel.id}/rooms`, { query: { limit: 1 } }),
    serverApi<Page<StaffReservation>>(`/hotels/${hotel.id}/reservations`, {
      query: { status: 'confirmed', limit: 5 },
    }),
    // Tonight's status for up to 100 rooms (the API's page limit) is enough for a quick figure.
    serverApi<RoomStatusPage>(`/hotels/${hotel.id}/rooms/status`, {
      query: { startDate: today, endDate: addDays(today, 1), limit: 100 },
    }),
  ]);
  const bookedTonight = tonight.items.filter((r) => r.days[0]?.status === 'Booked').length;
  const missing = [
    (!hotel.checkInTime || !hotel.checkOutTime) && 'check-in and check-out times',
    !hotel.cancellationTiers.length && 'refund tiers',
    !hotel.photos.length && 'photos',
  ].filter((item): item is string => !!item);
  const missingText =
    missing.length > 1 ? `${missing.slice(0, -1).join(', ')} and ${missing[missing.length - 1]}` : missing[0];

  return (
    <>
      <PageHeader
        title={hotel.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <StarClass stars={hotel.starClass} />
            {hotel.cityName}, {hotel.countryCode}
          </span>
        }
        actions={
          <ButtonLink href={`/hotels/${hotel.id}`} variant="secondary">
            View hotel page
          </ButtonLink>
        }
      />

      <div className="flex flex-col gap-6">
        {hotel.status === 'inactive' && (
          <Alert tone="danger" title="Your hotel is deactivated">
            An administrator has deactivated it. It is hidden from search and cannot be booked.
          </Alert>
        )}
        {missing.length > 0 && (
          <Alert
            tone="signal"
            title="Finish your hotel page"
            action={
              <ButtonLink href="/moderator/hotel/profile" variant="secondary" size="sm">
                Edit profile and policies
              </ButtonLink>
            }
          >
            Travellers see these before they book. You have not added {missingText} yet.
          </Alert>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: 'Rooms', value: String(rooms.total) },
            { label: 'Booked tonight', value: `${bookedTonight} of ${tonight.total}` },
            { label: 'Confirmed reservations', value: String(confirmed.total) },
            { label: 'Guest rating', value: formatRating(hotel.averageRating, hotel.ratingsCount) },
          ].map((stat) => (
            <Card key={stat.label}>
              <CardBody>
                <p className="text-sm text-ink-soft">{stat.label}</p>
                <p className="mt-1 font-display text-2xl font-bold text-ink">{stat.value}</p>
              </CardBody>
            </Card>
          ))}
        </div>

        {rooms.total === 0 && (
          <EmptyState
            title="Add your first room"
            description="Travellers can book your hotel once it has rooms with bookable dates."
            action={<AddRoomButton hotelId={hotel.id} />}
          />
        )}

        <section aria-labelledby="latest-reservations">
          <div className="mb-3 flex items-end justify-between gap-4">
            <h2 id="latest-reservations" className="text-lg font-semibold text-ink">
              Latest confirmed reservations
            </h2>
            <Link href="/moderator/hotel/reservations" className="text-sm font-semibold text-brand hover:underline">
              All reservations
            </Link>
          </div>
          {confirmed.items.length ? (
            <Table>
              <THead>
                <tr>
                  <TH>Reference</TH>
                  <TH>Guest</TH>
                  <TH>Stay</TH>
                  <TH>Rooms</TH>
                  <TH>Status</TH>
                </tr>
              </THead>
              <TBody>
                {confirmed.items.map((r) => (
                  <TR key={r.id}>
                    <TD className="font-semibold whitespace-nowrap text-ink">{r.reference}</TD>
                    <TD>{r.guest.name ?? 'Unknown guest'}</TD>
                    <TD>
                      {formatDate(r.checkIn)} – {formatDate(r.checkOut)}
                    </TD>
                    <TD>
                      {r.rooms.map((room) => room.roomLabel).join(', ')}
                      <span className="block text-xs text-ink-soft">{pluralize(r.guestCount, 'guest')}</span>
                    </TD>
                    <TD>
                      <BookingStatusBadge status={r.status} />
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          ) : (
            <EmptyState
              icon={<InboxIcon className="size-6" />}
              title="No confirmed reservations yet"
              description="Paid bookings for your hotel will appear here."
            />
          )}
        </section>
      </div>
    </>
  );
}
