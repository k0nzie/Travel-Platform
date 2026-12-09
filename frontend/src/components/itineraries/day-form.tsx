'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Alert, Button, Field, FieldRow, Input, Select, Textarea } from '@/components/ui';
import type { components } from '@/lib/api/schema';
import type { Page } from '@/lib/api/types';
import { useApiQuery } from '@/lib/hooks/use-api-query';
import type { City, ItineraryDay } from './types';

export type DayValues = components['schemas']['AddDayDto'];

export function DayForm({
  day,
  days,
  pending,
  errors,
  error,
  onSave,
  onCancel,
}: {
  day?: ItineraryDay;
  days: ItineraryDay[];
  pending: boolean;
  errors: Record<string, string>;
  error: string | null;
  onSave: (data: DayValues) => void;
  onCancel: () => void;
}) {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<City | null>(
    day
      ? {
          id: day.cityId,
          code: day.cityCode,
          name: day.cityName,
          countryCode: day.countryCode,
        }
      : null,
  );
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 200);
    return () => clearTimeout(timer);
  }, [search]);
  const {
    data,
    loading,
    error: searchError,
  } = useApiQuery<Page<City>>(query.length >= 2 ? '/reference/cities' : null, { q: query, limit: 10 });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !selected) return;
    const data = new FormData(event.currentTarget);
    const position = String(data.get('position') ?? '');
    onSave({
      cityId: selected.id,
      title: String(data.get('title') ?? '').trim(),
      notes: String(data.get('notes') ?? '').trim(),
      ...(position ? { position: Number(position) } : {}),
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <fieldset disabled={pending} className="space-y-4">
        <Field
          label="Find a city"
          error={errors.cityId}
          hint={selected ? `Selected: ${selected.name}, ${selected.countryCode}` : 'Search the official city list.'}
        >
          <Input
            value={search}
            onChange={(event) => setSearch(event.currentTarget.value)}
            type="search"
            maxLength={100}
          />
        </Field>
        {search.trim().length >= 2 &&
          (query !== search.trim() || loading ? (
            <p role="status" className="text-sm text-ink-soft">
              Finding cities…
            </p>
          ) : searchError ? (
            <Alert tone="danger">{searchError.message}</Alert>
          ) : (
            <Field label="Matching cities">
              <Select
                value={data?.items.some(({ id }) => id === selected?.id) ? selected?.id : ''}
                onChange={(event) => {
                  const id = event.currentTarget.value;
                  const city = data?.items.find((item) => item.id === id);
                  if (city) setSelected(city);
                }}
              >
                <option value="" disabled>
                  {data?.items.length ? 'Choose a city' : 'No matching cities'}
                </option>
                {data?.items.map((city) => (
                  <option key={city.id} value={city.id}>
                    {city.name}, {city.countryCode}
                  </option>
                ))}
              </Select>
            </Field>
          ))}
        <FieldRow>
          <Field label="Day title" error={errors.title}>
            <Input name="title" defaultValue={day?.title ?? ''} maxLength={100} />
          </Field>
          {!day && (
            <Field label="Insert day" error={errors.position}>
              <Select name="position" defaultValue="">
                <option value="">At the end</option>
                {days.map((item) => (
                  <option key={item.id} value={item.dayNumber}>
                    Before day {item.dayNumber} · {item.cityName}
                  </option>
                ))}
              </Select>
            </Field>
          )}
        </FieldRow>
        <Field label="Notes" error={errors.notes}>
          <Textarea name="notes" defaultValue={day?.notes ?? ''} maxLength={2000} />
        </Field>
      </fieldset>
      {error && <Alert tone="danger">{error}</Alert>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" disabled={pending} onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={!selected} loading={pending}>
          {day ? 'Save day' : 'Add day'}
        </Button>
      </div>
    </form>
  );
}
