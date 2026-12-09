import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getCountries } from '@/components/itineraries/private-data';
import type { ItinerarySummary } from '@/components/itineraries/types';
import { Container, PageSection } from '@/components/layout/container';
import {
  Badge,
  Button,
  ButtonLink,
  CalendarIcon,
  Card,
  CardBody,
  EmptyState,
  Field,
  Input,
  PageHeader,
  Pagination,
  Select,
} from '@/components/ui';
import { buildQuery } from '@/lib/api/query';
import { serverApi } from '@/lib/api/server';
import type { Page } from '@/lib/api/types';
import { RequireAuth } from '@/lib/auth/require-auth';
import { formatDate, pluralize } from '@/lib/format';

export const metadata: Metadata = { title: 'My trips', robots: { index: false } };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function MyItinerariesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <RequireAuth roles={['user']}>
      <MyItineraries searchParams={searchParams} />
    </RequireAuth>
  );
}

async function MyItineraries({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const q = typeof params.q === 'string' ? params.q.trim().slice(0, 100) : '';
  const visibility = params.visibility === 'private' || params.visibility === 'public' ? params.visibility : undefined;
  const requestedPage = Number(params.page);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const hrefFor = (nextPage: number) =>
    `/itineraries${buildQuery({ q, visibility, page: nextPage > 1 ? nextPage : undefined })}`;
  const [trips, countries] = await Promise.all([
    serverApi<Page<ItinerarySummary>>('/itineraries', { query: { q, visibility, page, limit: 10 } }),
    getCountries(),
  ]);
  if (page > Math.max(1, trips.totalPages)) redirect(hrefFor(Math.max(1, trips.totalPages)));
  const countryNames = new Map(countries.map(({ code, name }) => [code, name]));

  return (
    <Container>
      <PageSection>
        <PageHeader
          title="My trips"
          description="Manage your private plans and the trips you share with other travellers."
          actions={
            <>
              <ButtonLink href="/itineraries/explore" variant="secondary">
                Explore trips
              </ButtonLink>
              <ButtonLink href="/itineraries/new">Create trip</ButtonLink>
            </>
          }
        />
        <Card className="mb-6">
          <CardBody>
            <form action="/itineraries" className="grid items-end gap-4 sm:grid-cols-[2fr_1fr_auto]">
              <Field label="Search your trips">
                <Input name="q" type="search" defaultValue={q} maxLength={100} placeholder="Trip title" />
              </Field>
              <Field label="Visibility">
                <Select name="visibility" defaultValue={visibility ?? ''}>
                  <option value="">All trips</option>
                  <option value="private">Private</option>
                  <option value="public">Public</option>
                </Select>
              </Field>
              <div className="flex gap-2">
                <Button type="submit" variant="secondary">
                  Filter
                </Button>
                {(q || visibility) && (
                  <ButtonLink href="/itineraries" variant="ghost">
                    Clear
                  </ButtonLink>
                )}
              </div>
            </form>
          </CardBody>
        </Card>
        {trips.items.length ? (
          <>
            <p className="mb-3 text-sm text-ink-soft">{pluralize(trips.total, 'trip')}</p>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {trips.items.map((trip) => (
                <li key={trip.id}>
                  <Card className="h-full overflow-hidden border-t-4 border-t-brand/70">
                    <CardBody className="flex h-full flex-col gap-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge tone={trip.visibility === 'public' ? 'brand' : 'neutral'}>
                          {trip.visibility === 'public' ? 'Public' : 'Private'}
                        </Badge>
                        <span className="text-sm text-ink-soft">{pluralize(trip.dayCount, 'day')}</span>
                      </div>
                      <h2 className="break-words font-display text-2xl font-bold">
                        <Link className="hover:text-brand hover:underline" href={`/itineraries/${trip.id}`}>
                          {trip.title}
                        </Link>
                      </h2>
                      <p className="break-words text-sm text-ink-soft">
                        {trip.cities.length
                          ? trip.cities.join(' → ')
                          : trip.countryCodes.map((code) => countryNames.get(code) ?? code).join(', ')}
                      </p>
                      <p className="mt-auto flex items-center gap-2 text-sm">
                        <CalendarIcon className="size-4 text-brand" />
                        {formatDate(trip.startDate)}
                      </p>
                    </CardBody>
                  </Card>
                </li>
              ))}
            </ul>
            <Pagination page={trips.page} totalPages={trips.totalPages} hrefFor={hrefFor} />
          </>
        ) : (
          <EmptyState
            title={q || visibility ? 'No matching trips' : 'Your first trip starts here'}
            description={
              q || visibility ? 'Try another title or visibility filter.' : 'Create a trip to start planning your days.'
            }
            action={
              <ButtonLink href={q || visibility ? '/itineraries' : '/itineraries/new'}>
                {q || visibility ? 'Clear filters' : 'Create trip'}
              </ButtonLink>
            }
          />
        )}
      </PageSection>
    </Container>
  );
}
