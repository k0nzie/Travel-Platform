import type { Metadata } from 'next';
import Link from 'next/link';
import { PLATFORM_CURRENCY } from '@/components/hotels/format';
import { AddRoomButton } from '@/components/hotels/moderator/add-room-button';
import { getAssignedHotelId, NoHotelAssigned } from '@/components/hotels/moderator/assigned-hotel';
import type { ManagedRoom } from '@/components/hotels/types';
import {
  Badge,
  BedIcon,
  EmptyState,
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
import { formatDate, formatMoney, pluralize } from '@/lib/format';

export const metadata: Metadata = { title: 'Rooms' };

/** The next bookable range that has not ended. */
function nextRange(room: ManagedRoom) {
  const today = new Date().toISOString().slice(0, 10);
  return room.availabilityRanges.find((r) => r.endDate > today) ?? null;
}

/** Person 4: the hotel's rooms (HTL-03…06). Each row opens the room's own page. */
export default async function HotelRoomsPage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const hotelId = await getAssignedHotelId();
  if (!hotelId) return <NoHotelAssigned />;
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const rooms = await serverApi<Page<ManagedRoom>>(`/hotels/${hotelId}/rooms`, { query: { page, limit: 10 } });

  return (
    <>
      <PageHeader
        title="Rooms"
        description="Every room is booked on its own. Open a room to set its dates, block it or remove it."
        actions={<AddRoomButton hotelId={hotelId} />}
      />
      {rooms.total ? (
        <div className="flex flex-col gap-4">
          <Table>
            <THead>
              <tr>
                <TH>Room</TH>
                <TH>Type</TH>
                <TH>Sleeps</TH>
                <TH>Price per night</TH>
                <TH>Bookable</TH>
                <TH>Status</TH>
              </tr>
            </THead>
            <TBody>
              {rooms.items.map((room) => {
                const range = nextRange(room);
                return (
                  <TR key={room.id}>
                    <TD>
                      <Link
                        href={`/moderator/hotel/rooms/${room.id}`}
                        className="font-semibold text-brand hover:underline"
                      >
                        {room.roomLabel}
                      </Link>
                    </TD>
                    <TD>
                      {room.roomType}
                      <span className="block text-xs text-ink-soft">{pluralize(room.beds, 'bed')}</span>
                    </TD>
                    <TD>{pluralize(room.maxOccupancy, 'guest')}</TD>
                    <TD>{formatMoney(room.pricePerNightMinor, PLATFORM_CURRENCY)}</TD>
                    <TD>
                      {range ? (
                        `${formatDate(range.startDate)} – ${formatDate(range.endDate)}`
                      ) : (
                        <span className="text-signal-ink">No upcoming dates</span>
                      )}
                    </TD>
                    <TD>
                      <Badge tone={room.status === 'active' ? 'success' : 'neutral'}>
                        {room.status === 'active' ? 'Active' : 'Deactivated'}
                      </Badge>
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
          <Pagination
            page={rooms.page}
            totalPages={rooms.totalPages}
            hrefFor={(p) => `/moderator/hotel/rooms?page=${p}`}
          />
        </div>
      ) : (
        <EmptyState
          icon={<BedIcon className="size-6" />}
          title="No rooms yet"
          description="Add your first room with its type, beds, occupancy and price, then publish the dates it can be booked."
          action={<AddRoomButton hotelId={hotelId} />}
        />
      )}
    </>
  );
}
