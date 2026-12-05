import { pluralize } from '@/lib/format';
import type { CancellationTier, HotelSort } from './types';

/**
 * PAY-04: every price is in the one platform currency. Hotel search and details do not send it,
 * so it comes from the environment (the same value as the backend's PLATFORM_CURRENCY).
 */
export const PLATFORM_CURRENCY = process.env.NEXT_PUBLIC_PLATFORM_CURRENCY ?? 'USD';

export const HOTEL_SORTS: Array<{ value: HotelSort; label: string }> = [
  { value: 'price_asc', label: 'Lowest price' },
  { value: 'price_desc', label: 'Highest price' },
  { value: 'rating_desc', label: 'Best rated' },
  { value: 'rating_asc', label: 'Lowest rated' },
];

const DAY_MS = 86_400_000;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export const isIsoDay = (value: string | undefined | null): value is string => !!value && ISO_DAY.test(value);

/** "2026-12-20" + 3 days -> "2026-12-23". Works on calendar days, never shifted by time zones. */
export function addDays(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** Nights in a stay [checkIn, checkOut). */
export function nightsBetween(checkIn: string, checkOut: string): number {
  return Math.round((Date.parse(`${checkOut}T00:00:00Z`) - Date.parse(`${checkIn}T00:00:00Z`)) / DAY_MS);
}

/** HTL-10 tiers as sentences, most generous first: "7+ days before check-in: 100% refund". */
export function describeTiers(tiers: CancellationTier[]): string[] {
  return [...tiers]
    .sort((a, b) => b.minDays - a.minDays)
    .map(
      (t) =>
        `${t.minDays === 0 ? 'Until the day before check-in' : `${pluralize(t.minDays, 'day')}+ before check-in`}: ${t.refundPercent}% refund`,
    );
}

/** "4.3" or "New" when nobody has rated the hotel yet. */
export function formatRating(average: number, count: number): string {
  return count ? average.toFixed(1) : 'New';
}

/** "2 guests, 1 room". */
export function describeStay(guests: number, rooms: number): string {
  return `${pluralize(guests, 'guest')}, ${pluralize(rooms, 'room')}`;
}

/** The details link keeps the searched stay, so the page can show free rooms straight away. */
export function hotelHref(
  id: string,
  stay?: { checkIn?: string; checkOut?: string; guests?: number | string; rooms?: number | string },
): string {
  const params = new URLSearchParams();
  if (stay?.checkIn) params.set('checkIn', stay.checkIn);
  if (stay?.checkOut) params.set('checkOut', stay.checkOut);
  if (stay?.guests) params.set('guests', String(stay.guests));
  if (stay?.rooms) params.set('rooms', String(stay.rooms));
  const qs = params.toString();
  return `/hotels/${id}${qs ? `?${qs}` : ''}`;
}

/**
 * Where a held reservation is paid: Person 3's shared checkout (FLT-22, HTL-18, PAY-01, PAY-02).
 * The one place Person 4 depends on it, so a route change is made here only.
 */
export const checkoutHref = (bookingId: string) => `/checkout/hotel/${bookingId}`;
