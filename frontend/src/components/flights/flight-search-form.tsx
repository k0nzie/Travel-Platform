'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Button, Field, Input, SearchIcon, Select } from '@/components/ui';
import { cn } from '@/lib/cn';
import { todayIso } from '@/lib/format';
import { AirportInput } from './airport-input';
import { CABIN_TYPES } from './types';

export interface FlightSearchValues {
  origin: string;
  destination: string;
  departureDate: string;
  returnDate: string;
  adults: number;
  children: number;
  infants: number;
  cabin: string;
}

const MAX_SEATED = 9;

/** Same rules as the backend (FLT-11, FLT-12 search part), checked first so mistakes show at once. */
function validate(v: FlightSearchValues, roundTrip: boolean, today: string) {
  const errors: Partial<Record<keyof FlightSearchValues, string>> = {};
  if (!/^[A-Z]{3}$/.test(v.origin)) errors.origin = 'Choose an airport from the list.';
  if (!/^[A-Z]{3}$/.test(v.destination)) errors.destination = 'Choose an airport from the list.';
  else if (v.origin === v.destination) errors.destination = 'Choose a different airport from the origin.';
  if (!v.departureDate) errors.departureDate = 'Choose a departure date.';
  else if (v.departureDate < today) errors.departureDate = 'The departure date has passed.';
  if (roundTrip) {
    if (!v.returnDate) errors.returnDate = 'Choose a return date.';
    else if (v.returnDate < v.departureDate) errors.returnDate = 'Return on or after the departure date.';
  }
  if (v.adults < 1) errors.adults = 'At least one adult must travel.';
  if (v.adults + v.children > MAX_SEATED) errors.children = `At most ${MAX_SEATED} passengers with a seat.`;
  if (v.infants > v.adults) errors.infants = 'At most one infant per adult.';
  return errors;
}

/**
 * The flight search (FLT-02, FLT-11, FLT-12 search part). It only builds the URL; the
 * /flights page reads it and runs the search on the server, so results can be shared and reloaded.
 */
export function FlightSearchForm({ initial, compact = false }: { initial: FlightSearchValues; compact?: boolean }) {
  const router = useRouter();
  const today = todayIso();
  const [values, setValues] = useState<FlightSearchValues>(initial);
  const [roundTrip, setRoundTrip] = useState(!!initial.returnDate);
  const [errors, setErrors] = useState<ReturnType<typeof validate>>({});

  const set = <K extends keyof FlightSearchValues>(key: K, value: FlightSearchValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  function submit(e: FormEvent) {
    e.preventDefault();
    const found = validate(values, roundTrip, today);
    setErrors(found);
    if (Object.keys(found).length) return;

    // Keep the chosen sort and price range; a new search starts on page 1.
    const current = new URLSearchParams(window.location.search);
    const params = new URLSearchParams({
      origin: values.origin,
      destination: values.destination,
      departureDate: values.departureDate,
      adults: String(values.adults),
      children: String(values.children),
      infants: String(values.infants),
    });
    if (roundTrip) params.set('returnDate', values.returnDate);
    if (values.cabin) params.set('cabin', values.cabin);
    for (const key of ['sort', 'minPrice', 'maxPrice']) {
      const kept = current.get(key);
      if (kept) params.set(key, kept);
    }
    router.push(`/flights?${params.toString()}`);
  }

  const count = (key: 'adults' | 'children' | 'infants', label: string, min: number, max: number, hint?: string) => (
    <Field label={label} hint={hint} error={errors[key]}>
      <Input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={values[key]}
        onChange={(e) => set(key, Math.max(0, Math.floor(Number(e.target.value) || 0)))}
      />
    </Field>
  );

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5" aria-label="Search flights">
      <div role="radiogroup" aria-label="Trip type" className="flex gap-1">
        {[
          { value: false, label: 'One way' },
          { value: true, label: 'Round trip' },
        ].map((option) => (
          <button
            key={option.label}
            type="button"
            role="radio"
            aria-checked={roundTrip === option.value}
            onClick={() => setRoundTrip(option.value)}
            className={cn(
              'rounded-control px-4 py-2 text-sm font-semibold transition-colors',
              roundTrip === option.value ? 'bg-ink text-ink-inverse' : 'text-ink-soft hover:bg-sunken',
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div className={cn('grid gap-4 sm:grid-cols-2', !compact && 'lg:grid-cols-4')}>
        <Field label="From" hint="Airport code, name or city" error={errors.origin} required>
          <AirportInput value={values.origin} onChange={(v) => set('origin', v)} placeholder="e.g. Cairo or CAI" />
        </Field>
        <Field label="To" hint="Airport code, name or city" error={errors.destination} required>
          <AirportInput
            value={values.destination}
            onChange={(v) => set('destination', v)}
            placeholder="e.g. London or LHR"
          />
        </Field>
        <Field label="Departure" hint="Local date at the departure airport" error={errors.departureDate} required>
          <Input
            type="date"
            min={today}
            value={values.departureDate}
            onChange={(e) => set('departureDate', e.target.value)}
          />
        </Field>
        <Field
          label="Return"
          hint={roundTrip ? 'Local date at the return airport' : 'Round trips only'}
          error={errors.returnDate}
        >
          <Input
            type="date"
            min={values.departureDate || today}
            disabled={!roundTrip}
            value={roundTrip ? values.returnDate : ''}
            onChange={(e) => set('returnDate', e.target.value)}
          />
        </Field>
      </div>

      <div
        className={cn('grid gap-4 sm:grid-cols-2', !compact && 'lg:grid-cols-[1fr_1fr_1fr_1.5fr_auto] lg:items-start')}
      >
        {count('adults', 'Adults', 1, 9, '12 years and over')}
        {count('children', 'Children', 0, 8, '2 to 11 years')}
        {count('infants', 'Infants', 0, 9, 'Under 2, on a lap')}
        <Field label="Cabin" hint="Any cabin shows the cheapest">
          <Select value={values.cabin} onChange={(e) => set('cabin', e.target.value)}>
            <option value="">Any cabin</option>
            {CABIN_TYPES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </Select>
        </Field>
        <Button
          type="submit"
          size="lg"
          icon={<SearchIcon className="size-5" />}
          className={cn('sm:col-span-2', !compact && 'lg:col-span-1 lg:mt-[1.625rem]')}
        >
          Search flights
        </Button>
      </div>
    </form>
  );
}
