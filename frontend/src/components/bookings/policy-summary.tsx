import { DetailList } from '@/components/ui';
import { formatDate, formatMoney, pluralize } from '@/lib/format';

/**
 * PAY-02: the policies the traveller accepts, in plain sentences.
 * Flights send { flights: [{ flightNumber, baggage, cancellationTiers }] }.
 * Hotels send { hotelName, checkIn, checkOut, checkInTime, checkOutTime, cancellationTiers, roomPrices }.
 * Anything else is shown as a simple list so nothing the backend sends is hidden.
 */

type Tier = { minDays: number; refundPercent: number };
type Baggage = {
  freeBags?: number;
  maxWeightKg?: number | null;
  maxExtraBagsPerPassenger?: number;
  extraBagPriceMinor?: number;
} | null;
type FlightPolicies = { flights: Array<{ flightNumber: string; baggage?: Baggage; cancellationTiers?: Tier[] }> };
type HotelPolicies = {
  hotelName?: string;
  checkIn?: string;
  checkOut?: string;
  checkInTime?: string;
  checkOutTime?: string;
  cancellationTiers?: Tier[];
  roomPrices?: Array<{ roomLabel: string; pricePerNightMinor: number; totalMinor: number }>;
};

/**
 * FLT-09 / HTL-10 tiers as ranges, most generous first:
 * "7 days or more before departure: 100% refund", "2 to 6 days …: 50% refund", "Less than 2 days …: no refund".
 */
export function tierSentences(tiers: Tier[] | undefined, anchor: 'departure' | 'check-in'): string[] {
  if (!tiers?.length) return ['No refund if cancelled.'];
  const sorted = [...tiers].sort((a, b) => b.minDays - a.minDays);
  const refund = (p: number) => (p > 0 ? `${p}% refund` : 'no refund');
  const lines = sorted.map((t, i) => {
    const upper = sorted[i - 1]?.minDays;
    if (i === 0) {
      return t.minDays > 0
        ? `${pluralize(t.minDays, 'day')} or more before ${anchor}: ${refund(t.refundPercent)}`
        : `Any time before ${anchor}: ${refund(t.refundPercent)}`;
    }
    if (t.minDays === 0) return `Less than ${pluralize(upper, 'day')} before ${anchor}: ${refund(t.refundPercent)}`;
    const span = upper - 1 === t.minDays ? pluralize(t.minDays, 'day') : `${t.minDays} to ${upper - 1} days`;
    return `${span} before ${anchor}: ${refund(t.refundPercent)}`;
  });
  const lowest = sorted[sorted.length - 1];
  if (lowest.minDays > 0) lines.push(`Less than ${pluralize(lowest.minDays, 'day')} before ${anchor}: no refund`);
  return lines;
}

function TierList({ tiers, anchor }: { tiers?: Tier[]; anchor: 'departure' | 'check-in' }) {
  return (
    <ul className="flex flex-col gap-1">
      {tierSentences(tiers, anchor).map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

function baggageText(b: Baggage, currency: string) {
  if (!b) return { included: 'No free bags', extra: 'Extra bags not offered' };
  const weight = b.maxWeightKg ? `, up to ${b.maxWeightKg} kg each` : '';
  const included = b.freeBags ? `${pluralize(b.freeBags, 'bag')} per passenger${weight}` : 'No free bags';
  const extra = b.maxExtraBagsPerPassenger
    ? `Up to ${b.maxExtraBagsPerPassenger} per passenger, ${formatMoney(b.extraBagPriceMinor ?? 0, currency)} each${weight}`
    : 'Extra bags not offered';
  return { included, extra };
}

function isFlight(p: unknown): p is FlightPolicies {
  return !!p && typeof p === 'object' && Array.isArray((p as FlightPolicies).flights);
}

function isHotel(p: unknown): p is HotelPolicies {
  return !!p && typeof p === 'object' && ('checkInTime' in p || 'roomPrices' in p || 'hotelName' in p);
}

export function PolicySummary({
  bookingType,
  policies,
  currency,
}: {
  bookingType: 'flight' | 'hotel';
  policies: unknown;
  currency: string;
}) {
  if (bookingType === 'flight' && isFlight(policies)) {
    return (
      <div className="flex flex-col gap-5">
        {policies.flights.map((f, i) => {
          const bags = baggageText(f.baggage ?? null, currency);
          return (
            <section key={`${f.flightNumber}-${i}`}>
              <h3 className="mb-3 font-semibold">
                {policies.flights.length > 1 ? (i === 0 ? 'Outbound' : 'Return') : 'Flight'} {f.flightNumber}
              </h3>
              <DetailList
                items={[
                  { label: 'Included baggage', value: bags.included },
                  { label: 'Extra baggage', value: bags.extra },
                  { label: 'If you cancel', value: <TierList tiers={f.cancellationTiers} anchor="departure" /> },
                ]}
              />
            </section>
          );
        })}
      </div>
    );
  }

  if (bookingType === 'hotel' && isHotel(policies)) {
    const p = policies;
    return (
      <div className="flex flex-col gap-5">
        <DetailList
          items={[
            ...(p.hotelName ? [{ label: 'Hotel', value: p.hotelName }] : []),
            { label: 'Stay', value: `${formatDate(p.checkIn)} to ${formatDate(p.checkOut)}` },
            { label: 'Check-in', value: p.checkInTime ? `From ${p.checkInTime}` : '—' },
            { label: 'Check-out', value: p.checkOutTime ? `By ${p.checkOutTime}` : '—' },
            { label: 'If you cancel', value: <TierList tiers={p.cancellationTiers} anchor="check-in" /> },
          ]}
        />
        {!!p.roomPrices?.length && (
          <div>
            <h3 className="mb-2 font-semibold">Rooms</h3>
            <ul className="divide-y divide-line rounded-control border border-line">
              {p.roomPrices.map((r, i) => (
                <li
                  key={`${r.roomLabel}-${i}`}
                  className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-2.5"
                >
                  <span>
                    Room {r.roomLabel}{' '}
                    <span className="text-sm text-ink-soft">
                      {formatMoney(r.pricePerNightMinor, currency)} per night
                    </span>
                  </span>
                  <span className="font-semibold">{formatMoney(r.totalMinor, currency)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  }

  const rows = flatten(policies);
  if (!rows.length) return <p className="text-ink-soft">No extra policies apply to this booking.</p>;
  return <DetailList items={rows.map(([label, value]) => ({ label, value }))} />;
}

function flatten(value: unknown, path = ''): Array<[string, string]> {
  if (Array.isArray(value)) return value.flatMap((item, i) => flatten(item, `${path}${path ? ' ' : ''}${i + 1}`));
  if (value && typeof value === 'object')
    return Object.entries(value as Record<string, unknown>).flatMap(([key, item]) =>
      flatten(item, `${path}${path ? ', ' : ''}${key.replace(/([A-Z])/g, ' $1').toLowerCase()}`),
    );
  if (value === undefined || value === null || value === '') return [];
  return [[path ? path[0].toUpperCase() + path.slice(1) : 'Policy', String(value)]];
}
