import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Container, PageSection } from '@/components/layout/container';
import { FlightResults } from '@/components/flights/flight-results';
import { FlightSearchForm, type FlightSearchValues } from '@/components/flights/flight-search-form';
import { describePassengers, passengersFrom } from '@/components/flights/format';
import { ResultsToolbar } from '@/components/flights/results-toolbar';
import { SelectOfferButton } from '@/components/flights/select-offer-button';
import type { FlightOffer } from '@/components/flights/types';
import { Alert, Card, CardBody, EmptyState, PageHeader, Pagination, PlaneIcon } from '@/components/ui';
import { ApiError, errorMessage } from '@/lib/api/errors';
import { serverApi } from '@/lib/api/server';
import type { Page } from '@/lib/api/types';
import { formatDate, pluralize } from '@/lib/format';

type SearchParams = Record<string, string | undefined>;

const SEARCH_KEYS = [
  'origin',
  'destination',
  'departureDate',
  'returnDate',
  'adults',
  'children',
  'infants',
  'cabin',
  'minPrice',
  'maxPrice',
  'sort',
  'page',
] as const;

function readParams(raw: Record<string, string | string[] | undefined>): SearchParams {
  return Object.fromEntries(
    SEARCH_KEYS.map((key) => {
      const value = raw[key];
      return [key, (Array.isArray(value) ? value[0] : value)?.trim() || undefined];
    }),
  );
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const p = readParams(await searchParams);
  if (p.origin && p.destination) {
    return {
      title: `Flights ${p.origin.toUpperCase()} to ${p.destination.toUpperCase()}`,
      description: `Direct flights from ${p.origin.toUpperCase()} to ${p.destination.toUpperCase()}${
        p.departureDate ? ` on ${formatDate(p.departureDate)}` : ''
      }: compare prices, flying times and baggage.`,
    };
  }
  return {
    title: 'Flights',
    description: 'Search direct flights by airport, date, passengers and cabin, and compare prices.',
  };
}

/**
 * Person 2: flight search and results (FLT-02, FLT-11, FLT-12 search, FLT-15, GEN-04).
 * Dynamic SSR: the search runs on the server from the URL, so a results page can be reloaded or shared.
 */
export default async function FlightsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const p = readParams(await searchParams);
  const passengers = passengersFrom(p);
  const initial: FlightSearchValues = {
    origin: p.origin?.toUpperCase() ?? '',
    destination: p.destination?.toUpperCase() ?? '',
    departureDate: p.departureDate ?? '',
    returnDate: p.returnDate ?? '',
    ...passengers,
    cabin: p.cabin ?? '',
  };
  const ready = !!(initial.origin && initial.destination && initial.departureDate);
  const page = Math.max(1, Number(p.page) || 1);

  let results: Page<FlightOffer> | null = null;
  let failure: string | null = null;
  if (ready) {
    try {
      results = await serverApi<Page<FlightOffer>>('/flights/search', {
        auth: false,
        query: {
          origin: initial.origin,
          destination: initial.destination,
          departureDate: initial.departureDate,
          returnDate: initial.returnDate || undefined,
          adults: passengers.adults,
          children: passengers.children,
          infants: passengers.infants,
          cabin: initial.cabin || undefined,
          minPrice: p.minPrice,
          maxPrice: p.maxPrice,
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

  const hrefFor = (target: number) => {
    const next = new URLSearchParams(
      Object.entries(p).filter((entry): entry is [string, string] => !!entry[1] && entry[0] !== 'page'),
    );
    next.set('page', String(target));
    return `/flights?${next.toString()}`;
  };
  const detailsQuery = new URLSearchParams({
    adults: String(passengers.adults),
    children: String(passengers.children),
    infants: String(passengers.infants),
  }).toString();
  const currency = results?.items[0]?.outbound.currency ?? 'USD';

  return (
    <Container>
      <PageSection>
        <PageHeader
          title="Flights"
          description="Direct flights between official airports. Times are shown in each airport's local time."
        />

        <Card className="mb-8">
          <CardBody>
            <FlightSearchForm key={JSON.stringify(initial)} initial={initial} />
          </CardBody>
        </Card>

        {!ready && (
          <EmptyState
            icon={<PlaneIcon className="size-6" />}
            title="Where are you flying?"
            description="Choose where you leave from, where you are going and when, then search."
          />
        )}

        {failure && (
          <Alert tone="danger" title="We could not search for these flights">
            {failure}
          </Alert>
        )}

        {results && (
          <div className="flex flex-col gap-5">
            <Suspense>
              <ResultsToolbar currency={currency} />
            </Suspense>
            <p className="text-sm text-ink-soft" role="status">
              {results.total
                ? `${pluralize(results.total, initial.returnDate ? 'round trip' : 'flight')} from ${initial.origin} to ${initial.destination} for ${describePassengers(passengers)}.`
                : `No flights match your search for ${describePassengers(passengers)}.`}
            </p>
            <FlightResults
              offers={results.items}
              passengers={passengers}
              detailsHref={(flight) => `/flights/${flight.id}?${detailsQuery}`}
              action={(offer) => <SelectOfferButton offer={offer} passengers={passengers} />}
            />
            <Pagination page={results.page} totalPages={results.totalPages} hrefFor={hrefFor} />
          </div>
        )}
      </PageSection>
    </Container>
  );
}
