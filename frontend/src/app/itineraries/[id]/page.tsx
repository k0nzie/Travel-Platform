import type { Metadata } from 'next';
import { getCountries, getItinerary } from '@/components/itineraries/private-data';
import { Container, PageSection } from '@/components/layout/container';
import { Badge, ButtonLink, Card, CardBody, CardHeader, DetailList, EmptyState, PageHeader } from '@/components/ui';
import { RequireAuth } from '@/lib/auth/require-auth';
import { formatDate, pluralize } from '@/lib/format';

export const metadata: Metadata = { title: 'Trip overview', robots: { index: false } };

export default async function TripPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <RequireAuth roles={['user']}>
      <TripOverview id={(await params).id} />
    </RequireAuth>
  );
}

async function TripOverview({ id }: { id: string }) {
  const [trip, countries] = await Promise.all([getItinerary(id), getCountries()]);
  const countryNames = new Map(countries.map(({ code, name }) => [code, name]));

  return (
    <Container>
      <PageSection>
        <PageHeader
          title={trip.title}
          back={{ href: '/itineraries', label: 'My trips' }}
          actions={
            <>
              <ButtonLink href={`/itineraries/${id}/hotels`} variant="secondary">
                Find hotels
              </ButtonLink>
              <ButtonLink href={`/itineraries/${id}/flights`} variant="secondary">
                Find flights
              </ButtonLink>
              <ButtonLink href={`/itineraries/${id}/budget`} variant="secondary">
                Trip budget
              </ButtonLink>
              <ButtonLink href={`/itineraries/${id}/settings`} variant="secondary">
                Trip settings
              </ButtonLink>
              <ButtonLink href={`/itineraries/${id}/edit`}>Plan itinerary</ButtonLink>
            </>
          }
        />
        <div className="grid items-start gap-6 lg:grid-cols-[2fr_1fr]">
          <div className="space-y-6">
            {trip.description && <p className="whitespace-pre-wrap break-words text-ink-soft">{trip.description}</p>}
            {trip.days.length ? (
              <ol className="space-y-4" aria-label="Trip schedule">
                {trip.days.map((day) => (
                  <li key={day.id}>
                    <Card>
                      <CardHeader title={`Day ${day.dayNumber} · ${day.cityName}`} description={formatDate(day.date)} />
                      {(day.title || day.notes || day.activities.length > 0) && (
                        <CardBody className="space-y-2">
                          {day.title && <p className="break-words font-semibold">{day.title}</p>}
                          {day.notes && (
                            <p className="whitespace-pre-wrap break-words text-sm text-ink-soft">{day.notes}</p>
                          )}
                          {day.activities.length > 0 && (
                            <ul className="list-inside list-disc text-sm text-ink-soft">
                              {day.activities.map((activity) => (
                                <li key={activity.id}>{activity.title}</li>
                              ))}
                            </ul>
                          )}
                        </CardBody>
                      )}
                    </Card>
                  </li>
                ))}
              </ol>
            ) : (
              <EmptyState
                title="No days planned"
                description="Add the first day to start building your itinerary."
                action={<ButtonLink href={`/itineraries/${id}/edit`}>Add a day</ButtonLink>}
              />
            )}
          </div>
          <Card>
            <CardHeader title="Trip at a glance" />
            <CardBody>
              <DetailList
                items={[
                  {
                    label: 'Visibility',
                    value: (
                      <Badge tone={trip.visibility === 'public' ? 'brand' : 'neutral'}>
                        {trip.visibility === 'public' ? 'Public' : 'Private'}
                      </Badge>
                    ),
                  },
                  { label: 'Start date', value: formatDate(trip.startDate) },
                  ...(trip.endDate ? [{ label: 'End date', value: formatDate(trip.endDate) }] : []),
                  { label: 'Duration', value: pluralize(trip.dayCount, 'day') },
                  {
                    label: 'Countries',
                    value: trip.countryCodes.map((code) => countryNames.get(code) ?? code).join(', '),
                  },
                ]}
              />
              {trip.clonedFrom && (
                <p className="mt-4 border-t border-line pt-4 text-sm text-ink-soft">
                  Copied from {trip.clonedFrom.title} by {trip.clonedFrom.ownerName}.
                </p>
              )}
            </CardBody>
          </Card>
        </div>
      </PageSection>
    </Container>
  );
}
