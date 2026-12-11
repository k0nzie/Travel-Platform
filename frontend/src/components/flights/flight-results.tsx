import Link from 'next/link';
import type { ReactNode } from 'react';
import { Badge, EmptyState, PlaneIcon, Ticket } from '@/components/ui';
import { formatDuration, pluralize } from '@/lib/format';
import { FlightLeg } from './flight-leg';
import { describePassengers, formatFare } from './format';
import type { FlightOffer, PassengerCounts } from './types';

/**
 * The list of flight offers (FLT-11, FLT-15). Shared: the flight search page uses it, and
 * Person 5 reuses it for flights from an itinerary (ITN-26).
 *
 *   <FlightResults
 *     offers={page.items}
 *     passengers={{ adults: 2, children: 0, infants: 0 }}
 *     detailsHref={(flight) => `/flights/${flight.id}`}
 *     action={(offer) => <SelectOfferButton offer={offer} passengers={passengers} />}
 *   />
 *
 * It renders on the server or the client and holds no state; pagination stays with the page.
 */
export function FlightResults({
  offers,
  passengers,
  action,
  detailsHref,
  empty,
}: {
  offers: FlightOffer[];
  passengers: PassengerCounts;
  /** The button on each result, e.g. "Select" (booking) or "Add to itinerary". */
  action?: (offer: FlightOffer) => ReactNode;
  /** Links each flight number to its details page. */
  detailsHref?: (flight: FlightOffer['outbound'], offer: FlightOffer) => string;
  /** What to show when nothing matches (GEN-04). */
  empty?: ReactNode;
}) {
  if (!offers.length) {
    return (
      empty ?? (
        <EmptyState
          icon={<PlaneIcon className="size-6" />}
          title="No flights found"
          description="Try another date, fewer passengers, a different cabin or a wider price range."
        />
      )
    );
  }

  const seated = passengers.adults + passengers.children;

  return (
    <ol className="flex flex-col gap-4" aria-label="Flight results">
      {offers.map((offer) => {
        const legs = [offer.outbound, offer.inbound].filter((f): f is NonNullable<typeof f> => !!f);
        const currency = offer.outbound.currency;
        return (
          <li key={`${offer.outbound.id}-${offer.inbound?.id ?? 'one-way'}`}>
            <Ticket
              stub={
                <div className="flex h-full flex-col gap-3 md:items-end md:text-right">
                  <div>
                    <p className="font-display text-3xl font-bold text-ink">{formatFare(offer.price, currency)}</p>
                    <p className="text-sm text-ink-soft">per passenger</p>
                  </div>
                  <p className="text-sm text-ink">
                    <span className="font-semibold">{formatFare(offer.totalPrice, currency)}</span> total
                    <span className="block text-xs text-ink-soft">
                      {describePassengers(passengers)}
                      {passengers.infants ? ' (infants pay 10%)' : ''}
                    </span>
                  </p>
                  {action && <div className="mt-auto w-full md:w-auto">{action(offer)}</div>}
                </div>
              }
            >
              <div className="flex flex-col gap-5">
                {legs.map((flight, i) => {
                  const cabin = flight.cabins[0];
                  return (
                    <div key={flight.id} className="flex flex-col gap-3">
                      <FlightLeg
                        flight={flight}
                        label={offer.inbound ? (i === 0 ? 'Outbound' : 'Return') : undefined}
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        {cabin && <Badge tone="brand">{cabin.cabin}</Badge>}
                        {cabin && cabin.available <= 9 && (
                          <Badge tone={cabin.available <= Math.max(3, seated) ? 'signal' : 'neutral'}>
                            {pluralize(cabin.available, 'seat')} left
                          </Badge>
                        )}
                        {cabin && (
                          <Badge>
                            {cabin.baggageAllowance.freeBags
                              ? pluralize(cabin.baggageAllowance.freeBags, 'free bag')
                              : 'No free bags'}
                          </Badge>
                        )}
                        {detailsHref && (
                          <Link
                            href={detailsHref(flight, offer)}
                            className="ml-auto text-sm font-semibold text-brand hover:underline"
                          >
                            Flight details<span className="sr-only"> for {flight.flightNumber}</span>
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
                {offer.inbound && (
                  <p className="text-xs text-ink-soft">Total flying time {formatDuration(offer.durationMinutes)}</p>
                )}
              </div>
            </Ticket>
          </li>
        );
      })}
    </ol>
  );
}
