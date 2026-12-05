import Link from 'next/link';
import type { ReactNode } from 'react';
import { BedIcon, ButtonLink, Card, CardBody, ClockIcon } from '@/components/ui';
import { formatMoney, pluralize } from '@/lib/format';
import { PLATFORM_CURRENCY } from './format';
import { RatingBadge, StarClass, timeOrDash } from './hotel-bits';
import type { HotelSearchResult } from './types';

/**
 * Hotel search results (HTL-11, HTL-12). Shared: Person 5 reuses it for hotels near an
 * itinerary day (ITN-25), passing their own links and actions.
 *
 *   <HotelResults hotels={page.items} nights={page.nights} detailsHref={(h) => hotelHref(h.id, stay)} />
 */
export function HotelResults({
  hotels,
  nights,
  detailsHref,
  action,
  currency = PLATFORM_CURRENCY,
}: {
  hotels: HotelSearchResult[];
  nights?: number;
  detailsHref: (hotel: HotelSearchResult) => string;
  /** Optional extra button per hotel, e.g. "Add to day 2". */
  action?: (hotel: HotelSearchResult) => ReactNode;
  currency?: string;
}) {
  return (
    <ul className="flex flex-col gap-4">
      {hotels.map((hotel) => (
        <li key={hotel.id}>
          <Card>
            <CardBody className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h3 className="text-lg font-semibold text-ink">
                  <Link href={detailsHref(hotel)} className="hover:text-brand hover:underline">
                    {hotel.name}
                  </Link>
                </h3>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <StarClass stars={hotel.starClass} />
                  <span className="text-sm text-ink-soft">
                    {hotel.cityName}, {hotel.countryCode}
                  </span>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-ink-soft">
                  <RatingBadge average={hotel.averageRating} count={hotel.ratingsCount} />
                  <span className="inline-flex items-center gap-1">
                    <BedIcon className="size-4" />
                    {pluralize(hotel.availableRoomCount, 'room')} free
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <ClockIcon className="size-4" />
                    Check-in {timeOrDash(hotel.checkInTime)} · check-out {timeOrDash(hotel.checkOutTime)}
                  </span>
                </div>
              </div>
              <div className="flex shrink-0 flex-col gap-2 sm:items-end sm:text-right">
                <p className="text-sm text-ink-soft">From</p>
                <p className="font-display text-3xl font-bold leading-none text-ink">
                  {formatMoney(hotel.cheapestQualifyingRoomPricePerNightMinor, currency)}
                </p>
                <p className="text-sm text-ink-soft">per night{nights ? ` · ${pluralize(nights, 'night')}` : ''}</p>
                <div className="flex gap-2 sm:justify-end">
                  <ButtonLink href={detailsHref(hotel)}>See rooms</ButtonLink>
                  {action?.(hotel)}
                </div>
              </div>
            </CardBody>
          </Card>
        </li>
      ))}
    </ul>
  );
}
