'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useId, useState, type FormEvent } from 'react';
import { Button, Field, Input, SearchIcon, Select } from '@/components/ui';
import { useApiQuery } from '@/lib/hooks/use-api-query';
import type { Page } from '@/lib/api/types';
import { cn } from '@/lib/cn';
import { todayIso } from '@/lib/format';
import { addDays } from './format';

export interface HotelSearchValues {
  city: string;
  country: string;
  checkIn: string;
  checkOut: string;
  guests: number;
  rooms: number;
}

interface CountryOption {
  id: string;
  code: string;
  name: string;
}
interface CityOption {
  id: string;
  name: string;
  countryCode: string;
}

const MAX_ROOMS = 10;
const MAX_GUESTS = 40;

/** Same rules as the backend (HTL-11), checked first so mistakes show at once. */
function validate(v: HotelSearchValues, byCountry: boolean, today: string) {
  const errors: Partial<Record<keyof HotelSearchValues, string>> = {};
  if (byCountry ? !v.country : !v.city.trim()) {
    errors[byCountry ? 'country' : 'city'] = byCountry ? 'Choose a country.' : 'Enter a city.';
  }
  if (!v.checkIn) errors.checkIn = 'Choose a check-in date.';
  else if (v.checkIn < today) errors.checkIn = 'Check-in cannot be in the past.';
  if (!v.checkOut) errors.checkOut = 'Choose a check-out date.';
  else if (v.checkIn && v.checkOut <= v.checkIn) errors.checkOut = 'Check out at least one night after check-in.';
  if (!Number.isInteger(v.guests) || v.guests < 1) errors.guests = 'At least one guest.';
  else if (v.guests > MAX_GUESTS) errors.guests = `At most ${MAX_GUESTS} guests.`;
  if (!Number.isInteger(v.rooms) || v.rooms < 1) errors.rooms = 'At least one room.';
  else if (v.rooms > MAX_ROOMS) errors.rooms = `At most ${MAX_ROOMS} rooms.`;
  else if (v.rooms > v.guests) errors.rooms = 'Each room needs at least one guest.';
  return errors;
}

/**
 * Hotel search (HTL-11): a city or a country, the stay and the party. It only builds the URL;
 * the /hotels page runs the search on the server, so results can be shared and reloaded.
 */
export function HotelSearchForm({
  initial,
  action = '/hotels',
  compact = false,
}: {
  initial: HotelSearchValues;
  /** Where the search goes (Person 5 can point it at an itinerary page). */
  action?: string;
  compact?: boolean;
}) {
  const router = useRouter();
  const today = todayIso();
  const listId = useId();
  const [values, setValues] = useState<HotelSearchValues>(initial);
  const [byCountry, setByCountry] = useState(!!initial.country && !initial.city);
  const [errors, setErrors] = useState<ReturnType<typeof validate>>({});

  const { data: countries } = useApiQuery<CountryOption[]>(byCountry ? '/reference/countries' : null);
  const [cityQuery, setCityQuery] = useState('');
  useEffect(() => {
    const handle = setTimeout(() => setCityQuery(values.city.trim()), 250);
    return () => clearTimeout(handle);
  }, [values.city]);
  const { data: cities } = useApiQuery<Page<CityOption>>(
    !byCountry && cityQuery.length >= 2 ? '/reference/cities' : null,
    { q: cityQuery, limit: 8 },
  );

  const set = <K extends keyof HotelSearchValues>(key: K, value: HotelSearchValues[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  function submit(e: FormEvent) {
    e.preventDefault();
    const found = validate(values, byCountry, today);
    setErrors(found);
    if (Object.keys(found).length) return;
    const params = new URLSearchParams({
      checkIn: values.checkIn,
      checkOut: values.checkOut,
      guests: String(values.guests),
      rooms: String(values.rooms),
    });
    if (byCountry) params.set('country', values.country);
    else params.set('city', values.city.trim());
    router.push(`${action}?${params.toString()}`);
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4" role="search" aria-label="Search hotels">
      <div className="flex gap-2" role="radiogroup" aria-label="Search by">
        {[
          { value: false, label: 'City' },
          { value: true, label: 'Country' },
        ].map((option) => (
          <button
            key={option.label}
            type="button"
            role="radio"
            aria-checked={byCountry === option.value}
            onClick={() => {
              setByCountry(option.value);
              setErrors({});
            }}
            className={cn(
              'rounded-full border px-3 py-1 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand',
              byCountry === option.value
                ? 'border-brand bg-brand-soft text-brand-ink'
                : 'border-line text-ink-soft hover:bg-sunken',
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div
        className={cn(
          'grid gap-4',
          compact ? 'md:grid-cols-3' : 'md:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_0.7fr_0.7fr]',
        )}
      >
        {byCountry ? (
          <Field label="Country" error={errors.country} required>
            <Select
              value={values.country}
              onChange={(e) => set('country', e.target.value)}
              placeholder={countries ? 'Choose a country' : 'Loading countries…'}
            >
              {(countries ?? []).map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
        ) : (
          <Field label="City" error={errors.city} required>
            <Input
              list={listId}
              autoComplete="off"
              placeholder="e.g. Cairo"
              value={values.city}
              onChange={(e) => set('city', e.target.value)}
            />
            <datalist id={listId}>
              {(cities?.items ?? []).map((c) => (
                <option key={c.id} value={c.name}>
                  {c.countryCode}
                </option>
              ))}
            </datalist>
          </Field>
        )}
        <Field label="Check-in" error={errors.checkIn} required>
          <Input
            type="date"
            min={today}
            value={values.checkIn}
            onChange={(e) => {
              const checkIn = e.target.value;
              setValues((v) => ({
                ...v,
                checkIn,
                // Keep the stay valid: move check-out to the next day when needed.
                checkOut: checkIn && (!v.checkOut || v.checkOut <= checkIn) ? addDays(checkIn, 1) : v.checkOut,
              }));
            }}
          />
        </Field>
        <Field label="Check-out" error={errors.checkOut} required>
          <Input
            type="date"
            min={values.checkIn ? addDays(values.checkIn, 1) : today}
            value={values.checkOut}
            onChange={(e) => set('checkOut', e.target.value)}
          />
        </Field>
        <Field label="Guests" error={errors.guests} required>
          <Input
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_GUESTS}
            value={values.guests}
            onChange={(e) => set('guests', Number(e.target.value))}
          />
        </Field>
        <Field label="Rooms" error={errors.rooms} required>
          <Input
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_ROOMS}
            value={values.rooms}
            onChange={(e) => set('rooms', Number(e.target.value))}
          />
        </Field>
      </div>
      <div>
        <Button type="submit" icon={<SearchIcon className="size-4" />}>
          Search hotels
        </Button>
      </div>
    </form>
  );
}
