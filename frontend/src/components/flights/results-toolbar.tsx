'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button, Field, Input, Select } from '@/components/ui';
import type { FlightSort } from './types';

const SORTS: Array<{ value: FlightSort; label: string }> = [
  { value: 'price', label: 'Lowest price' },
  { value: 'duration', label: 'Shortest flying time' },
  { value: 'departure', label: 'Earliest departure' },
];

/**
 * FLT-15: price range and sorting for the results. Changes go into the URL (page reset to 1),
 * and the page re-runs the search on the server. A minimum above the maximum is refused here
 * and by the backend.
 */
export function ResultsToolbar({ currency }: { currency: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [minPrice, setMinPrice] = useState(params.get('minPrice') ?? '');
  const [maxPrice, setMaxPrice] = useState(params.get('maxPrice') ?? '');
  const [error, setError] = useState<string | null>(null);

  function navigate(changes: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    next.delete('page');
    router.push(`${pathname}?${next.toString()}`);
  }

  function applyPrice(e: FormEvent) {
    e.preventDefault();
    const min = minPrice === '' ? null : Number(minPrice);
    const max = maxPrice === '' ? null : Number(maxPrice);
    if ((min !== null && (!Number.isFinite(min) || min < 0)) || (max !== null && (!Number.isFinite(max) || max < 0))) {
      setError('Prices must be zero or more.');
      return;
    }
    if (min !== null && max !== null && min > max) {
      setError('The minimum price cannot be higher than the maximum price.');
      return;
    }
    setError(null);
    navigate({ minPrice: min === null ? null : String(min), maxPrice: max === null ? null : String(max) });
  }

  return (
    <div className="flex flex-col gap-4 rounded-card border border-line bg-surface p-4 lg:flex-row lg:items-start lg:justify-between">
      <form noValidate onSubmit={applyPrice} className="grid flex-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-start">
        <Field label={`Min price per passenger (${currency})`} error={error}>
          <Input
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            placeholder="No minimum"
          />
        </Field>
        <Field label={`Max price per passenger (${currency})`}>
          <Input
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder="No maximum"
          />
        </Field>
        <div className="flex gap-2 sm:mt-[1.625rem]">
          <Button type="submit" variant="secondary">
            Apply
          </Button>
          {(params.get('minPrice') || params.get('maxPrice')) && (
            <Button
              variant="ghost"
              onClick={() => {
                setMinPrice('');
                setMaxPrice('');
                setError(null);
                navigate({ minPrice: null, maxPrice: null });
              }}
            >
              Clear
            </Button>
          )}
        </div>
      </form>
      <Field label="Sort by" className="lg:w-56">
        <Select value={params.get('sort') ?? 'price'} onChange={(e) => navigate({ sort: e.target.value })}>
          {SORTS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </Select>
      </Field>
    </div>
  );
}
