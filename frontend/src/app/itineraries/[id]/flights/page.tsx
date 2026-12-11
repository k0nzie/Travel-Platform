import type { Metadata } from 'next';
import { FlightResults } from '@/components/flights/flight-results';
import { bookingHref, passengersFrom } from '@/components/flights/format';
import { SelectOfferButton } from '@/components/flights/select-offer-button';
import type { FlightOffer } from '@/components/flights/types';
import { FlightContextForm, type ContextFlightValues } from '@/components/itineraries/flight-context-form';
import { getItinerary } from '@/components/itineraries/private-data';
import { Container, PageSection } from '@/components/layout/container';
import { Alert, ButtonLink, Card, CardBody, EmptyState, PageHeader, Pagination } from '@/components/ui';
import { ApiError, errorMessage } from '@/lib/api/errors';
import { buildQuery } from '@/lib/api/query';
import type { operations } from '@/lib/api/schema';
import { serverApi } from '@/lib/api/server';
import type { Page } from '@/lib/api/types';
import { RequireAuth } from '@/lib/auth/require-auth';
import { formatDate, pluralize } from '@/lib/format';

export const metadata: Metadata = { title: 'Itinerary flights', robots: { index: false } };

type Params = Record<string, string | string[] | undefined>;
type FlightSearch = NonNullable<operations['ItinerariesController_flights']['parameters']['query']>;

interface SearchResult {
  origin?: string;
  from?: { cityName: string; airports: string[] };
  to: { cityName: string; airports: string[] };
  departureDate: string;
  returnDate?: string | null;
  results: Page<FlightOffer>;
}

export default async function TripFlightsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Params>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  return (
    <RequireAuth roles={['user']}>
      <TripFlights id={id} params={query} />
    </RequireAuth>
  );
}

async function TripFlights({ id, params }: { id: string; params: Params }) {
  const itinerary = await getItinerary(id);
  const groups = itinerary.cityGroups;
  const path = `/itineraries/${id}/flights`;
  const read = (name: string) => {
    const value = params[name];
    return (Array.isArray(value) ? value[0] : value)?.trim() || undefined;
  };
  const origin = read('origin')?.toUpperCase();
  const leg = read('leg');
  const kind = read('kind') === 'between' || (!origin && leg) ? 'between' : 'arrival';
  const passengers = passengersFrom({ adults: read('adults'), children: read('children'), infants: read('infants') });
  const initial: ContextFlightValues = {
    origin: origin ?? '',
    leg: leg ?? '1',
    kind,
    roundTrip: read('roundTrip') === 'true',
    departureDate: read('departureDate') ?? itinerary.startDate,
    returnDate: read('returnDate') ?? itinerary.endDate ?? itinerary.startDate,
  };
  const requestedPage = Number(read('page'));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  let result: SearchResult | null = null;
  let failure: string | null = null;
  let fieldErrors: Record<string, string> = {};

  if (groups.length > 0 && (origin || leg || read('kind'))) {
    if (kind === 'arrival' && !origin) {
      fieldErrors.origin = 'Select an origin airport.';
    } else {
      try {
        const query: FlightSearch = {
          ...passengers,
          page,
          limit: 10,
          ...(kind === 'between'
            ? { leg: Number(initial.leg) }
            : {
                origin,
                roundTrip: initial.roundTrip,
                departureDate: initial.departureDate,
                ...(initial.roundTrip ? { returnDate: initial.returnDate } : {}),
              }),
        };
        result = await serverApi<SearchResult>(path, { query });
      } catch (error) {
        failure = errorMessage(error);
        if (error instanceof ApiError) fieldErrors = error.fieldErrors;
      }
    }
  }

  const pageHref = (nextPage: number) =>
    `${path}${buildQuery({
      ...initial,
      ...passengers,
      page: nextPage,
      origin: kind === 'arrival' ? origin : undefined,
      leg: kind === 'between' ? initial.leg : undefined,
    })}`;

  return (
    <Container>
      <PageSection>
        <PageHeader
          title="Itinerary flights"
          description={itinerary.title}
          back={{ href: `/itineraries/${id}`, label: 'Trip overview' }}
        />
        {groups.length === 0 ? (
          <EmptyState
            title="No destinations in this itinerary"
            description="Add a day to search for flights to that city."
            action={<ButtonLink href={`/itineraries/${id}/edit`}>Plan itinerary</ButtonLink>}
          />
        ) : (
          <>
            <Card className="mb-6">
              <CardBody>
                <FlightContextForm
                  key={JSON.stringify(initial)}
                  path={path}
                  groups={groups}
                  initial={initial}
                  passengers={passengers}
                  errors={fieldErrors}
                />
              </CardBody>
            </Card>
            {failure && (
              <Alert tone="danger" title="Flights could not be searched">
                {failure}
              </Alert>
            )}
            {result && (
              <div className="space-y-4">
                <div>
                  <h2 className="font-display text-2xl font-bold">
                    {result.origin ?? result.from?.cityName} → {result.to.cityName}
                  </h2>
                  <p className="text-sm text-ink-soft">
                    {formatDate(result.departureDate)}
                    {result.returnDate && ` to ${formatDate(result.returnDate)}`} ·{' '}
                    {pluralize(result.results.total, 'result')}
                  </p>
                </div>
                <FlightResults
                  offers={result.results.items}
                  passengers={passengers}
                  action={(offer) => (
                    <SelectOfferButton
                      offer={offer}
                      passengers={passengers}
                      label={offer.inbound ? 'Select round trip' : 'Select flight'}
                    />
                  )}
                  detailsHref={(flight, offer) => {
                    const context = new URLSearchParams(bookingHref(offer, passengers).split('?')[1]);
                    context.set('itinerarySearch', pageHref(page));
                    return `/flights/${flight.id}?${context}`;
                  }}
                  empty={
                    <EmptyState
                      title="No flights found"
                      description={
                        result.to.airports.length && (result.from?.airports.length ?? 1)
                          ? 'No available flights matched these dates and passengers.'
                          : 'No official airports are available for this leg.'
                      }
                    />
                  }
                />
                <Pagination page={result.results.page} totalPages={result.results.totalPages} hrefFor={pageHref} />
              </div>
            )}
          </>
        )}
      </PageSection>
    </Container>
  );
}
