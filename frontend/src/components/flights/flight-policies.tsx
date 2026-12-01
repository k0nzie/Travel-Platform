import { Alert, Card, CardBody, CardHeader } from '@/components/ui';
import { pluralize } from '@/lib/format';
import { describeTiers, formatFare } from './format';
import type { CancellationTier, FlightCabin } from './types';

/**
 * FLT-08 baggage and FLT-09 cancellation rules for one flight, as shown to travellers
 * before they book (flight details) and to moderators (dashboard preview).
 */
export function FlightPolicies({
  cabins,
  extraBagPrice,
  maxExtraBagsPerPassenger,
  tiers,
  currency,
}: {
  cabins: Array<Pick<FlightCabin, 'cabin' | 'baggageAllowance'>>;
  extraBagPrice?: number | null;
  maxExtraBagsPerPassenger?: number | null;
  tiers: CancellationTier[];
  currency: string;
}) {
  const sentences = describeTiers(tiers);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader title="Baggage allowance" description="Per passenger, for each flight." />
        <CardBody className="flex flex-col gap-4">
          <ul className="divide-y divide-line">
            {cabins.map((c) => (
              <li key={c.cabin} className="flex items-center justify-between gap-4 py-2 text-sm first:pt-0 last:pb-0">
                <span className="font-semibold text-ink">{c.cabin}</span>
                <span className="text-ink-soft">
                  {c.baggageAllowance.freeBags
                    ? `${pluralize(c.baggageAllowance.freeBags, 'free bag')}${
                        c.baggageAllowance.maxWeightKg ? `, up to ${c.baggageAllowance.maxWeightKg} kg each` : ''
                      }`
                    : 'No free checked bags'}
                </span>
              </li>
            ))}
          </ul>
          {extraBagPrice && maxExtraBagsPerPassenger ? (
            <p className="text-sm text-ink-soft">
              Extra bags: {formatFare(extraBagPrice, currency)} each, up to {maxExtraBagsPerPassenger} per passenger.
            </p>
          ) : (
            <p className="text-sm text-ink-soft">Extra bags cannot be added on this airline.</p>
          )}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Cancellation policy" description="Refund if you cancel a confirmed booking." />
        <CardBody>
          {sentences.length ? (
            <ul className="flex flex-col gap-2 text-sm text-ink">
              {sentences.map((s) => (
                <li key={s} className="flex gap-2">
                  <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-brand" />
                  {s}
                </li>
              ))}
              <li className="text-ink-soft">Closer to departure than the last rule: no refund.</li>
            </ul>
          ) : (
            <Alert tone="signal">This airline has not set refund rules, so cancellations are not refunded.</Alert>
          )}
        </CardBody>
      </Card>
    </div>
  );
}
