import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PLATFORM_CURRENCY } from '@/components/hotels/format';
import { getAssignedHotelId, NoHotelAssigned } from '@/components/hotels/moderator/assigned-hotel';
import {
  RoomAvailability,
  RoomBlocks,
  RoomDangerZone,
  RoomDetailsForm,
} from '@/components/hotels/moderator/room-editor';
import type { ManagedRoom } from '@/components/hotels/types';
import { Alert, Badge, PageHeader } from '@/components/ui';
import { ApiError } from '@/lib/api/errors';
import { serverApi } from '@/lib/api/server';
import { formatMoney, pluralize } from '@/lib/format';

export const metadata: Metadata = { title: 'Room' };

const OBJECT_ID = /^[a-f\d]{24}$/i;

/** Person 4: one room — details (HTL-03), bookable dates (HTL-04), blocks (HTL-05), deactivate/delete (HTL-06). */
export default async function HotelRoomPage({ params }: { params: Promise<{ roomId: string }> }) {
  const { roomId } = await params;
  if (!OBJECT_ID.test(roomId)) notFound();
  const hotelId = await getAssignedHotelId();
  if (!hotelId) return <NoHotelAssigned />;

  let room: ManagedRoom;
  try {
    room = await serverApi<ManagedRoom>(`/hotels/${hotelId}/rooms/${roomId}/details`);
  } catch (error) {
    if (error instanceof ApiError && error.isNotFound) notFound();
    throw error;
  }
  const active = room.status === 'active';

  return (
    <>
      <PageHeader
        back={{ href: '/moderator/hotel/rooms', label: 'All rooms' }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            Room {room.roomLabel}
            <Badge tone={active ? 'success' : 'neutral'}>{active ? 'Active' : 'Deactivated'}</Badge>
          </span>
        }
        description={`${room.roomType} · ${pluralize(room.beds, 'bed')} · sleeps ${room.maxOccupancy} · ${formatMoney(
          room.pricePerNightMinor,
          PLATFORM_CURRENCY,
        )} a night`}
      />
      <div className="flex flex-col gap-6">
        {!active && (
          <Alert tone="info" title="This room is deactivated">
            It no longer appears in search and cannot be changed. Its past bookings are kept.
          </Alert>
        )}
        <RoomDetailsForm key={`d-${room.updatedAt}`} room={room} />
        <RoomAvailability room={room} />
        <RoomBlocks room={room} />
        <RoomDangerZone room={room} />
      </div>
    </>
  );
}
