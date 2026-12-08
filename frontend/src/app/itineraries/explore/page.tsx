import type { Metadata } from 'next';
import Link from 'next/link';
import { Container, PageSection } from '@/components/layout/container';
import { PublicCityFilter } from '@/components/itineraries/public-city-filter';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  CalendarIcon,
  Card,
  CardBody,
  EmptyState,
  Field,
  Input,
  MapIcon,
  PageHeader,
  Pagination,
  SearchIcon,
  Select,
} from '@/components/ui';
import { ApiError, errorMessage } from '@/lib/api/errors';
import { buildQuery } from '@/lib/api/query';
import type { operations } from '@/lib/api/schema';
import { serverApi } from '@/lib/api/server';
import type { Page } from '@/lib/api/types';
import { formatDate, pluralize } from '@/lib/format';
import type { Country, PublicItinerarySummary } from '@/components/itineraries/types';

const EXPLORE = '/itineraries/explore';

export const metadata: Metadata = {
  title: 'Explore trips',
  description: 'Find itineraries shared by other travellers, with day-by-day activities and trip budgets.',
};

type Query = Record<string, string | string[] | undefined>;
type PublicSearch = NonNullable<operations['ItinerariesController_searchPublic']['parameters']['query']>;

function readFilters(params: Query) {
  const read = (key: string) => {
    const value = params[key];
    return (Array.isArray(value) ? value[0] : value)?.trim() || undefined;
  };
  return {
    q: read('q'),
    country: read('country')?.toUpperCase(),
    city: read('city'),
    minDays: read('minDays'),
    maxDays: read('maxDays'),
    page: read('page'),
  };
}

export default async function ExploreItinerariesPage({ searchParams }: { searchParams: Promise<Query> }) {
  const { page: pageParam, ...filters } = readFilters(await searchParams);
  const pageNumber = Number(pageParam);
  const page = Number.isSafeInteger(pageNumber) && pageNumber > 0 ? pageNumber : 1;
  const minDays = filters.minDays === undefined ? undefined : Number(filters.minDays);
  const maxDays = filters.maxDays === undefined ? undefined : Number(filters.maxDays);
  const invalidRange = minDays !== undefined && maxDays !== undefined && minDays > maxDays;
  const query: PublicSearch = { ...filters, page, limit: 10, minDays, maxDays };
  const [countryResult, result] = await Promise.allSettled([
    serverApi<Country[]>('/reference/countries', { auth: false, revalidate: 3600 }),
    invalidRange
      ? Promise.resolve(null)
      : serverApi<Page<PublicItinerarySummary>>('/itineraries/public/search', {
          auth: false,
          query,
        }),
  ]);

  const countries = countryResult.status === 'fulfilled' ? countryResult.value : [];
  const countryNames = new Map(countries.map((country) => [country.code, country.name]));
  const fieldErrors =
    result.status === 'rejected' && result.reason instanceof ApiError ? result.reason.fieldErrors : {};
  const results = result.status === 'fulfilled' ? result.value : null;

  return (
    <Container>
      <PageSection>
        <PageHeader
          title="Explore trips"
          description="Find day-by-day plans from other travellers and save a private copy to make your own."
          actions={
            <ButtonLink href="/itineraries" variant="secondary">
              My trips
            </ButtonLink>
          }
        />
        <Card className="mb-8">
          <CardBody>
            <form action={EXPLORE} className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Keyword" error={fieldErrors.q}>
                <Input
                  name="q"
                  type="search"
                  maxLength={100}
                  placeholder="Trip, city or country"
                  defaultValue={filters.q}
                />
              </Field>
              <Field label="Country" error={fieldErrors.country}>
                {countries.length ? (
                  <Select name="country" defaultValue={filters.country ?? ''}>
                    <option value="">All countries</option>
                    {filters.country && !countryNames.has(filters.country) && (
                      <option value={filters.country}>{filters.country}</option>
                    )}
                    {countries.map((country) => (
                      <option key={country.code} value={country.code}>
                        {country.name}
                      </option>
                    ))}
                  </Select>
                ) : (
                  <Input name="country" maxLength={2} placeholder="Country code" defaultValue={filters.country} />
                )}
              </Field>
              <Field label="City" error={fieldErrors.city}>
                <PublicCityFilter key={filters.city ?? ''} initialValue={filters.city ?? ''} />
              </Field>
              <Field label="Minimum days" error={fieldErrors.minDays}>
                <Input name="minDays" type="number" min={1} max={60} step={1} defaultValue={filters.minDays} />
              </Field>
              <Field
                label="Maximum days"
                error={invalidRange ? 'Enter at least the minimum number of days.' : fieldErrors.maxDays}
              >
                <Input name="maxDays" type="number" min={1} max={60} step={1} defaultValue={filters.maxDays} />
              </Field>
              <div className="flex flex-wrap gap-2 self-end">
                <Button type="submit" icon={<SearchIcon className="size-4" />}>
                  Search trips
                </Button>
                <ButtonLink href={EXPLORE} variant="ghost">
                  Clear filters
                </ButtonLink>
              </div>
            </form>
          </CardBody>
        </Card>

        {result.status === 'rejected' && (
          <Alert tone="danger" title="Could not load trips">
            {errorMessage(result.reason)}
          </Alert>
        )}
        {results?.items.length === 0 && (
          <EmptyState
            icon={<MapIcon className="size-6" />}
            title="No trips found"
            description={
              results.total > 0
                ? 'Go back to the first page to see matching trips.'
                : 'Try a different keyword or clear the filters.'
            }
            action={
              <ButtonLink href={results.total > 0 ? EXPLORE + buildQuery(filters) : EXPLORE} variant="secondary">
                {results.total > 0 ? 'Go to first page' : 'Clear filters'}
              </ButtonLink>
            }
          />
        )}
        {results && results.items.length > 0 && (
          <>
            <p className="mb-4 text-sm text-ink-soft" role="status">
              {pluralize(results.total, 'itinerary', 'itineraries')}
            </p>
            <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {results.items.map((trip) => (
                <li key={trip.id} className="min-w-0">
                  <Card className="h-full">
                    <CardBody className="flex h-full flex-col gap-4">
                      <div className="flex flex-wrap gap-2">
                        <Badge tone="brand">{pluralize(trip.dayCount, 'day')}</Badge>
                        {trip.countryCodes.map((code) => (
                          <Badge key={code}>{countryNames.get(code) ?? code}</Badge>
                        ))}
                      </div>
                      <div>
                        <h2 className="wrap-break-word font-display text-2xl font-semibold leading-tight text-ink">
                          <Link
                            href={EXPLORE + '/' + trip.id}
                            prefetch={false}
                            className="hover:text-brand hover:underline"
                          >
                            {trip.title}
                          </Link>
                        </h2>
                        <p className="mt-1 text-sm text-ink-soft">By {trip.author.name}</p>
                      </div>
                      {trip.description && (
                        <p className="line-clamp-3 wrap-break-word text-sm text-ink-soft">{trip.description}</p>
                      )}
                      <div className="mt-auto space-y-1 text-sm text-ink-soft">
                        <p className="flex items-start gap-2">
                          <CalendarIcon className="mt-0.5 size-4 shrink-0" />
                          <time dateTime={trip.startDate}>{formatDate(trip.startDate)}</time>
                        </p>
                        {trip.cities.length > 0 && (
                          <p className="flex items-start gap-2">
                            <MapIcon className="mt-0.5 size-4 shrink-0" />
                            <span>{trip.cities.join(' → ')}</span>
                          </p>
                        )}
                      </div>
                    </CardBody>
                  </Card>
                </li>
              ))}
            </ul>
            <Pagination
              page={results.page}
              totalPages={results.totalPages}
              hrefFor={(target) => EXPLORE + buildQuery({ ...filters, page: target })}
            />
          </>
        )}
      </PageSection>
    </Container>
  );
}
