/**
 * ITN-18: pure currency maths, kept separate so it can be unit-tested without a database.
 * Rates come from one snapshot with base B: rates[X] = units of X per 1 B.
 */

/** Units of `to` per 1 unit of `from`, or null when either currency is missing from the snapshot. */
export function crossRate(rates: Record<string, number>, base: string, from: string, to: string): number | null {
  const f = from.toUpperCase();
  const t = to.toUpperCase();
  if (f === t) return 1;
  const fromRate = f === base ? 1 : rates[f];
  const toRate = t === base ? 1 : rates[t];
  if (!isUsableRate(fromRate) || !isUsableRate(toRate)) return null;
  return toRate / fromRate;
}

/** The provider quotes major units. Scale both currencies before rounding to destination minor units. */
export function convertMinor(amountMinor: number, rate: number, from = 'USD', to = 'USD'): number {
  const digits = (currency: string) =>
    new Intl.NumberFormat('en-GB', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
  const [mantissa, exponent = '0'] = String(rate).split('e');
  const [whole, fraction = ''] = mantissa.split('.');
  const shift = Number(exponent) - fraction.length + digits(to) - digits(from);
  const units = BigInt(amountMinor) * BigInt(whole + fraction);
  if (shift >= 0) return Number(units * 10n ** BigInt(shift));

  const denominator = 10n ** BigInt(-shift);
  const quotient = units / denominator;
  const remainder = (units % denominator) * 2n;
  const rounded = remainder >= denominator ? quotient + 1n : remainder < -denominator ? quotient - 1n : quotient;
  return Number(rounded);
}

export const isUsableRate = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0;
