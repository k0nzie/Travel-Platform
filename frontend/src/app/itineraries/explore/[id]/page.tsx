import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache, Suspense } from 'react';
import { ReportButton } from '@/components/blog/report-button';
import { CloneItineraryButton } from '@/components/itineraries/public-clone-button';
import { PublicDay } from '@/components/itineraries/public-day';
import type { PublicItineraryDetail } from '@/components/itineraries/types';
import { Container, PageSection } from '@/components/layout/container';
import { Badge, ButtonLink, Card, CardBody, EmptyState, ErrorState, MapIcon, PageHeader } from '@/components/ui';
import { ApiError, errorMessage } from '@/lib/api/errors';
import { serverApi } from '@/lib/api/server';
import { formatDate, formatMoney, pluralize } from '@/lib/format';

/**
 * ISR (project description §9): the page is cached and rebuilt at most every 60 seconds, so a trip
 * that becomes private or hidden disappears within a minute. Signed-in parts (copy, report) run in the browser.
 */
export const revalidate = 60;

type DetailProps = {
  params: Promise<{ id: string }>;
};
const EXPLORE = '/itineraries/explore';
const regionNames = new Intl.DisplayNames('en-GB', { type: 'region' });

// Public data only (no cookies), cached for the same 60 seconds as the page.
const getPublicItinerary = cache(async (id: string) => {
  if (!/^[a-f0-9]{24}$/i.test(id)) return null;
  try {
    return await serverApi<PublicItineraryDetail>('/itineraries/public/' + id, { auth: false, revalidate: 60 });
  } catch (error) {
    if (error instanceof ApiError && (error.isNotFound || error.isForbidden)) return null;
    throw error;
  }
});

export async function generateMetadata({ params }: DetailProps): Promise<Metadata> {
  const { id } = await params;
  const trip = await getPublicItinerary(id).catch(() => null);
  if (!trip) return { title: 'Public trip', robots: { index: false } };
  const description = trip.description?.slice(0, 155) ?? 'A trip shared by ' + trip.author.name + ' on Waymark.';
  return {
    title: trip.title,
    description,
    openGraph: { type: 'website', title: trip.title, description },
  };
}

export default async function PublicItineraryPage({ params }: DetailProps) {
  const { id } = await params;
  let trip;
  try {
    trip = await getPublicItinerary(id);
  } catch (error) {
    return (
      <Container>
        <PageSection>
          <ErrorState
            title="Could not load this trip"
            message={errorMessage(error)}
            action={
              <ButtonLink href={EXPLORE} variant="secondary">
                Explore trips
              </ButtonLink>
            }
          />
        </PageSection>
      </Container>
    );
  }
  if (!trip) notFound();

  const daysById = new Map(trip.days.map((day) => [day.id, day]));

  return (
    <Container>
      <PageSection className="max-w-4xl">
        <PageHeader
          title={trip.title}
          back={{ href: EXPLORE, label: 'Explore trips' }}
          description={trip.description && <span className="whitespace-pre-wrap">{trip.description}</span>}
          actions={
            <>
              <Suspense>
                <CloneItineraryButton key={trip.id} id={trip.id} title={trip.title} />
              </Suspense>
              <ReportButton key={`report-${trip.id}`} type="itinerary" id={trip.id} />
            </>
          }
        />
        <div className="mb-8 space-y-3 border-y border-line py-4">
          <div className="flex flex-wrap items-center gap-2">
            {trip.countryCodes.map((code) => (
              <Badge key={code} tone="brand">
                {regionNames.of(code) ?? code}
              </Badge>
            ))}
            <Badge>{pluralize(trip.dayCount, 'day')}</Badge>
          </div>
          <p className="text-sm text-ink-soft">
            By <strong className="font-semibold text-ink">{trip.author.name}</strong> ·{' '}
            <time dateTime={trip.startDate}>{formatDate(trip.startDate)}</time>
            {trip.endDate && trip.endDate !== trip.startDate && (
              <>
                {' '}
                – <time dateTime={trip.endDate}>{formatDate(trip.endDate)}</time>
              </>
            )}
          </p>
          {trip.clonedFrom && (
            <p className="text-sm text-ink-soft">
              Based on {trip.clonedFrom.title} by {trip.clonedFrom.ownerName}.
            </p>
          )}
        </div>

        <h2 className="mb-4 font-display text-3xl font-semibold text-ink">Day-by-day itinerary</h2>
        {trip.days.length === 0 && (
          <EmptyState
            icon={<MapIcon className="size-6" />}
            title="No days planned"
            description="This trip has no day-by-day schedule yet."
          />
        )}
        <div className="space-y-6">
          {trip.cityGroups.map((group) => (
            <Card key={group.dayIds[0]}>
              <CardBody>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-display text-2xl font-semibold text-ink">{group.cityName}</h3>
                  <Badge>{pluralize(group.dayCount, 'day')}</Badge>
                </div>
                <div className="divide-y divide-line border-t border-line">
                  {group.dayIds.map((id) => {
                    const day = daysById.get(id);
                    return day && <PublicDay key={id} day={day} />;
                  })}
                </div>
              </CardBody>
            </Card>
          ))}
        </div>
        {trip.transportCosts.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-4 font-display text-3xl font-semibold text-ink">Intercity transport</h2>
            <ul className="divide-y divide-line rounded-card border border-line bg-surface px-4">
              {trip.transportCosts.map((cost) => (
                <li key={cost.id} className="flex flex-wrap items-start justify-between gap-2 py-3 text-sm">
                  <div>
                    <p className="font-semibold">
                      {cost.from.cityName} → {cost.to.cityName}
                    </p>
                    <p className="text-ink-soft">
                      <span className="capitalize">{cost.mode.replaceAll('_', ' ')}</span>
                      {cost.travelDate && (
                        <>
                          {' '}
                          · <time dateTime={cost.travelDate}>{formatDate(cost.travelDate)}</time>
                        </>
                      )}
                      {cost.description && <> · {cost.description}</>}
                    </p>
                  </div>
                  <span className="font-semibold">{formatMoney(cost.amountMinor, cost.currency)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </PageSection>
    </Container>
  );
}
