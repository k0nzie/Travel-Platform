import type { Metadata } from 'next';
import { loadAssignedHotel, NoHotelAssigned } from '@/components/hotels/moderator/assigned-hotel';
import { HotelPoliciesForm } from '@/components/hotels/moderator/hotel-policies-form';
import { HotelPhotos, HotelProfileForm } from '@/components/hotels/moderator/hotel-profile-form';
import { ButtonLink, PageHeader } from '@/components/ui';

export const metadata: Metadata = { title: 'Hotel profile and policies' };

/** Person 4: hotel profile and photos (HTL-01), check-in/out times (HTL-09), refund tiers (HTL-10). */
export default async function HotelProfilePage() {
  const hotel = await loadAssignedHotel();
  if (!hotel) return <NoHotelAssigned />;

  return (
    <>
      <PageHeader
        title="Hotel profile and policies"
        description="Travellers see all of this on your hotel page."
        actions={
          <ButtonLink href={`/hotels/${hotel.id}`} variant="secondary">
            View hotel page
          </ButtonLink>
        }
      />
      <div className="flex flex-col gap-6">
        <HotelProfileForm key={hotel.updatedAt} hotel={hotel} />
        <HotelPhotos hotelId={hotel.id} photos={hotel.photos} />
        <HotelPoliciesForm key={`p-${hotel.updatedAt}`} hotel={hotel} />
      </div>
    </>
  );
}
