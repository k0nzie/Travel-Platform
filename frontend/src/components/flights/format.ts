import { formatMoney, pluralize, toMinor } from '@/lib/format';
import type { CancellationTier, FlightOffer, PassengerCounts } from './types';

/** Flight prices come in major units (see types.ts); the shared formatter takes minor units. */
export function formatFare(amount: number | null | undefined, currency = 'USD'): string {
  if (amount === null || amount === undefined) return formatMoney(null, currency);
  return formatMoney(toMinor(amount, currency), currency);
}

/** "2 adults, 1 child, 1 infant". */
export function describePassengers({ adults, children, infants }: PassengerCounts): string {
  return [
    pluralize(adults, 'adult'),
    children ? pluralize(children, 'child', 'children') : null,
    infants ? pluralize(infants, 'infant') : null,
  ]
    .filter(Boolean)
    .join(', ');
}

/** Reads counts from URL parameters, falling back to one adult. */
export function passengersFrom(params: Record<string, string | undefined>): PassengerCounts {
  const count = (value: string | undefined, fallback: number) => {
    const n = Number(value);
    return Number.isInteger(n) && n >= 0 ? n : fallback;
  };
  return {
    adults: Math.max(1, count(params.adults, 1)),
    children: count(params.children, 0),
    infants: count(params.infants, 0),
  };
}

/**
 * Where "Select" sends a traveller: the flight booking page (Person 3). It receives the chosen
 * flights, cabins and passenger counts, and collects the passenger details itself.
 */
export function bookingHref(offer: Pick<FlightOffer, 'outbound' | 'inbound'>, passengers: PassengerCounts): string {
  const params = new URLSearchParams({
    outbound: offer.outbound.id,
    outboundCabin: offer.outbound.cabins[0]?.cabin ?? '',
    adults: String(passengers.adults),
    children: String(passengers.children),
    infants: String(passengers.infants),
  });
  if (offer.inbound) {
    params.set('inbound', offer.inbound.id);
    params.set('inboundCabin', offer.inbound.cabins[0]?.cabin ?? '');
  }
  return `/flights/book?${params.toString()}`;
}

/** FLT-09 tiers as sentences, most generous first: "7+ days before departure: 100% refund". */
export function describeTiers(tiers: CancellationTier[]): string[] {
  return [...tiers]
    .sort((a, b) => b.minDays - a.minDays)
    .map(
      (t) =>
        `${t.minDays === 0 ? 'Up to departure' : `${pluralize(t.minDays, 'day')}+ before departure`}: ${t.refundPercent}% refund`,
    );
}

/** Seconds-free wall time for <input type="datetime-local">, from "2030-11-05T10:00:00.000+02:00". */
export function toLocalInput(localIso: string | null | undefined): string {
  return localIso ? localIso.slice(0, 16) : '';
}
