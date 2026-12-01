'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Alert, Button, Field, Input, Select, useToast } from '@/components/ui';
import { api } from '@/lib/api/client';
import { errorMessage } from '@/lib/api/errors';
import { BOOKING_FILTER_KEYS, CABIN_TYPES } from '../types';

const STATUSES = [
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

/**
 * FLT-29: filters for a flight's bookings, kept in the URL so the server page re-renders,
 * and the CSV export of every booking that matches them (not only the current page).
 */
export function FlightBookingsFilters({ flightId, flightNumber }: { flightId: string; flightNumber: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const toast = useToast();
  const [values, setValues] = useState(
    () =>
      Object.fromEntries(BOOKING_FILTER_KEYS.map((k) => [k, params.get(k) ?? ''])) as Record<
        (typeof BOOKING_FILTER_KEYS)[number],
        string
      >,
  );
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const set = (key: (typeof BOOKING_FILTER_KEYS)[number], value: string) => setValues((v) => ({ ...v, [key]: value }));

  function apply(e: FormEvent) {
    e.preventDefault();
    if (values.from && values.to && values.from > values.to) {
      setError('"Booked from" must be on or before "Booked to".');
      return;
    }
    setError(null);
    const next = new URLSearchParams();
    for (const key of BOOKING_FILTER_KEYS) if (values[key].trim()) next.set(key, values[key].trim());
    router.push(`${pathname}${next.size ? `?${next.toString()}` : ''}`);
  }

  async function exportCsv() {
    setDownloading(true);
    try {
      const query = Object.fromEntries(BOOKING_FILTER_KEYS.map((k) => [k, params.get(k) ?? undefined]));
      await api.download(`/flights/${flightId}/bookings.csv`, `${flightNumber}-passengers.csv`, query);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setDownloading(false);
    }
  }

  return (
    <form
      noValidate
      onSubmit={apply}
      className="mb-6 flex flex-col gap-4 rounded-card border border-line bg-surface p-4"
      aria-label="Filter bookings"
    >
      {error && <Alert tone="danger">{error}</Alert>}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Field label="Reference">
          <Input value={values.reference} maxLength={100} onChange={(e) => set('reference', e.target.value)} />
        </Field>
        <Field label="Status">
          <Select value={values.status} onChange={(e) => set('status', e.target.value)}>
            <option value="">All</option>
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Cabin">
          <Select value={values.cabin} onChange={(e) => set('cabin', e.target.value)}>
            <option value="">All</option>
            {CABIN_TYPES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Booked from" hint="UTC day">
          <Input type="date" value={values.from} onChange={(e) => set('from', e.target.value)} />
        </Field>
        <Field label="Booked to" hint="UTC day">
          <Input type="date" value={values.to} onChange={(e) => set('to', e.target.value)} />
        </Field>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="secondary">
          Apply filters
        </Button>
        {params.size > 0 && (
          <Button
            variant="ghost"
            onClick={() => {
              setValues({ status: '', cabin: '', reference: '', from: '', to: '' });
              router.push(pathname);
            }}
          >
            Clear
          </Button>
        )}
        <Button className="ml-auto" loading={downloading} onClick={exportCsv}>
          Export passenger list (CSV)
        </Button>
      </div>
    </form>
  );
}
