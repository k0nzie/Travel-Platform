import type { Metadata } from 'next';
import { HOTEL_SORTS, describeStay, hotelHref } from '@/components/hotels/format';
import { HotelResults } from '@/components/hotels/hotel-results';
import type { HotelSearchPage } from '@/components/hotels/types';
import { getItinerary } from '@/components/itineraries/private-data';
import { Container, PageSection } from '@/components/layout/container';
import {
  Alert,
  Button,
  ButtonLink,
  Card,
  CardBody,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Pagination,
  Select,
} from '@/components/ui';
import { ApiError, errorMessage } from '@/lib/api/errors';
import { buildQuery } from '@/lib/api/query';
import type { operations } from '@/lib/api/schema';
import { serverApi } from '@/lib/api/server';
import { RequireAuth } from '@/lib/auth/require-auth';
import { formatDate, pluralize } from '@/lib/format';

export const metadata: Metadata = { title: 'Itinerary hotels', robots: { index: false } };

type Params = Record<string, string | string[] | undefined>;
type HotelQuery = NonNullable<operations['ItinerariesController_hotels']['parameters']['query']>;

interface HotelSearchResult {
  city: { cityName: string };
  checkIn: string;
  checkOut: string;
  results: HotelSearchPage;
}

export default async function ItineraryHotelsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Params>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  return (
    <RequireAuth roles={['user']}>
      <HotelSearch id={id} params={query} />
    </RequireAuth>
  );
}

async function HotelSearch({ id, params }: { id: string; params: Params }) {
  const itinerary = await getItinerary(id);
  const groups = itinerary.cityGroups;
  const path = `/itineraries/${id}/hotels`;
  const read = (key: string) => {
    const value = params[key];
    return (Array.isArray(value) ? value[0] : value)?.trim() || undefined;
  };
  const sort = HOTEL_SORTS.find((item) => item.value === read('sort'))?.value;
  const group = Number(read('group') ?? 1);
  const guests = Number(read('guests') ?? 1);
  const rooms = Number(read('rooms') ?? 1);
  const pageNumber = Number(read('page') ?? 1);
  const page = Number.isSafeInteger(pageNumber) && pageNumber > 0 ? pageNumber : 1;
  const query: HotelQuery = { group, guests, rooms, sort, page, limit: 10 };

  let stay: HotelSearchResult | undefined;
  let failure: string | undefined;
  let errors: Record<string, string> = {};
  if (groups.length > 0) {
    try {
      stay = await serverApi<HotelSearchResult>(path, { query });
    } catch (error) {
      failure = errorMessage(error);
      if (error instanceof ApiError) errors = error.fieldErrors;
    }
  }

  const hrefFor = (nextPage: number) => `${path}${buildQuery({ group, guests, rooms, sort, page: nextPage })}`;

  return (
    <Container>
      <PageSection>
        <PageHeader
          title="Itinerary hotels"
          description={itinerary.title}
          back={{ href: `/itineraries/${id}`, label: 'Trip overview' }}
        />
        {groups.length === 0 ? (
          <EmptyState
            title="No destinations in this itinerary"
            description="Add a day in a city to search for places to stay."
            action={<ButtonLink href={`/itineraries/${id}/edit`}>Plan itinerary</ButtonLink>}
          />
        ) : (
          <div className="space-y-6">
            <Card>
              <CardBody>
                <form action={path} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <Field label="City group" error={errors.group} hint="Stay dates come from the selected trip days.">
                    <Select name="group" defaultValue={groups[group - 1] ? group : 1}>
                      {groups.map((city, index) => (
                        <option value={index + 1} key={city.dayIds[0]}>
                          {city.cityName} · Day {city.firstDayNumber}
                          {city.dayCount > 1 && `–${city.lastDayNumber}`}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="Guests" error={errors.guests}>
                    <Input
                      name="guests"
                      type="number"
                      min={1}
                      max={30}
                      defaultValue={Number.isFinite(guests) ? guests : 1}
                      required
                    />
                  </Field>
                  <Field label="Rooms" error={errors.rooms}>
                    <Input
                      name="rooms"
                      type="number"
                      min={1}
                      max={10}
                      defaultValue={Number.isFinite(rooms) ? rooms : 1}
                      required
                    />
                  </Field>
                  <Field label="Sort by" error={errors.sort}>
                    <Select name="sort" defaultValue={sort ?? ''}>
                      <option value="">Recommended</option>
                      {HOTEL_SORTS.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <div className="sm:col-span-2 lg:col-span-4">
                    <Button type="submit">Search hotels</Button>
                  </div>
                </form>
              </CardBody>
            </Card>
            {failure && (
              <Alert tone="danger" title="Hotels could not be searched">
                {failure}
              </Alert>
            )}
            {stay && (
              <section aria-labelledby="itinerary-hotels-results" className="space-y-4">
                <div>
                  <h2 id="itinerary-hotels-results" className="font-display text-2xl font-bold">
                    Stays in {stay.city.cityName}
                  </h2>
                  <p className="text-sm text-ink-soft">
                    {formatDate(stay.checkIn)} to {formatDate(stay.checkOut)} ·{' '}
                    {describeStay(stay.results.guests, stay.results.requestedRooms)} ·{' '}
                    {pluralize(stay.results.total, 'hotel')}
                  </p>
                </div>
                {stay.results.items.length ? (
                  <HotelResults
                    hotels={stay.results.items}
                    nights={stay.results.nights}
                    detailsHref={(hotel) =>
                      hotelHref(hotel.id, {
                        checkIn: stay.checkIn,
                        checkOut: stay.checkOut,
                        guests: stay.results.guests,
                        rooms: stay.results.requestedRooms,
                      })
                    }
                  />
                ) : (
                  <EmptyState
                    title="No hotels match this stay"
                    description="Try a different city group, guest count or room count."
                  />
                )}
                <Pagination page={stay.results.page} totalPages={stay.results.totalPages} hrefFor={hrefFor} />
              </section>
            )}
          </div>
        )}
      </PageSection>
    </Container>
  );
}
