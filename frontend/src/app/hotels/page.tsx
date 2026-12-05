import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Container, PageSection } from '@/components/layout/container';
import { describeStay, hotelHref, isIsoDay, PLATFORM_CURRENCY } from '@/components/hotels/format';
import { HotelResults } from '@/components/hotels/hotel-results';
import { HotelResultsToolbar } from '@/components/hotels/hotel-results-toolbar';
import { HotelSearchForm, type HotelSearchValues } from '@/components/hotels/hotel-search-form';
import type { HotelSearchPage } from '@/components/hotels/types';
import { Alert, BedIcon, ButtonLink, Card, CardBody, EmptyState, PageHeader, Pagination } from '@/components/ui';
import { ApiError, errorMessage } from '@/lib/api/errors';
import { serverApi } from '@/lib/api/server';
import { formatDate, pluralize, toMinor } from '@/lib/format';

type RawParams = Record<string, string | string[] | undefined>;

const KEYS = [
  'city',
  'country',
  'checkIn',
  'checkOut',
  'guests',
  'rooms',
  'minPrice',
  'maxPrice',
  'minRating',
  'sort',
  'page',
] as const;
type Params = Partial<Record<(typeof KEYS)[number], string>>;

function readParams(raw: RawParams): Params {
  return Object.fromEntries(
    KEYS.map((key) => {
      const value = raw[key];
      return [key, (Array.isArray(value) ? value[0] : value)?.trim() || undefined];
    }),
  );
}

const positiveInt = (value: string | undefined, fallback: number) => {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 ? n : fallback;
};

export async function generateMetadata({ searchParams }: { searchParams: Promise<RawParams> }): Promise<Metadata> {
  const p = readParams(await searchParams);
  const place = p.city ?? p.country;
  return place
    ? {
        title: `Hotels in ${place}`,
        description: `Hotels in ${place} with rooms free${p.checkIn ? ` from ${formatDate(p.checkIn)}` : ''}: compare prices per night and guest ratings.`,
      }
    : { title: 'Hotels', description: 'Find hotels with rooms free for your whole stay.' };
}

/**
 * Person 4: hotel search and results (HTL-11, HTL-12, GEN-04, GEN-05).
 * Dynamic SSR: the search runs on the server from the URL, so a results page can be reloaded or shared.
 */
export default async function HotelsPage({ searchParams }: { searchParams: Promise<RawParams> }) {
  const p = readParams(await searchParams);
  const initial: HotelSearchValues = {
    city: p.city ?? '',
    country: p.country?.toUpperCase() ?? '',
    checkIn: isIsoDay(p.checkIn) ? p.checkIn : '',
    checkOut: isIsoDay(p.checkOut) ? p.checkOut : '',
    guests: positiveInt(p.guests, 2),
    rooms: positiveInt(p.rooms, 1),
  };
  const ready = !!((initial.city || initial.country) && initial.checkIn && initial.checkOut);
  const page = positiveInt(p.page, 1);

  let results: HotelSearchPage | null = null;
  let failure: string | null = null;
  if (ready) {
    try {
      results = await serverApi<HotelSearchPage>('/hotels/search', {
        auth: false,
        query: {
          city: initial.city || undefined,
          country: initial.city ? undefined : initial.country || undefined,
          checkIn: initial.checkIn,
          checkOut: initial.checkOut,
          guests: initial.guests,
          rooms: initial.rooms,
          minPricePerNightMinor: p.minPrice ? toMinor(p.minPrice, PLATFORM_CURRENCY) : undefined,
          maxPricePerNightMinor: p.maxPrice ? toMinor(p.maxPrice, PLATFORM_CURRENCY) : undefined,
          minRating: p.minRating,
          sort: p.sort,
          page,
          limit: 10,
        },
      });
    } catch (error) {
      failure =
        error instanceof ApiError && Object.keys(error.fieldErrors).length
          ? Object.values(error.fieldErrors).join(' ')
          : errorMessage(error);
    }
  }

  const stay = { checkIn: initial.checkIn, checkOut: initial.checkOut, guests: initial.guests, rooms: initial.rooms };
  const hrefFor = (target: number) => {
    const next = new URLSearchParams(
      Object.entries(p).filter((entry): entry is [string, string] => !!entry[1] && entry[0] !== 'page'),
    );
    next.set('page', String(target));
    return `/hotels?${next.toString()}`;
  };
  const place = initial.city || initial.country;
  const filtered = !!(p.minPrice || p.maxPrice || p.minRating);

  return (
    <Container>
      <PageSection>
        <PageHeader
          title="Hotels"
          description="Find hotels with enough rooms free for your whole stay."
          actions={
            <ButtonLink href="/hotels/stays" variant="secondary">
              Rate your stays
            </ButtonLink>
          }
        />

        <Card className="mb-8">
          <CardBody>
            <HotelSearchForm key={JSON.stringify(initial)} initial={initial} />
          </CardBody>
        </Card>

        {!ready && (
          <EmptyState
            icon={<BedIcon className="size-6" />}
            title="Where are you staying?"
            description="Choose a city or a country, your dates and how many guests and rooms, then search."
          />
        )}

        {failure && (
          <Alert tone="danger" title="We could not search for hotels">
            {failure}
          </Alert>
        )}

        {results && (
          <div className="flex flex-col gap-5">
            <Suspense>
              <HotelResultsToolbar currency={PLATFORM_CURRENCY} />
            </Suspense>
            {results.total ? (
              <>
                <p className="text-sm text-ink-soft" role="status">
                  {pluralize(results.total, 'hotel')} in {place} for {describeStay(initial.guests, initial.rooms)},{' '}
                  {formatDate(initial.checkIn)} to {formatDate(initial.checkOut)} ({pluralize(results.nights, 'night')}
                  ).
                </p>
                <HotelResults
                  hotels={results.items}
                  nights={results.nights}
                  detailsHref={(hotel) => hotelHref(hotel.id, stay)}
                />
                <Pagination page={results.page} totalPages={results.totalPages} hrefFor={hrefFor} />
              </>
            ) : (
              <EmptyState
                icon={<BedIcon className="size-6" />}
                title="No hotels found"
                description={`No hotel in ${place} has ${pluralize(initial.rooms, 'room')} free for ${pluralize(initial.guests, 'guest')} on these dates${filtered ? ' within your filters' : ''}. Try other dates, fewer rooms or wider filters.`}
              />
            )}
          </div>
        )}
      </PageSection>
    </Container>
  );
}
