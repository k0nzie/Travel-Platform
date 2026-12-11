import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { Container, PageSection } from '@/components/layout/container';
import { FlightLeg } from '@/components/flights/flight-leg';
import { FlightPolicies } from '@/components/flights/flight-policies';
import { FlightStatusBadge } from '@/components/flights/flight-status-badge';
import { describePassengers, formatFare, passengersFrom } from '@/components/flights/format';
import { SelectOfferButton } from '@/components/flights/select-offer-button';
import type { Flight } from '@/components/flights/types';
import { Alert, Card, CardBody, DetailList, PageHeader, Table, TBody, TD, TH, THead, TR } from '@/components/ui';
import { ApiError } from '@/lib/api/errors';
import { serverApi } from '@/lib/api/server';
import { formatDateTime, formatDuration, pluralize } from '@/lib/format';

const loadFlight = cache(async (id: string): Promise<Flight | null> => {
  if (!/^[a-f\d]{24}$/i.test(id)) return null;
  try {
    return await serverApi<Flight>(`/flights/${id}`, { auth: false });
  } catch (error) {
    // An unknown id or a malformed one (400 INVALID_ID) are both "no such flight".
    if (error instanceof ApiError && (error.isNotFound || error.status === 400)) return null;
    throw error;
  }
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const flight = await loadFlight((await params).id);
  if (!flight) return { title: 'Flight not found' };
  return {
    title: `${flight.flightNumber} ${flight.origin} to ${flight.destination}`,
    description: `${flight.airline?.name ?? 'Flight'} ${flight.flightNumber} from ${flight.origin} to ${flight.destination}: times, cabins, seats left, baggage and cancellation policy.`,
  };
}

/** Person 2: flight details (FLT-17, GEN-06). Dynamic SSR so seats left are current. */
export default async function FlightDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const flight = await loadFlight((await params).id);
  if (!flight) notFound();

  const raw = await searchParams;
  const query = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  const passengers = passengersFrom(query);
  const seated = passengers.adults + passengers.children;
  const bookable = flight.status === 'Scheduled';
  const itinerarySearch = /^\/itineraries\/[a-f0-9]{24}\/flights(?:\?|$)/i.test(query.itinerarySearch ?? '')
    ? query.itinerarySearch
    : undefined;
  const wantsReturn = Boolean(itinerarySearch && query.inbound);
  const isReturnLeg = wantsReturn && flight.id === query.inbound;
  const otherId = isReturnLeg ? query.outbound : query.inbound;
  const otherFlight =
    wantsReturn && otherId && otherId !== flight.id && (isReturnLeg || flight.id === query.outbound)
      ? await loadFlight(otherId)
      : null;
  const otherCabin = otherFlight?.cabins.find(
    ({ cabin, available }) => cabin === (isReturnLeg ? query.outboundCabin : query.inboundCabin) && available >= seated,
  );
  const outbound = isReturnLeg ? otherFlight : flight;
  const inbound = isReturnLeg ? flight : otherFlight;
  const pairedLeg =
    otherFlight?.status === 'Scheduled' &&
    otherCabin &&
    outbound &&
    inbound &&
    outbound.origin === inbound.destination &&
    outbound.destination === inbound.origin &&
    Date.parse(outbound.arrivalAt) <= Date.parse(inbound.departureAt)
      ? { ...otherFlight, cabins: [otherCabin] }
      : undefined;
  const incompleteOffer = wantsReturn && !pairedLeg;

  return (
    <Container>
      <PageSection>
        <PageHeader
          back={{
            href: itinerarySearch ?? '/flights',
            label: itinerarySearch ? 'Itinerary flights' : 'Search flights',
          }}
          title={`${flight.origin} to ${flight.destination}`}
          description={`${flight.airline?.name ?? 'Airline'} ${flight.flightNumber}`}
          actions={<FlightStatusBadge status={flight.status} />}
        />

        {!bookable && (
          <Alert tone={flight.status === 'Cancelled' ? 'danger' : 'info'} className="mb-6">
            {flight.status === 'Cancelled'
              ? 'The airline has cancelled this flight. It can no longer be booked.'
              : 'This flight has departed and can no longer be booked.'}
          </Alert>
        )}
        {incompleteOffer && (
          <Alert tone="signal" className="mb-6">
            The other leg of this round trip is no longer available with the selected cabin. Return to itinerary flights
            to choose another offer.
          </Alert>
        )}

        <div className="flex flex-col gap-6">
          <Card>
            <CardBody className="flex flex-col gap-6">
              <FlightLeg flight={flight} />
              <DetailList
                columns={3}
                items={[
                  {
                    label: `Departs (${flight.originTimezone})`,
                    value: formatDateTime(flight.departureAt, flight.originTimezone),
                  },
                  {
                    label: `Arrives (${flight.destinationTimezone})`,
                    value: formatDateTime(flight.arrivalAt, flight.destinationTimezone),
                  },
                  { label: 'Flying time', value: formatDuration(flight.durationMinutes) },
                  { label: 'Airline', value: `${flight.airline?.name ?? '—'} (${flight.airline?.code ?? '—'})` },
                  { label: 'Flight number', value: flight.flightNumber },
                  { label: 'Prices in', value: flight.currency },
                ]}
              />
            </CardBody>
          </Card>

          <section aria-labelledby="cabins-heading">
            <h2 id="cabins-heading" className="text-lg font-semibold text-ink">
              Cabins
            </h2>
            <p className="mt-0.5 mb-3 text-sm text-ink-soft">
              Price per passenger with a seat; infants on a lap pay 10%. Booking for {describePassengers(passengers)}.
            </p>
            <Table>
              <THead>
                <tr>
                  <TH>Cabin</TH>
                  <TH>Price</TH>
                  <TH>Seats left</TH>
                  <TH>Free baggage</TH>
                  <TH className="text-right">
                    <span className="sr-only">Book</span>
                  </TH>
                </tr>
              </THead>
              <TBody>
                {flight.cabins.map((cabin) => {
                  const enough = cabin.available >= seated;
                  const selectedLeg = { ...flight, cabins: [cabin] };
                  const offer =
                    isReturnLeg && pairedLeg
                      ? { outbound: pairedLeg, inbound: selectedLeg }
                      : { outbound: selectedLeg, inbound: pairedLeg };
                  return (
                    <TR key={cabin.id}>
                      <TD className="font-semibold">{cabin.cabin}</TD>
                      <TD>{formatFare(cabin.price, flight.currency)}</TD>
                      <TD>
                        {cabin.available ? (
                          pluralize(cabin.available, 'seat')
                        ) : (
                          <span className="text-danger">Sold out</span>
                        )}
                      </TD>
                      <TD>
                        {cabin.baggageAllowance.freeBags
                          ? `${pluralize(cabin.baggageAllowance.freeBags, 'bag')}${
                              cabin.baggageAllowance.maxWeightKg ? ` × ${cabin.baggageAllowance.maxWeightKg} kg` : ''
                            }`
                          : 'None'}
                      </TD>
                      <TD className="w-40 text-right">
                        {bookable && enough && !incompleteOffer ? (
                          <SelectOfferButton
                            offer={offer}
                            passengers={passengers}
                            label={pairedLeg ? 'Book round trip' : 'Book'}
                          />
                        ) : (
                          <span className="text-sm text-ink-soft">
                            {bookable && !incompleteOffer
                              ? `Not enough seats for ${pluralize(seated, 'passenger')}`
                              : 'Unavailable'}
                          </span>
                        )}
                      </TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          </section>

          <FlightPolicies
            cabins={flight.cabins}
            extraBagPrice={flight.baggagePolicy?.extraBagPrice}
            maxExtraBagsPerPassenger={flight.baggagePolicy?.maxExtraBagsPerPassenger}
            tiers={flight.cancellationTiers}
            currency={flight.currency}
          />
        </div>
      </PageSection>
    </Container>
  );
}
