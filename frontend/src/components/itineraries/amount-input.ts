export function amountPrecision(currency: string) {
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
}

export function decimalFromMinor(minor: number, currency: string) {
  const digits = amountPrecision(currency);
  if (digits === 0) return String(minor);
  const padded = String(minor).padStart(digits + 1, '0');
  return `${padded.slice(0, -digits)}.${padded.slice(-digits)}`;
}

export function parseMinorAmount(value: string, currency: string): number | null {
  const parts = /^(\d+)(?:\.(\d+))?$/.exec(value.trim());
  const digits = amountPrecision(currency);
  if (!parts || (parts[2]?.length ?? 0) > digits) return null;
  const amount = Number(parts[1] + (parts[2] ?? '').padEnd(digits, '0'));
  return Number.isSafeInteger(amount) && amount <= 10_000_000_000 ? amount : null;
}
