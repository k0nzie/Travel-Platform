import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import { Container, PageSection } from '@/components/layout/container';
import { isIsoDay } from '@/components/hotels/format';
import { CancellationPolicy, RatingBadge, StarClass, timeOrDash } from '@/components/hotels/hotel-bits';
import { HotelReviewList } from '@/components/hotels/hotel-review-list';
import { RoomSelector } from '@/components/hotels/room-selector';
import { StayPicker } from '@/components/hotels/stay-picker';
import type { Hotel, HotelReviewsPage } from '@/components/hotels/types';
import {
  Alert,
  Badge,
  Card,
  CardBody,
  CardHeader,
  CheckIcon,
  ClockIcon,
  DetailList,
  ImageIcon,
  PageHeader,
} from '@/components/ui';
import { ApiError, errorMessage } from '@/lib/api/errors';
import { serverApi } from '@/lib/api/server';
import { formatDate, pluralize } from '@/lib/format';

type RawParams = Record<string, string | string[] | undefined>;
const one = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() || undefined;

async function loadHotel(id: string, stay?: { checkIn: string; checkOut: string }) {
  try {
    return await serverApi<Hotel>(`/hotels/${id}`, { auth: false, query: stay });
  } catch (error) {
    if (error instanceof ApiError && (error.isNotFound || error.status === 400) && !stay) notFound();
    throw error;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  try {
    const hotel = await serverApi<Hotel>(`/hotels/${id}`, { auth: false });
    return {
      title: hotel.name,
      description:
        `${hotel.starClass}-star hotel in ${hotel.cityName}, ${hotel.countryCode}. ${hotel.description ?? ''}`.trim(),
    };
  } catch {
    return { title: 'Hotel' };
  }
}

/**
 * Person 4: hotel details (HTL-02, HTL-24) with the rooms free for the chosen dates (HTL-15)
 * and room selection (HTL-16). Dynamic SSR from the URL: /hotels/:id?checkIn=…&checkOut=….
 */
export default async function HotelPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<RawParams>;
}) {
  const { id } = await params;
  const raw = await searchParams;
  const checkIn = one(raw.checkIn);
  const checkOut = one(raw.checkOut);
  const guests = Number(one(raw.guests)) || undefined;
  const rooms = Number(one(raw.rooms)) || undefined;
  const reviewsPage = Math.max(1, Number(one(raw.reviewsPage)) || 1);
  const stay = isIsoDay(checkIn) && isIsoDay(checkOut) ? { checkIn, checkOut } : undefined;

  // With dates the backend also returns the free rooms; bad dates fall back to the plain profile.
  let hotel: Hotel;
  let stayError: string | null = null;
  try {
    hotel = await loadHotel(id, stay);
  } catch (error) {
    if (!stay) throw error;
    stayError = errorMessage(error);
    hotel = await loadHotel(id);
  }
  const reviews = await serverApi<HotelReviewsPage>(`/hotels/${id}/reviews`, {
    auth: false,
    query: { page: reviewsPage, limit: 10 },
  }).catch(() => null);

  const [cover, ...gallery] = hotel.photos;
  const reviewsHref = (page: number) => {
    const next = new URLSearchParams(
      Object.entries(raw).flatMap(([k, v]) => {
        const value = one(v);
        return k !== 'reviewsPage' && value ? [[k, value]] : [];
      }),
    );
    next.set('reviewsPage', String(page));
    return `/hotels/${id}?${next.toString()}#reviews`;
  };

  return (
    <Container>
      <PageSection className="flex flex-col gap-8">
        <PageHeader
          back={{ href: '/hotels', label: 'Hotels' }}
          title={hotel.name}
          description={
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <StarClass stars={hotel.starClass} />
              <span>
                {hotel.address} · {hotel.cityName}, {hotel.countryCode}
              </span>
            </span>
          }
          actions={<RatingBadge average={hotel.averageRating} count={hotel.ratingsCount} />}
        />

        {hotel.status !== 'active' && (
          <Alert tone="signal" title="This hotel is not taking bookings">
            It has been deactivated, so its rooms cannot be booked right now.
          </Alert>
        )}

        {cover ? (
          <div className="grid gap-2 sm:grid-cols-4 sm:grid-rows-2">
            {/* eslint-disable-next-line @next/next/no-img-element -- served by our backend */}
            <img
              src={cover.url}
              alt={`${hotel.name}, photo 1`}
              className="aspect-[4/3] w-full rounded-card object-cover sm:col-span-2 sm:row-span-2 sm:aspect-auto sm:h-full"
            />
            {gallery.slice(0, 4).map((photo, i) => (
              // eslint-disable-next-line @next/next/no-img-element -- served by our backend
              <img
                key={photo.id}
                src={photo.url}
                alt={`${hotel.name}, photo ${i + 2}`}
                className="hidden aspect-[4/3] w-full rounded-card object-cover sm:block"
              />
            ))}
          </div>
        ) : (
          <div className="flex h-40 items-center justify-center gap-2 rounded-card bg-sunken text-sm text-ink-soft">
            <ImageIcon className="size-5" /> No photos yet
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-[1fr_22rem] lg:items-start">
          <div className="flex flex-col gap-6">
            {hotel.description && (
              <section aria-labelledby="about">
                <h2 id="about" className="text-lg font-semibold text-ink">
                  About the hotel
                </h2>
                <p className="mt-2 whitespace-pre-line text-ink-soft">{hotel.description}</p>
              </section>
            )}
            <section aria-labelledby="amenities">
              <h2 id="amenities" className="text-lg font-semibold text-ink">
                Amenities
              </h2>
              {hotel.amenities.length ? (
                <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                  {hotel.amenities.map((a) => (
                    <li key={a} className="flex items-center gap-2 text-sm text-ink-soft">
                      <CheckIcon className="size-4 text-brand" /> {a}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-ink-soft">The hotel has not listed its amenities yet.</p>
              )}
            </section>
          </div>

          <Card>
            <CardHeader title="Policies" />
            <CardBody className="flex flex-col gap-4">
              <DetailList
                columns={2}
                items={[
                  {
                    label: 'Check-in',
                    value: (
                      <span className="inline-flex items-center gap-1">
                        <ClockIcon className="size-4" /> from {timeOrDash(hotel.checkInTime)}
                      </span>
                    ),
                  },
                  {
                    label: 'Check-out',
                    value: (
                      <span className="inline-flex items-center gap-1">
                        <ClockIcon className="size-4" /> by {timeOrDash(hotel.checkOutTime)}
                      </span>
                    ),
                  },
                ]}
              />
              <div>
                <h3 className="text-sm font-semibold text-ink">Cancellation</h3>
                <CancellationPolicy tiers={hotel.cancellationTiers} className="mt-1" />
              </div>
            </CardBody>
          </Card>
        </div>

        <section id="rooms" aria-labelledby="rooms-title" className="flex scroll-mt-24 flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 id="rooms-title" className="text-lg font-semibold text-ink">
                Rooms
              </h2>
              <p className="text-sm text-ink-soft">
                {hotel.availableRooms && hotel.checkIn && hotel.checkOut
                  ? `${pluralize(hotel.availableRooms.length, 'room')} free from ${formatDate(hotel.checkIn)} to ${formatDate(hotel.checkOut)}.`
                  : 'Choose your dates to see which rooms are free for your whole stay.'}
              </p>
            </div>
            {guests && <Badge tone="neutral">Searching for {pluralize(guests, 'guest')}</Badge>}
          </div>
          <Card>
            <CardBody>
              <Suspense>
                <StayPicker key={`${checkIn}-${checkOut}`} checkIn={stay?.checkIn} checkOut={stay?.checkOut} />
              </Suspense>
            </CardBody>
          </Card>
          {stayError && (
            <Alert tone="danger" title="We could not check these dates">
              {stayError}
            </Alert>
          )}
          {hotel.status === 'active' && hotel.availableRooms && hotel.checkIn && hotel.checkOut && (
            <RoomSelector
              key={`${hotel.checkIn}-${hotel.checkOut}`}
              hotelId={hotel.id}
              checkIn={hotel.checkIn}
              checkOut={hotel.checkOut}
              nights={hotel.nights ?? 1}
              rooms={hotel.availableRooms}
              searchedGuests={guests}
              searchedRooms={rooms}
            />
          )}
        </section>

        <section id="reviews" aria-labelledby="reviews-title" className="flex scroll-mt-24 flex-col gap-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 id="reviews-title" className="text-lg font-semibold text-ink">
              Guest reviews
            </h2>
            <RatingBadge average={hotel.averageRating} count={hotel.ratingsCount} />
          </div>
          {reviews ? (
            <HotelReviewList reviews={reviews} hrefFor={reviewsHref} />
          ) : (
            <Alert tone="danger">Reviews could not be loaded. Reload the page to try again.</Alert>
          )}
        </section>
      </PageSection>
    </Container>
  );
}
