'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button, Field, Input, Select } from '@/components/ui';
import { HOTEL_SORTS } from './format';

/**
 * HTL-12: price per night range (of the cheapest qualifying room), minimum rating and sorting.
 * Changes go into the URL (page reset to 1) and the page searches again on the server.
 * Prices in the URL are in major units; the page converts them for the API.
 */
export function HotelResultsToolbar({ currency }: { currency: string }) {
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
        <Field label={`Min price per night (${currency})`} error={error}>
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
        <Field label={`Max price per night (${currency})`}>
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
      <div className="grid gap-3 sm:grid-cols-2 lg:w-96">
        <Field label="Guest rating" hint="Hotels without ratings are hidden when set.">
          <Select value={params.get('minRating') ?? ''} onChange={(e) => navigate({ minRating: e.target.value })}>
            <option value="">Any rating</option>
            {[4, 3, 2, 1].map((r) => (
              <option key={r} value={r}>
                {r}+ out of 5
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Sort by">
          <Select value={params.get('sort') ?? 'price_asc'} onChange={(e) => navigate({ sort: e.target.value })}>
            {HOTEL_SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>
    </div>
  );
}
